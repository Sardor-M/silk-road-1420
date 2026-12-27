import * as THREE from 'three/webgpu';
import { Shapes } from '../shapes.js';
import { brickMaterial } from './material.js';
import { C, HALF, OUT, PORTAL, R, STEP } from './plan.js';
import { portal } from './portal.js';
import { hall, outside } from './shell.js';
import { stairs } from './stairs.js';
import { waterMesh } from './water.js';

/** A sardoba: a brick dome over a sunken pool of rain and snow water, with steps going down to it through a plain portal. */
export async function createCistern(ctx, front, earth) {
  const load = (name, kind) => ctx.assets.texture(`textures/tiles/${name}.webp`, { kind });
  const [color, normal, orm, paving, pavingNormal] = await Promise.all([
    load('brick_plain.color', 'color'),
    load('brick_plain.normal', 'data'),
    load('brick_plain.orm', 'data'),
    load('brick_roof.color', 'color'),
    load('brick_roof.normal', 'data'),
  ]);
  const b = new Shapes();
  b.place(C.x, 0, C.z, Math.PI);
  for (const build of [outside, portal, stairs, hall]) build(b);
  const walls = new THREE.Mesh(b.geometry(), front.swallow(brickMaterial({ color, normal, orm, paving, pavingNormal, earth })));
  walls.castShadow = walls.receiveShadow = true;
  const object = new THREE.Group();
  object.add(walls, waterMesh(ctx));
  return { object, colliders: [...forCamels(), ...forPeople()] };
}

/** A box from `near` to `far` metres before the middle of the dome and from `left` to `right` beside the stairs. */
const wall = (near, far, left, right, stops) => ({
  type: 'box',
  x: C.x - (near + far) / 2,
  z: C.z - (left + right) / 2,
  w: far - near,
  d: right - left,
  stops,
});

function forCamels() {
  const { back, front, half } = PORTAL;
  return [
    { type: 'circle', x: C.x, z: C.z, r: OUT + 0.1, stops: 'camel' },
    wall(back, front, -half, half, 'camel'),
    wall(front, STEP.to + 0.3, -HALF - 0.45, HALF + 0.45, 'camel'),
  ];
}

/** The round wall in pieces, open where the passage goes through it, then the portal and the parapets of the stairs. */
function forPeople() {
  const PARTS = 24,
    r = (R + OUT) / 2,
    step = (Math.PI * 2) / PARTS,
    shapes = [];
  for (let i = 2; i < PARTS - 1; i++) {
    const a = i * step;
    shapes.push({
      type: 'box',
      x: C.x - Math.cos(a) * r,
      z: C.z - Math.sin(a) * r,
      w: OUT - R,
      d: r * step * 1.05,
      rot: -a,
      stops: 'foot',
    });
  }
  for (const s of [1, -1]) {
    const beside = (near, far, wide) => wall(near, far, ...(s > 0 ? [HALF, HALF + wide] : [-HALF - wide, -HALF]), 'foot');
    shapes.push(beside(R - 0.8, PORTAL.front, PORTAL.half - HALF), beside(PORTAL.front, STEP.to + 0.3, 0.42));
  }
  return shapes;
}
