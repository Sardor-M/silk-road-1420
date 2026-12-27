import * as THREE from 'three/webgpu';
import { positionWorld } from 'three/tsl';
import { loadMaps } from './maps.js';
import { loadTextures } from './textures.js';
import { createLight } from './light.js';
import { createMaterials } from './materials.js';
import { loadRock } from './rock.js';
import { wearHills } from './wear.js';
import { markTrails } from './trails.js';
import { createFlowers } from './flowers.js';
import { createGround, createHills, createCore } from './land.js';
import { createBlocks } from './blocks.js';
import { createWater } from './water.js';
import { createValley } from './valley.js';
import { createBeams } from './air.js';
import { createBirds } from './birds.js';
import { createFerns } from './ferns.js';
import { createHerds } from './herds.js';
import { createIbex } from './ibex.js';
import { createRattle } from './rattle.js';
import { createSites } from './sites/index.js';
import { layCairn, layFold, layHearth, layLookout, layPool } from './sites/stones.js';
import { createSplashes } from './splashes.js';
import { createSpout } from './spout.js';
import { createSpray } from './spray.js';
import { fillNearby } from './nearby.js';
import { createGreenery } from './greenery.js';
import { createPuffs, createTrail } from '../../../world/landscape/air.js';
import { createHaze } from '../../../world/landscape/haze.js';
import { SPOTS, PATHS } from '../people.js';
import { KEEP_CLEAR, LOOKOUT, TRAILS } from '../sites.js';

/** Metres the brook must drop from one of its rows to the next before drops hang over it. */
const FALL = 0.12;

/** The gorge: cliffs, ground, brook, plants, animals and air. */
export async function create(ctx) {
  const object = new THREE.Group(),
    { spring, cairn, ibex } = ctx.layout;
  object.name = 'pass';
  const [maps, tex, cliffs] = await Promise.all([loadMaps(), loadTextures(ctx.assets, ctx.quality.detail), loadRock(ctx)]);
  wearHills(maps, cliffs.topAt);
  markTrails(maps, [...PATHS, ...TRAILS]);
  const { heightAt, brookAt, brook } = maps,
    light = createLight(ctx, maps);
  const materials = createMaterials({ tex, maps, light, quality: ctx.quality });
  const rock = cliffs.build(materials, light),
    ground = createGround(maps, materials.ground);
  const blocks = createBlocks(ctx, maps, materials.block, {
    placed: [...layCairn(cairn, heightAt), ...layPool(spring), ...layFold(heightAt), ...layHearth(heightAt), ...layLookout(heightAt)],
    keepOut: KEEP_CLEAR,
  });
  const greenery = await createGreenery(ctx, {
    maps,
    blots: tex.blots,
    light,
    shadeLight: materials.shadeLight,
    ledges: cliffs.ledges,
    stones: blocks.large,
    isRock: cliffs.covers,
    keepOut: KEEP_CLEAR,
  });
  const valley = createValley(ctx, maps, tex, light),
    birds = createBirds();
  const [herds, goats, sites] = await Promise.all([
    createHerds(greenery.nature, maps, ctx.layout),
    createIbex(materials.hide, ibex),
    createSites(ctx, { heightAt, light, materials }),
  ]);
  const ferns = createFerns(cliffs.cracks, light, materials.shadeLight, [0.15, 0.35, 0.6][ctx.quality.detail]);
  const falls = brook.flatMap(([x, z, , level], i) => {
    const drop = i ? brook[i - 1][3] - level : 0;
    return drop > FALL ? [{ x, z, y: level + 0.05, strength: Math.min(1.1, 0.5 + drop * 2) }] : [];
  });
  falls.push({ x: spring.x + 0.4, y: spring.level + 0.1, z: spring.z - 0.5, strength: 0.7 });
  const splashes = createSplashes(light),
    sunny = { sky: ctx.sky.uniforms, sunStrength: light.sunAt(positionWorld) };
  const puffs = createPuffs({ earth: tex.blots }, sunny, createHaze(ctx.sky)),
    trail = createTrail(tex.track, heightAt);
  const rattle = createRattle(ctx, heightAt, puffs);
  object.add(
    rock.object,
    ground.object,
    createHills(maps, materials.ground, cliffs.covers),
    createCore(maps, materials.rock),
    blocks.object,
    ...greenery.objects,
    createWater(maps, tex, materials.brookAt, light, ctx.sky.uniforms),
    valley.object,
    birds.object,
    createBeams(ctx, tex, light),
    herds.object,
    goats.object,
    createSpout(spring, tex, light),
    splashes.object,
    puffs.object,
    trail.object,
    sites.object,
    ferns,
    createFlowers(maps, KEEP_CLEAR, light, materials.shadeLight, [0.3, 0.6, 1][ctx.quality.detail]),
    createSpray(falls, light, ctx.sky.uniforms),
    rattle.object,
  );

  /** The ledge of the lookout is a floor of its own above the slope. */
  function floorAt(x, z) {
    const onLedge = Math.abs(x - LOOKOUT.x) < LOOKOUT.wide / 2 && Math.abs(z - LOOKOUT.z) < LOOKOUT.deep / 2;
    return onLedge ? Math.max(LOOKOUT.y, heightAt(x, z)) : heightAt(x, z);
  }
  /** Height of the brook's surface at its nearest point. */
  function waterAt(x, z) {
    let best = brook[0],
      least = Infinity;
    for (const row of brook) {
      const d = (row[0] - x) ** 2 + (row[1] - z) ** 2;
      if (d < least) {
        least = d;
        best = row;
      }
    }
    return best[3];
  }
  ctx.events.on('step', ({ x, z, speed, heading, foot = false, raised = false }) => {
    if (raised) return;
    const bank = brookAt(x, z);
    if (bank < 0) {
      splashes.kick(x, waterAt(x, z), z, speed);
    } else {
      puffs.kick(x, heightAt(x, z), z, speed * Math.min(1, bank / 3) * (foot ? 0.4 : 1));
      if (!foot) trail.stamp(x, z, heading, 0.75);
    }
  });
  fillNearby(maps, light);

  const walls = maps.walls.map(([x, z, w, d, rot]) => ({ type: 'box', x, z, w, d, rot }));
  const byCamera = [rock, ground, blocks, valley, goats, sites],
    byClock = [birds, puffs, trail, splashes];
  return {
    object,
    heightAt: floorAt,
    waterAt,
    light,
    maps,
    sites,
    herds,
    colliders: [
      ...walls,
      ...blocks.colliders,
      ...greenery.colliders,
      ...sites.colliders,
      { type: 'circle', ...cairn, r: 0.85 },
      { type: 'circle', x: spring.x, z: spring.z, r: 1.35 },
    ],
    spots: SPOTS,
    paths: PATHS,
    update(dt, t) {
      light.update();
      for (const part of byCamera) part.update(ctx.camera, dt);
      for (const part of byClock) part.update(t);
      rattle.update(dt);
      greenery.nature.update(dt);
    },
  };
}
