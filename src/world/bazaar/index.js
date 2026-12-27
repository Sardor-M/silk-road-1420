import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { makeSpots, makePaths } from './life/spots.js';
import { Site } from './kit/site.js';
import { createMaterials, loadLayers } from './materials.js';
import { loadLight } from './light.js';
import { build, buildFar } from './build.js';
import { STREET } from './plan.js';
import { CELL_ROOM } from './square/cell.js';
import { LOOKOUT } from '../madrasa/plan.js';
import { AROUND } from '../landscape/around.js';
import { createMirror, createStillWater } from '../landscape/mirror.js';
import { createFloor } from './street/floor.js';

const FLAT = { brick_plain: 0xb8926a, brick_roof: 0xa8845e, plaster: 0xd8c8a8, wood_carved: 0x7a5634, lattice: 0x7a5634 };
/** Small goods are drawn in full up to the first distance, simplified up to the second. In the street, awnings hide what ends there. */
const GOODS_RANGE = [
  [2, 24],
  [3, 28],
  [4, 34],
];
/** From higher up than this nobody makes out the shadows of the bricks and pots in the builders' yard. */
const YARD_SHADOWS = 30;
/** On the open square goods are seen from the air, this far away. */
const IN_THE_OPEN = 140;

/** Roofs and closed yards are out of sight for anyone lower than this. */
const ROOFS_FROM = 3.4;

export async function create(ctx) {
  const detail = ctx.quality.detail ?? 2,
    sunDirection = uniform(new THREE.Vector3(0, 1, 0));
  const [layers, light] = await Promise.all([loadLayers({ detail }), loadLight({ rooms: [CELL_ROOM] })]);
  const materials = createMaterials({ layers, light, sunDirection, centre: STREET.x });
  const site = new Site((x, z) => ctx.heightAt(x, z));
  build(site);

  const made = new Map();
  const tile = (name, street) => {
    const key = name + street;
    if (!made.has(key)) {
      const m =
        ctx.modules.tiles?.material?.(name) ||
        new THREE.MeshStandardNodeMaterial({ color: FLAT[name] ?? 0x2f9aa0, roughness: FLAT[name] ? 0.92 : 0.35 });
      made.set(key, street ? materials.inStreet(m) : m);
    }
    return made.get(key);
  };

  const mesh = (parent, batch, material, { cast = true, plain = false } = {}) => {
    if (!batch?.v) return null;
    const m = new THREE.Mesh(batch.geometry({ plain }), material);
    m.castShadow = cast;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    parent.add(m);
    return m;
  };
  const object = new THREE.Group(),
    swaps = [],
    far = buildFar(site.heightAt),
    [near, end] = GOODS_RANGE[detail];
  object.name = 'bazaar';
  for (const chunk of site.chunks.values()) {
    const group = new THREE.Group();
    group.name = chunk.name;
    swaps.push({
      fine: mesh(group, chunk.solid, materials.solid),
      plain: mesh(group, far.chunks.get(chunk.name).solid, materials.solid),
      near: detail >= 2 ? 6 : 3,
      end: Infinity,
    });
    mesh(group, chunk.cloth, materials.cloth);
    for (const [name, batch] of chunk.tiles) mesh(group, batch, tile(name, chunk.name.startsWith('street')), { plain: true });
    object.add(group);
  }
  for (const [key, batch] of site.goods)
    swaps.push({
      fine: mesh(object, batch, materials.solid, { cast: false }),
      plain: mesh(object, far.goods.get(key), materials.solid, { cast: false }),
      near,
      end: key.startsWith('street') ? end : IN_THE_OPEN,
    });
  mesh(object, site.water, createStillWater(createMirror(ctx.sky, AROUND)), { cast: false, plain: true });
  const cell = object.getObjectByName('student-cell'),
    lookout = object.getObjectByName('lookout');
  const roofs = [...site.chunks.keys()].filter((name) => /-(roof|yard)$/.test(name)).map((name) => object.getObjectByName(name));
  const yard = object.getObjectByName('lodge-yard');
  const behindHouses = ['khanaqah', 'caravanserai', 'square-east'].map((name) => object.getObjectByName(name));
  object.add(await createFloor({ ctx, heightAt: site.heightAt, lightInStreet: materials.lightInStreet }));
  const lamps = site.lamps.map(({ position, ...options }) => ({ lamp: ctx.lamps.add(position, options), full: options.intensity }));

  const box = new THREE.Box3(),
    zenith = new THREE.Color(),
    horizon = new THREE.Color();
  // the dusk sun is so low that the south houses would put the open part of the square in shade
  const shadeSquare = ({ name }) => {
    for (const m of object.getObjectByName('south-houses').children) m.castShadow = name !== 'dusk';
  };
  ctx.events.on('time', shadeSquare);
  shadeSquare({ name: ctx.sky.time });

  function update() {
    const now = ctx.sky.values;
    // the picture is exposed longer at night, so the lamps are turned down or the street would look like day
    const dim = Math.min(1, 1.45 / (now.lamps * now.exposure ** 2 + 0.01));
    for (const { lamp, full } of lamps) lamp.intensity = full * dim;
    materials.lampLevel.value = now.lamps * dim;
    sunDirection.value.copy(ctx.sky.uniforms.sunDir.value);
    zenith.setRGB(...now.zenith);
    horizon.setRGB(...now.horizon);
    // once the lamps are lit, the blue of the open sky is what shows against them
    materials.skyFill.value
      .copy(zenith)
      .multiplyScalar(0.6 + 4.4 * Math.min(1, now.lamps))
      .add(horizon.multiplyScalar(0.25))
      .multiplyScalar(now.skyIntensity);
    materials.sunFill.value
      .setRGB(...now.sunColor)
      .multiplyScalar(now.sunIntensity * Math.min(0.24, 0.012 + 0.5 * Math.max(0, sunDirection.value.y)));
    // in the street the houses hide everything on the far side of the square. Only the low dawn sun
    // throws the lodge's shadow as far as the last houses, so there it stays
    const { x, y, z } = ctx.camera.position,
      inside = Math.abs(x - STREET.x) < 4.5 && y < 4.5 && z > (sunDirection.value.x > 0.8 && sunDirection.value.y < 0.3 ? 150 : 112);
    for (const group of behindHouses) group.visible = !inside;
    lookout.visible = y > LOOKOUT.y;
    cell.visible = y < LOOKOUT.y + 4 && Math.abs(x) < 28 && z < 0;
    for (const group of roofs) group.visible = y > ROOFS_FROM;
    for (const m of yard.children) m.castShadow = y < YARD_SHADOWS;
    for (const { fine, plain, near, end } of swaps) {
      const d = box.copy(fine.geometry.boundingBox).distanceToPoint(ctx.camera.position);
      fine.visible = d < near;
      if (plain) plain.visible = d >= near && d < end;
    }
  }
  return { object, colliders: site.colliders, update, spots: makeSpots(), paths: makePaths(), light };
}
