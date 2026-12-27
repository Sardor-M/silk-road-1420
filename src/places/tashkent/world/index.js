import * as THREE from 'three/webgpu';
import { attribute, dot, max, min, mix, step, uniform, vec3 } from 'three/tsl';
import { createMaterials, loadLayers } from '../../../world/bazaar/materials.js';
import { LAYER_INDEX } from '../../../world/bazaar/layers.js';
import { setFineness } from '../../../world/bazaar/kit/shapes.js';
import { loadGroundTextures } from '../../../world/landscape/groundMaterial.js';
import { createHaze } from '../../../world/landscape/haze.js';
import { createMirror, createStillWater } from '../../../world/landscape/mirror.js';
import { createDecals } from '../../../surfaces/decals.js';
import { createBirds, createPuffs, createTrail } from '../../../world/landscape/air.js';
import { TownSite, loose } from './site.js';
import { REEL, reel } from './reeling.js';
import { LAYOUT, SILK, inYard, toLine } from '../layout.js';
import { alongWay, aroundSquare } from './around.js';
import { createLight } from './light.js';
import { createMeshes } from './meshes.js';
import { createTerrain } from './terrain.js';
import { createGround } from './ground.js';
import { createLand } from './land.js';
import { buildRoof, drawMask } from './roof.js';
import { createBeams } from './beams.js';
import { buildLane, ditchColliders } from './lane.js';
import { buildMarket } from './market.js';
import { buildSquare } from './square.js';
import { createSpill } from './spill.js';
import { pondWater } from './pond.js';
import { buildStalls } from './stalls.js';
import { buildCrafts } from './crafts.js';
import { buildPacks } from './packs.js';
import { buildGate } from './gate.js';
import { buildOutside } from './outside.js';
import { buildTown } from './town.js';
import { planTown } from './townplan.js';
import { planCountry } from './countryside.js';
import { paintCountry } from './countrymap.js';
import { buildCrowns } from './crowns.js';
import { buildRooftops, roofCats, roofPeople } from './rooftops.js';
import { buildLitter } from './litter.js';
import { buildLoads } from './loads.js';
import { buildGroundSellers } from './groundsellers.js';
import { plantTown } from './nature.js';
import { createHills } from './hills.js';
import { makePaths, makeSpots } from './life.js';

/** Deepens colours that already have some, so that silk and fruit glow in the sun while mud stays mud. */
function vivid(node) {
  const c = vec3(node),
    low = min(c.r, min(c.g, c.b)),
    high = max(c.r, max(c.g, c.b)),
    strong = high.sub(low).div(high.max(0.02));
  const layer = attribute('props', 'vec4').x.mul(255),
    goods = step(LAYER_INDEX.mat + 0.5, layer).mul(max(step(layer, LAYER_INDEX.ground - 0.5), step(LAYER_INDEX.lattice + 0.5, layer)));
  return mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, strong.mul(goods).mul(0.45).add(1)).max(0.002);
}

const toRide = (x, z) => toLine(x, z, LAYOUT.road);

function build(site, sun) {
  buildLane(site);
  buildMarket(site);
  buildRoof(site, sun);
  buildSquare(site);
  buildStalls(site);
  buildCrafts(site);
  buildLoads(site);
  buildPacks(site);
  buildGroundSellers(site);
  buildGate(site);
  buildLitter(site);
  return buildOutside(site);
}

