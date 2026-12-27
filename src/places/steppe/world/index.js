import * as THREE from 'three/webgpu';
import { LAYOUT } from '../layout.js';
import { createAir } from './air.js';
import { createSurfaces } from './build/materials.js';
import { buildPlaces } from './build/meshes.js';
import { buildCamp } from './camp/index.js';
import { createCistern } from './cistern/index.js';
import { depthAt } from './cistern/plan.js';
import { buildYard } from './cistern/yard.js';
import { createGroundMaterial, loadGround } from './ground.js';
import { createLand } from './land.js';
import { createLife } from './life/index.js';
import { createPlants } from './plants/index.js';
import { SPOTS } from './people.js';
import { createBlowing } from './storm/blowing.js';
import { createHills } from './storm/hills.js';
import { createStorm } from './storm/index.js';
import { createLight } from './storm/light.js';
import { createOnFoot } from './storm/onFoot.js';
import { createFront } from './storm/wall/front.js';
import { createWall } from './storm/wall/index.js';
import { createTrail } from './trail/index.js';
import { buildOfferings } from './trail/offerings.js';
import { buildWindbreak } from './trail/windbreak.js';
import { createVisitor } from './visitor.js';

const { camp, cistern, cairn, windbreak } = LAYOUT;
/** The ground mesh reaches the horizon, so every part of the scene is compiled in the first frames, seen or not. */
const WARM_UP = 3;

/** The Hungry Steppe: grass, salt, a cistern, a family's tent, and the storm. */
export async function create(ctx) {
  const land = createLand(),
    tex = await loadGround(ctx.assets),
    air = createAir(ctx, tex.drift),
    visitor = createVisitor(ctx),
    storm = createStorm(ctx, visitor),
    front = createFront(ctx, storm, tex.drift),
    { heightAt } = land;
  const ground = new THREE.Mesh(land.geometry(), front.swallow(createGroundMaterial(tex, land, air, ctx.sky)));
  ground.receiveShadow = true;
  ground.frustumCulled = false;

  const [plants, wall, well, surfaces] = await Promise.all([
    createPlants(ctx, { tex, land, air, front }),
    createWall(ctx, front),
    createCistern(ctx, front, tex.earth),
    createSurfaces(ctx, { air, front }),
  ]);
  const built = buildPlaces(ctx, heightAt, surfaces, [
    { name: 'camp', x: camp.x, z: camp.z, build: buildCamp },
    { name: 'well', x: cistern.x - 10, z: cistern.z + 2, build: buildYard },
    { name: 'cairn', x: cairn.x, z: cairn.z, build: buildOfferings },
    { name: 'windbreak', x: windbreak.x, z: windbreak.z, build: buildWindbreak },
  ]);
  const trail = createTrail(heightAt, front, air, tex.earth),
    life = await createLife(ctx, { nature: plants.nature, heightAt, front, air, drift: tex.drift, storm, visitor }),
    blowing = createBlowing(ctx, land, air, tex.drift, storm),
    light = createLight(ctx, storm),
    hills = createHills(ctx, storm),
    onFoot = createOnFoot(ctx, storm);
  const parts = { hills, trail, life, blowing, ground: { object: ground }, plants, wall, well, built, onFoot };

  const object = new THREE.Group();
  object.name = 'steppe';
  for (const [name, part] of Object.entries(parts)) {
    part.object.name = name;
    object.add(part.object);
  }

  let frames = 0;
  function update(dt, t) {
    visitor.update(dt);
    storm.update(dt, t);
    light.update(dt);
    hills.update();
    surfaces.update();
    built.update();
    air.update(dt, storm.blowing);
    front.update(dt);
    plants.update(dt);
    wall.update();
    life.update(dt, t);
    blowing.update(dt);
    onFoot.update(dt);
    if (frames >= WARM_UP) return;
    frames++;
    object.traverse((o) => {
      if (o.isMesh) o.visible = true;
    });
  }
  return {
    object,
    colliders: [well, trail, plants, built].flatMap((part) => part.colliders),
    /** The ground for feet: it goes down the steps of the cistern. */
    heightAt: (x, z) => depthAt(x, z) ?? heightAt(x, z),
    spots: SPOTS,
    paths: [],
    sounds: soundsOf(heightAt, storm),
    update,
    storm,
    life,
    surfaces,
  };
}

/** What is heard close by: larks high over the grass, the camp, water dripping in the hall. */
function soundsOf(heightAt, storm) {
  const calm = () => storm.at < 0.85 || storm.at > 2.3,
    hours = ['dawn', 'day'];
  const lark = (x, z, every) => ({ name: 'lark', at: { x, y: 11, z }, every, level: 1.3, reach: 60, hours, when: calm });
  return [
    lark(-9, -30, [6, 9]),
    lark(18, -58, [7, 13]),
    lark(-12, -112, [6, 11]),
    lark(9, -600, [6, 10]),
    { name: 'bleat', at: { x: camp.x + 5, y: 1, z: camp.z - 12 }, every: [5, 16] },
    { name: 'bleat', at: { x: camp.x - 6, y: 0.8, z: camp.z - 7 }, every: [9, 22] },
    { name: 'flap', at: { x: camp.x, y: 2.5, z: camp.z - 1 }, level: 0.6 },
    { name: 'flies', at: { x: camp.x - 6, y: 1, z: camp.z - 7 } },
    { name: 'drip', at: { x: cistern.x, y: cistern.water, z: cistern.z }, every: [1.6, 5], level: 1.4 },
    { name: 'flap', at: { x: cairn.x, y: heightAt(cairn.x, cairn.z) + 2.4, z: cairn.z }, level: 0.8 },
    { name: 'creak', at: { x: camp.x - 5.5, y: 1, z: camp.z - 2.9 }, every: [4, 9] },
  ];
}
