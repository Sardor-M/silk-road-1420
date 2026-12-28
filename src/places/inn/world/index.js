import * as THREE from 'three/webgpu';
import { createDecals } from '../../../surfaces/decals.js';
import { createMirror, createStillWater } from '../../../world/landscape/mirror.js';
import { random } from '../../../world/landscape/noise.js';
import { around } from './around.js';
import { build, buildFar } from './build/index.js';
import { createThief } from './event.js';
import { createFires } from './fire.js';
import { createGround, createGroundMesh } from './ground.js';
import { createHills } from './hills.js';
import { TREES, plant } from './growth.js';
import { makePaths, makeSpots } from './life.js';
import { loadLight } from './light.js';
import { makeMarks } from './marks.js';
import { createInnMaterials } from './materials.js';
import { createLateCaravan } from './late-caravan.js';
import { createMist } from './mist.js';
import { createScrub } from './scrub.js';
import { createHeavens } from './sky/index.js';
import { createDitchWater } from './water.js';

/** Small goods are drawn in full up to the first distance, simplified up to the second, then not at all. */
const GOODS_RANGE = [
  [6, 45],
  [10, 80],
  [16, 120],
];

/** Puts the built batches into the scene. Returns a function that swaps the goods by distance. */
function assemble(site, far, materials, object, detail) {
  const mesh = (batch, material, { cast = true, plain = false } = {}) => {
    if (!batch?.v) return null;
    const m = new THREE.Mesh(batch.geometry({ plain }), material);
    m.castShadow = cast;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    object.add(m);
    return m;
  };
  for (const { solid, cloth, tiles } of site.chunks.values()) {
    mesh(solid, materials.solid);
    mesh(cloth, materials.cloth, { cast: false });
    for (const [name, batch] of tiles) mesh(batch, materials.tile(name), { plain: true });
  }
  const [near, end] = GOODS_RANGE[detail],
    box = new THREE.Box3();
  const swaps = [...site.goods].map(([key, batch]) => ({
    fine: mesh(batch, materials.solid, { cast: false }),
    plain: mesh(far.goods.get(key), materials.solid, { cast: false }),
  }));
  return (eye) => {
    for (const { fine, plain } of swaps) {
      const d = box.copy(fine.geometry.boundingBox).distanceToPoint(eye);
      fine.visible = d < near;
      if (plain) plain.visible = d >= near && d < end;
    }
  };
}

/** Lamps, lamp light in the materials and the light of the sky, all following the hour. */
function createLighting(ctx, site, materials, carried) {
  // light through the pierced lid of a yard lantern is drawn as stars (see surfaces/stars.js), so its even light is kept low
  const lamps = site.lamps.map(({ position, pierced, ...options }) => {
    const full = (options.intensity ?? 10) * (pierced ? 0.55 : 1);
    return { lamp: ctx.lamps.add(position, { ...options, intensity: full }), full };
  });
  lamps.push(...carried);
  const zenith = new THREE.Color(),
    horizon = new THREE.Color();
  return () => {
    const now = ctx.sky.values,
      dim = Math.min(1, 1.45 / (now.lamps * now.exposure ** 2 + 0.01));
    for (const { lamp, full } of lamps) lamp.intensity = full * dim;
    materials.lampLevel.value = now.lamps * dim;
    materials.sunDirection.value.copy(ctx.sky.uniforms.sunDir.value);
    zenith.setRGB(...now.zenith);
    horizon.setRGB(...now.horizon);
    materials.skyFill.value.copy(zenith).multiplyScalar(0.6).add(horizon.multiplyScalar(0.25)).multiplyScalar(now.skyIntensity);
    const height = Math.max(0, materials.sunDirection.value.y);
    materials.sunFill.value.setRGB(...now.sunColor).multiplyScalar(now.sunIntensity * Math.min(0.24, 0.012 + 0.5 * height));
  };
}

export async function create(ctx) {
  const detail = ctx.quality.detail ?? 2,
    object = new THREE.Group();
  object.name = 'inn';
  const site = build(),
    far = buildFar(),
    ground = createGround();
  const [heavens, light] = await Promise.all([createHeavens(ctx), loadLight(`${import.meta.env.BASE_URL}textures/inn/light.bin`)]);
  const lanterns = site.lamps.filter((lamp) => lamp.pierced).map((lamp) => lamp.position);
  const materials = await createInnMaterials(ctx, light, lanterns);
  const swapGoods = assemble(site, far, materials, object, detail);
  const mirror = createMirror(ctx.sky, around(TREES)),
    basins = new THREE.Mesh(site.water.geometry({ plain: true }), createStillWater(mirror));
  basins.receiveShadow = true;
  const mist = createMist(),
    scrub = createScrub(detail);
  const [land, marks, growth, late, water] = await Promise.all([
    createGroundMesh(ctx, ground, { lit: materials.lit, mirror, nightLevel: mist.level }),
    createDecals(makeMarks(random(77)), { lit: materials.inStreet }),
    plant(ctx, { heightAt: ground.heightAt, light, clumps: scrub.list }),
    createLateCaravan(ctx, ground.heightAt, materials.lampLevel),
    createDitchWater(ctx, mirror),
  ]);
  const thief = createThief(ctx, growth.thief);
  object.add(heavens.object, land, createHills(), mist.mesh, scrub.mesh, water, basins, marks, ...growth.objects, ...late.objects);
  object.add(createFires(site.fires, materials.lampLevel), thief.object);
  const lighting = createLighting(ctx, site, materials, late.lights);

  function update(dt, t) {
    heavens.update(dt);
    late.update(dt, t);
    scrub.follow(ctx.camera);
    mist.level.value = ctx.sky.values.stars;
    lighting();
    thief.update(dt);
    growth.update(dt);
    swapGoods(ctx.camera.position);
  }
  return {
    object,
    colliders: [...site.colliders, ...growth.colliders, ...late.colliders],
    heightAt: ground.heightAt,
    spots: makeSpots(),
    paths: makePaths(),
    light,
    heavens,
    thief,
    update,
  };
}
