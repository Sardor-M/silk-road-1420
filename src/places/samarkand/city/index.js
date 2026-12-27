import * as THREE from 'three/webgpu';
import { LAYOUT } from '../../../world/layout.js';
import { fbm, noise2, random } from '../../../world/landscape/noise.js';
import { isFree, landHeight } from '../../../world/landscape/outskirts.js';
import { inView, toRect } from '../../../world/landscape/plan.js';
import { COLORS, Mason, PAINT } from './mason.js';
import { house } from './house.js';
import { GREEN, LANE, PITCH, plots, quarter, SPECIAL } from './quarter.js';
import { createCityMaterial } from './material.js';
import { createFolk } from './folk.js';

const PLAY = { x0: -74, x1: 74, z0: -84, z1: 262 };
/** Distance from the square up to which houses are built one by one, in blocks from a pattern, and as mere shapes. */
const NEAR = 34,
  MID = 200,
  FAR = 900;
/** Just over the head of a rider. Lower eyes see nothing of the town behind its first walls. */
const ABOVE_WALLS = 3.4;
const HOMES = 6;
const SECTORS = 6,
  SMOKES = 20;
const { bibiKhanym, gurEmir, citadel } = LAYOUT.skyline;
const GREAT = [
  [bibiKhanym, 165],
  [gurEmir, 100],
  [citadel, 185],
];

const up = new THREE.Vector3(0, 1, 0);

/** A point of the street grid after the town has bent it. */
function bent(gx, gz) {
  const move = (seed) => 34 * noise2(gx / 260, gz / 260, seed) + 13 * noise2(gx / 115, gz / 115, seed + 1);
  return [gx + move(3), gz + move(9)];
}

/** Where a block of the town lies: skewed and stretched with the lanes round it, and leaning with the land. */
function spot(i, k, r) {
  // every row starts somewhere else, so no lane runs straight through the town
  const gx = (i + 0.5 * noise2(k * 7.3, 1.7, 21) + 0.5 * (k & 1)) * PITCH,
    gz = k * PITCH + 20,
    half = PITCH / 2;
  const [x, z] = bent(gx, gz),
    y = landHeight(x, z);
  const side = (from, to) => {
    const dx = to[0] - from[0],
      dz = to[1] - from[1],
      long = Math.hypot(dx, dz);
    const size = Math.min(1.3, Math.max(0.72, (long - LANE) / (PITCH - LANE))) / long;
    return new THREE.Vector3(dx * size, 0, dz * size);
  };
  const right = side(bent(gx - half, gz), bent(gx + half, gz)),
    front = side(bent(gx, gz - half), bent(gx, gz + half)),
    e = 12;
  for (const axis of [right, front]) {
    axis.y = (landHeight(x + axis.x * e, z + axis.z * e) - landHeight(x - axis.x * e, z - axis.z * e)) / (2 * e);
  }
  const matrix = new THREE.Matrix4().makeBasis(right, up, front).setPosition(x, y, z);
  return { x, y, z, matrix: matrix.multiply(new THREE.Matrix4().makeRotationY((Math.floor(r() * 4) * Math.PI) / 2)) };
}

/** Fits a plot into the free land beside the square: whole, or cut down to a corner of itself. */
function fit(plot, block) {
  const at = (x, z) => new THREE.Vector3(x, 0, z).applyMatrix4(block.matrix);
  for (const share of [1, 0.72, 0.5]) {
    for (const [i, k] of share === 1
      ? [[0, 0]]
      : [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ]) {
      const w = plot.w * share,
        d = plot.d * share;
      if (w < 7.5 || d < 8) continue;
      const x = plot.x + (i * (plot.w - w)) / 2,
        z = plot.z + (k * (plot.d - d)) / 2,
        corners = [];
      for (const a of [-0.5, 0, 0.5]) for (const c of [-0.5, 0, 0.5]) corners.push(at(x + a * w, z + c * d));
      if (corners.every((p) => isFree(p.x, p.z, 0.6))) return { ...plot, x, z, w, d };
    }
  }
  return null;
}

/** chance: 0..1. green: how much of a garden suburb it is there. */
function kindOf(chance, green, r) {
  if (chance < 0.05) return 'mosque';
  if (chance < 0.075) return 'bath';
  if (chance < 0.135) return 'littleSquare';
  if (chance < 0.2) return 'manor';
  if (chance > 0.93 || (green > 0.26 && chance > 0.42)) return r.pick(GREEN);
  return `home${Math.floor(r() * HOMES)}`;
}

/** All blocks of the town, sorted by how closely they will ever be seen. */
function survey(r) {
  const near = [],
    mid = [],
    far = [];
  for (let i = -23; i <= 23; i++) {
    for (let k = -23; k <= 28; k++) {
      const block = spot(i, k, r),
        away = toRect(block.x, block.z, PLAY),
        chance = r();
      if (away > FAR || GREAT.some(([c, radius]) => Math.hypot(block.x - c.x, block.z - c.z) < radius)) continue;
      const green = fbm(block.x / 260, block.z / 260, 2, 88) + away / 2600;
      block.kind = kindOf(chance, green, r);
      block.away = away;
      if (away < NEAR) near.push(block);
      else (away < MID ? mid : far).push(block);
    }
  }
  return { near, mid, far };
}