export async function create(ctx) {
  const detail = ctx.quality.detail ?? 2,
    sunDirection = uniform(new THREE.Vector3(0, 1, 0)),
    sun = ctx.sky.uniforms.sunDir.value.clone();
  const [layers, tex] = await Promise.all([loadLayers({ detail }), loadGroundTextures(ctx.assets, detail)]);
  const glow = { sky: ctx.sky.uniforms, sunStrength: uniform(1), lamps: uniform(0) },
    haze = createHaze(ctx.sky),
    light = createLight();
  const materials = createMaterials({ layers, light, sunDirection }),
    terrain = createTerrain(),
    { heightAt } = terrain;
  for (const m of [materials.solid, materials.cloth]) m.colorNode = vivid(m.colorNode);

  const site = new TownSite(heightAt),
    growing = build(site, sun);
  setFineness(0.45);
  const far = new TownSite(heightAt);
  build(far, sun);
  const plans = { town: planTown(), country: planCountry() },
    maps = paintCountry(plans, detail);
  site.trees.push(...buildTown(far, plans.town));
  growing.farther = plans.country.trees.filter((t) => !t.painted);
  buildCrowns(far, [...growing.farther, ...site.trees.filter((t) => t.far)]);
  setFineness(0.75);
  buildRooftops(far);
  setFineness(1);

  const object = new THREE.Group(),
    town = createMeshes({ site, far, materials, detail });
  object.name = 'tashkent';
  object.add(town.object);

  object.add(await createDecals(site.marks, { lit: materials.inStreet }));
  const wheel = new THREE.Mesh(loose(reel), materials.solid),
    hub = inYard(SILK, REEL.x, REEL.z);
  wheel.position.set(hub.x, REEL.y, hub.z);
  wheel.castShadow = wheel.receiveShadow = true;
  object.add(wheel);
  const spill = createSpill(ctx, materials.solid, heightAt);
  object.add(spill.object);
  const planted = await plantTown(ctx, { site, growing, cats: roofCats(site.roofs, toRide), light, haze });
  object.add(...planted.objects);

  const onSquare = createMirror(ctx.sky, aroundSquare(site.trees)),
    onTheWay = createMirror(ctx.sky, alongWay(site.trees)),
    basins = new THREE.Mesh(site.water.geometry({ plain: true }), createStillWater(onSquare, 0x15160f));
  basins.receiveShadow = true;
  const fill = { lamps: materials.lampLevel, sun: materials.sunFill };
  object.add(
    ...createGround({ tex, maps, sky: ctx.sky, haze, light, fill, terrain, mirror: onTheWay }),
    createLand(tex, maps, haze, heightAt),
    createHills(tex, haze),
    pondWater(tex, onSquare),
    basins,
  );
  const beams = createBeams({ mask: drawMask(site.mats, [1024, 2048, 4096][detail]), tex, sky: ctx.sky, detail });
  const birds = createBirds(new THREE.Vector3(20, 25, 0)),
    puffs = createPuffs(tex, glow, haze),
    trail = createTrail(tex.track, heightAt);
  object.add(...beams.objects, birds.object, puffs.object, trail.object);
  ctx.events.on('step', ({ x, z, speed = 1, heading, foot = false, raised = false }) => {
    if (raised) return;
    if (!foot) trail.stamp(x, z, heading);
    puffs.kick(x, heightAt(x, z), z, foot ? speed * 0.4 : speed);
  });

  const lamps = site.lamps.map(({ position, ...options }) => ({
    lamp: ctx.lamps.add(position, options),
    full: options.intensity,
  }));
  const zenith = new THREE.Color(),
    horizon = new THREE.Color();
  function update(dt, t) {
    const now = ctx.sky.values,
      dim = Math.min(1, 1.45 / (now.lamps * now.exposure ** 2 + 0.01));
    for (const { lamp, full } of lamps) lamp.intensity = full * dim;
    materials.lampLevel.value = now.lamps * dim;
    sunDirection.value.copy(ctx.sky.uniforms.sunDir.value);
    zenith.setRGB(...now.zenith);
    horizon.setRGB(...now.horizon);
    materials.skyFill.value
      .copy(zenith)
      .multiplyScalar(0.6 + 4.4 * Math.min(1, now.lamps))
      .add(horizon.multiplyScalar(0.25))
      .multiplyScalar(now.skyIntensity);
    // the patches of sun on the ground light the roof and the shops from below; kept low so that the beams stand out
    materials.sunFill.value
      .setRGB(...now.sunColor)
      .multiplyScalar(now.sunIntensity * Math.min(0.03, 0.01 + 0.12 * Math.max(0, sunDirection.value.y)));
    glow.sunStrength.value = Math.min(3.2, now.sunIntensity * 0.45); // leaves let the light through, and would turn white in full sun
    glow.lamps.value = now.lamps;
    haze.update(ctx.scene);
    beams.update(now, ctx.camera, ctx.sky.weather);
    puffs.update(t);
    trail.update(t);
    birds.object.visible = ctx.sky.time !== 'night';
    if (birds.object.visible) birds.update(t);
    planted.update(dt);
    spill.update(dt);
    town.update(ctx.camera.position);
  }
  return {
    object,
    colliders: [...site.colliders, ...ditchColliders(), ...planted.trunks],
    heightAt,
    update,
    spots: [...makeSpots(), ...roofPeople(site.roofs, toRide)],
    paths: makePaths(),
    light,
    reel: wheel,
  };
}
