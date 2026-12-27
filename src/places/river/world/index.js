import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { createAir } from './air.js';
import { createBounds } from './bounds.js';
import { createCrossing } from './ferry/crossing.js';
import { createHull } from './ferry/hull.js';
import { createRope } from './ferry/rope.js';
import { createGroundMaterial, loadGroundTextures } from './ground.js';
import { buildLanding } from './landing/index.js';
import { CREW, PATHS, SPOTS } from './landing/people.js';
import { createSmoke } from './landing/smoke.js';
import { createBirds } from './life/birds.js';
import { createCrew } from './life/crew.js';
import { createSplashes } from './life/splashes.js';
import { createTrader } from './life/trader.js';
import { createRiverMaterials } from './making/materials.js';
import { createLandLife } from './nature.js';
import { height } from './plan.js';
import { createPlants } from './plants/index.js';
import { createTerrain } from './terrain.js';
import { clearSky, createWarmUp, dressCamels } from './warm.js';
import { createWater } from './water/index.js';

function createGround(ctx, terrain, tex, ripples) {
  const fine = ctx.quality.detail > 0,
    ground = new THREE.Mesh(terrain.ground(), createGroundMaterial(tex, ripples, ctx.sky, { fine }));
  ground.name = 'ground';
  ground.receiveShadow = true;
  return ground;
}

export async function create(ctx) {
  const object = new THREE.Group(),
    afloat = new THREE.Group(),
    terrain = createTerrain(),
    { heightAt: groundAt } = terrain;
  const crossing = createCrossing(ctx, groundAt),
    heightAt = (x, z) => crossing.deckAt(x, z) ?? groundAt(x, z);
  const [tex, ripples, plants, materials, life] = await Promise.all([
    loadGroundTextures(ctx.assets),
    ctx.assets.texture('textures/river/ripples.webp', { kind: 'data' }),
    createPlants(ctx),
    createRiverMaterials(ctx),
    createLandLife(ctx, heightAt),
  ]);
  const ground = createGround(ctx, terrain, tex, ripples),
    air = createAir(ctx, ripples, groundAt);
  const water = createWater({ ctx, geometry: terrain.water(), ripples, air });
  const hull = createHull(materials),
    rope = createRope(ctx, groundAt),
    landing = buildLanding(groundAt, materials);
  const trader = createTrader(ctx, materials, groundAt, water),
    smoke = createSmoke(ctx, landing.smoke, ripples);
  const waders = SPOTS.filter((p) => height(p.x, p.z) < -0.05);
  const birds = createBirds(ctx),
    crew = createCrew(ctx, CREW, crossing),
    splashes = createSplashes(ctx, water, crossing, waders);
  const warmUp = createWarmUp(ctx, water),
    sunStrength = uniform(1);
  let dressed = false;

  clearSky(ctx);
  water.swaps.push(plants.mirror);
  water.unseen.push(air.object, smoke, splashes.object, plants.parts.shade, life.cover, life.animals);
  object.add(ground, water.object, ...landing.meshes, life.trees, life.cover);
  // floors under the visitor's feet are read once from `object`, so whatever moves stays out of it
  afloat.add(hull.object, rope.object, trader.object, plants.object, birds.object, life.animals, splashes.object, air.object, smoke);
  ctx.scene.add(afloat);

  return {
    object,
    crossing,
    materials,
    trader,
    life,
    colliders: [...createBounds(), ...crossing.colliders, ...plants.colliders, ...landing.colliders, ...life.colliders],
    spots: SPOTS,
    paths: PATHS,
    heightAt,
    update(dt, t) {
      if (!dressed && ctx.modules.camel) {
        dressed = true;
        dressCamels(ctx, ctx.modules.camel.object, sunStrength);
      }
      warmUp();
      sunStrength.value = ctx.sky.values.sunIntensity;
      air.update();
      plants.update();
      materials.update();
      water.update(t);
      // the hull is drawn where everybody stood on it this frame; only then does the timetable move on
      hull.update(crossing.state, groundAt, t);
      rope.update(crossing.state);
      crew.update(dt);
      life.update(dt);
      trader.update(dt);
      birds.update(t);
      splashes.update(dt, t);
      crossing.update(dt, t);
    },
  };
}
