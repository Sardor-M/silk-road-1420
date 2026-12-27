import * as THREE from 'three/webgpu';
import { around, CLOSE_KM, COUNTRY, FAR, NEAR_KM, REGION, SPOTS } from './areas.js';
import { toLocal } from './earth.js';
import { smooth } from './flights.js';
import { createLandUniforms, createSheet, groundGeometry, groundMaterial, heightReader, slopeTexture } from './ground.js';

const mix = (a, b, k) => a + (b - a) * k;
const later = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The same area without a strip of its edge, so that a finer level overlaps the coarser one around it. */
const shrink = (area, by) => {
  const wide = (area.east - area.west) * by,
    high = (area.north - area.south) * by;
  return { west: area.west + wide, east: area.east - wide, south: area.south + high, north: area.north - high };
};

/** `inner` well inside the area and `outer` at its edges. */
function blend(area, lon, lat, inner, outer) {
  const across = Math.min(lon - area.west, area.east - lon) / (area.east - area.west);
  const down = Math.min(lat - area.south, area.north - lat) / (area.north - area.south);
  return mix(outer, inner, smooth(0, 0.05, Math.min(across, down)));
}

/**
 * The whole land in nested levels, each sharper than the one around it. Add `meshes` to the scene. The country stands first;
 * the region of the road (`region` resolves with it) and the surroundings of a place come later, a slice at a time.
 */
export async function createLand({ load, frugal, light, clouds, renderer }) {
  const grid = frugal ? 0.55 : 1,
    picture = (name) => load.picture(name, frugal ? 0.5 : 1);
  const [far, country, countryPast, outline, countryHeights] = await Promise.all([
    picture('far'),
    picture('country'),
    picture('country-past'),
    load.picture('outline'),
    load.heights('country'),
  ]);

  const levels = [{ data: countryHeights, area: COUNTRY }],
    heightAt = heightReader(levels),
    land = createLandUniforms(outline);
  const fill = (sheet, now, past, slope) => {
    sheet.now.value = now;
    if (past) sheet.past.value = past;
    if (slope) sheet.slope.value = slope;
  };
  const sheets = {
    far: createSheet(FAR),
    country: createSheet(COUNTRY),
    region: createSheet(REGION),
    near: createSheet(REGION),
    close: createSheet(REGION),
  };
  fill(sheets.far, far);
  fill(sheets.country, country, countryPast, await slopeTexture(countryHeights, COUNTRY));

  const shared = { land, light, clouds };
  const grounds = {
    far: groundMaterial({ outer: sheets.far, own: sheets.far, ...shared }),
    country: groundMaterial({ outer: sheets.far, own: sheets.country, ...shared }),
    region: groundMaterial({ outer: sheets.country, own: sheets.region, ...shared }),
    near: groundMaterial({ outer: sheets.region, own: sheets.near, inner: sheets.close, detailed: true, ...shared }),
  };
  grounds.far.hole(shrink(COUNTRY, 0.004));

  const sheetOf = (area, across, down, at) => groundGeometry(area, Math.round(across * grid), Math.round(down * grid), at);
  const mesh = (geometry, { material }) => Object.assign(new THREE.Mesh(geometry, material), { frustumCulled: false });
  const countryHeight = (lon, lat) => blend(COUNTRY, lon, lat, heightAt(lon, lat, 1), 0);
  const regionHeight = (lon, lat) => blend(REGION, lon, lat, heightAt(lon, lat, 2), countryHeight(lon, lat));
  // these two are drawn small during the first look, so that their shaders are built before they are needed
  const sample = shrink(REGION, 0.45);
  const region = mesh(await groundGeometry(sample, 4, 4, () => 0), grounds.region);
  const near = mesh(await groundGeometry(sample, 4, 4, () => 0), grounds.near);
  const meshes = [
    mesh(await sheetOf(FAR, 96, 72, () => 0), grounds.far),
    mesh(await sheetOf(COUNTRY, 640, 510, countryHeight), grounds.country),
    region,
    near,
  ];

  /** One upload to a frame, so that none of them is felt. */
  async function upload(maps) {
    for (const map of maps) {
      renderer.initTexture(map);
      await later(34);
    }
  }
  function lay(target, geometry) {
    target.geometry.dispose();
    target.geometry = geometry;
    target.visible = true;
  }

  let regionLaid = false,
    laid = false,
    wanted = null;
  async function layRegion() {
    const [now, past, data] = await Promise.all([picture('region'), picture('region-past'), load.heights('region')]);
    const slope = await slopeTexture(data, REGION);
    levels[1] = { data, area: REGION };
    const geometry = await sheetOf(REGION, 760, 700, regionHeight);
    await upload([now, past, slope]);
    fill(sheets.region, now, past, slope);
    lay(region, geometry);
    grounds.country.hole(shrink(REGION, 0.012));
    regionLaid = true;
  }
  const whole = layRegion();
  whole.catch(() => {});

  const patches = new Map();
  function fetchPatch(id) {
    if (!patches.has(id)) {
      const pictures = ['near', 'near-past', 'close', 'close-past'].map((name) => picture(`${id}-${name}`));
      patches.set(id, Promise.all([...pictures, load.heights(id)]));
      patches.get(id).catch(() => patches.delete(id));
    }
    return patches.get(id);
  }

  /** Lays the finest pictures around a place onto the region, unless another place is asked for meanwhile. */
  async function layPatch(id) {
    if (wanted === id) return;
    wanted = id;
    try {
      const [[now, past, closeNow, closePast, data]] = await Promise.all([fetchPatch(id), whole]);
      const area = around(SPOTS[id], NEAR_KM),
        own = heightReader([{ data, area }]),
        slope = await slopeTexture(data, area);
      if (wanted !== id) return;
      const geometry = await sheetOf(area, 300, 300, (lon, lat) => blend(area, lon, lat, own(lon, lat), heightAt(lon, lat, 2)));
      await upload([now, past, closeNow, closePast, slope]);
      if (wanted !== id) return;
      levels[2] = { data, area };
      sheets.near.move(area);
      sheets.close.move(around(SPOTS[id], CLOSE_KM));
      fill(sheets.near, now, past, slope);
      fill(sheets.close, closeNow, closePast);
      lay(near, geometry);
      grounds.region.hole(shrink(area, 0.012));
      laid = true;
    } catch (error) {
      if (wanted === id) wanted = null;
      throw error;
    }
  }

  return {
    meshes,
    heightAt,
    layPatch,
    region: whole,
    uniforms: land,
    /** Time will spread from this place. */
    centreOn(id) {
      const [x, , z] = toLocal(SPOTS[id].lon, SPOTS[id].lat);
      land.centre.value.set(x, z);
    },
    /** Hides the levels that have no pictures yet, once their shaders have been built. */
    settle() {
      region.visible = regionLaid;
      near.visible = laid;
    },
  };
}