/** A tree from half a kilometre: one or two lumps of leaves. */
function clump(b, r, { x, z, kind, height }) {
  const poplar = kind === 'poplar',
    lumps = poplar ? 1 : 2,
    wide = height * (poplar ? 0.1 : 0.26),
    off = poplar ? 0 : 0.7;
  const foot = height * (poplar ? 0.08 : 0.28),
    crown = height - foot;
  for (let i = 0; i < lumps; i++) {
    const size = wide * r.range(0.8, 1.15),
      high = crown * r.range(0.8, 1);
    const profile = [
      [size * 0.6, foot],
      [size, foot + high * 0.35],
      [size * 0.6, foot + high * 0.8],
      [0.05, foot + high],
    ];
    b.paint(COLORS.leaf, r.range(0.7, 1.3));
    b.round(x + r.range(-off, off) * wide, z + r.range(-off, off) * wide, profile, 5, PAINT);
  }
}

/** The town round the square: houses with yards, small mosques, baths, walled gardens, smoke and people. */
export function createCity(tex, light, haze, { detail }) {
  const r = random(1420),
    material = createCityMaterial(tex, light, haze),
    object = new THREE.Group();
  object.name = 'city';
  const { near, mid, far } = survey(r),
    trees = [],
    chimneys = [],
    lanes = [];
  const distant = new THREE.Group();

  const plant = (block, list, low = false) => {
    for (const t of list) {
      const p = new THREE.Vector3(t.x, 0, t.z).applyMatrix4(block.matrix);
      if (isFree(p.x, p.z, 1.5) && !(low && t.height > 5 && inView(p.x, p.z))) {
        trees.push({ ...t, x: p.x, y: p.y, z: p.z, away: block.away });
      }
    }
  };

  const sectors = Array.from({ length: SECTORS }, () => new Mason());
  for (const block of near) {
    const b = sectors[Math.floor(((Math.atan2(block.z - 60, block.x) / (Math.PI * 2) + 1) % 1) * SECTORS)];
    for (const plot of plots(r)) {
      const place = fit(plot, block),
        own = [];
      if (!place) continue;
      const c = Math.cos(place.turn),
        s = Math.sin(place.turn);
      b.matrix.copy(block.matrix).multiply(new THREE.Matrix4().makeRotationY(place.turn).setPosition(place.x, 0, place.z));
      house(b, place, r, detail ? 2 : 1, own);
      plant(
        block,
        own.map((t) => ({ ...t, x: place.x + c * t.x + s * t.z, z: place.z - s * t.x + c * t.z })),
        true,
      );
    }
  }
  for (const b of sectors) {
    if (!b.position.length) continue;
    const mesh = new THREE.Mesh(b.geometry(), material);
    mesh.receiveShadow = true;
    object.add(mesh);
  }

  const kinds = [...Array.from({ length: HOMES }, (_, i) => `home${i}`), ...Object.keys(SPECIAL)];
  for (const [blocks, fineness] of [
    [mid, 1],
    [far, 0],
  ]) {
    for (const kind of kinds) {
      const list = blocks.filter((block) => block.kind === kind);
      if (!list.length) continue;
      const b = new Mason(),
        own = quarter(b, kind, random(50 + kinds.indexOf(kind) * 13), fineness);
      if (!fineness) {
        for (const t of own) clump(b, r, t);
      }
      const mesh = new THREE.InstancedMesh(b.geometry(), material, list.length);
      list.forEach((block, i) => mesh.setMatrixAt(i, block.matrix));
      mesh.computeBoundingSphere();
      distant.add(mesh);
      if (fineness) {
        for (const block of list) plant(block, own);
      }
    }
  }
  object.add(distant);

  for (const block of [...near, ...mid]) {
    const end = (x, z) => new THREE.Vector3(x, 0, z).applyMatrix4(block.matrix);
    for (const [a, b] of [
      [end(-21, 22.3), end(21, 22.3)],
      [end(22.3, -21), end(22.3, 21)],
    ]) {
      if (block.away < 150 && isFree(a.x, a.z, 1) && isFree(b.x, b.z, 1)) {
        lanes.push({ a: [a.x, landHeight(a.x, a.z), a.z], b: [b.x, landHeight(b.x, b.z), b.z] });
      }
    }
    if (chimneys.length < SMOKES && r() < 0.16) chimneys.push(end(r.range(-12, 12), r.range(-12, 12)).add(new THREE.Vector3(0, 3.4, 0)));
  }
  const folk = createFolk(lanes, haze, r, [80, 150, 220][detail]);
  object.add(folk);

  return {
    object,
    chimneys,
    trees,
    update(eye) {
      // garden walls and the first houses hide the rest of the town from anyone who stands on the ground
      distant.visible = eye.y > ABOVE_WALLS;
      folk.visible = eye.y > ABOVE_WALLS;
    },
  };
}
