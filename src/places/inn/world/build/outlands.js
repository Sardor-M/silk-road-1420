import { basket, bowl, bread, ewer, jar, saddle } from '../../../../world/bazaar/goods/pieces.js';
import { noise3 } from '../../../../world/bazaar/kit/random.js';
import { cart } from '../../../../world/bazaar/square/carts.js';
import { GARDEN, TOWER, WALLSIDE, WOOL } from '../camps.js';
import { bolster, quiltPile, rug, sleeper } from './bedding.js';
import { firewood, hearth } from './hearth.js';
import { fodder, packs, waterSkin } from './loads.js';
import { box, mudBox, sheet, wornCap } from './parts.js';
import { ridgeTent } from './tents.js';

const TAU = Math.PI * 2;
const MUD = { layer: 'mud', care: 0.25, warp: 0.07, tint: 0xdcd4c4 };

function seats(k, places) {
  for (const [x, z, turn, layer = 'carpetB'] of places) rug(k, x, 0, z, { w: 1.1, d: 1.6, turn, layer });
}

function wallside(k) {
  const { hearth: fire, ridge, packs: heaps } = WALLSIDE;
  hearth(k, fire.x, fire.z, { light: 16, range: 15 });
  seats(k, [
    [33.0, -156.2, 1.1],
    [35.4, -157.0, -0.4, 'carpetA'],
    [36.2, -154.8, 1.6],
  ]);
  for (const heap of heaps) packs(k, ...heap);
  const [first, second] = ridge.map((plan) => ridgeTent(k, plan.x, plan.z, plan));
  rug(first, 0, 0, -0.1, { w: 1.9, d: 2.4 });
  quiltPile(first, 0.6, 0.02, -1.15, { count: 4, w: 0.8 });
  bolster(first, -0.6, 0.03, -1.0);
  sleeper(second, -0.6, 0, 0, { turn: Math.PI });
  sleeper(second, 0.6, 0, -0.1, { turn: Math.PI, boots: false });
  fodder(k, 44.2, -153.4, 0.7);
  fodder(k, 29.6, -150.2, 0.6);
  firewood(k, 32.2, -152.6, { n: 25, turn: 0.8 });
  waterSkin(k, 38.4, -157.6);
  saddle(k, 28.4, 0.02, -154.6, { turn: 1.1 });
  ewer(k, 35.6, 0.02, -156.2, { h: 0.3 });
  bread(k, 33.6, 0.03, -156.8, { r: 0.13 });
  bowl(k, 33.9, 0.02, -156.5, { r: 0.11, h: 0.06, what: 'salt' });
  cart(k, 24.4, 0, -150.6, 0.9);
}

function woolTraders(k) {
  const { hearth: fire, ridge, packs: heaps } = WOOL;
  hearth(k, fire.x, fire.z, { light: 14, range: 14 });
  seats(k, [
    [-40.0, -106.9, 1.0],
    [-39.0, -104.6, -0.2, 'carpetA'],
  ]);
  for (const heap of heaps) packs(k, ...heap);
  const tent = ridgeTent(k, ridge.x, ridge.z, ridge);
  rug(tent, 0, 0, -0.1, { w: 1.9, d: 2.4, layer: 'carpetB' });
  quiltPile(tent, 0.5, 0.02, -1.1, { count: 5, w: 0.9 });
  fodder(k, -36.8, -112.2, 0.65);
  firewood(k, -41.4, -103.6, { turn: 0.4 });
  jar(k, -40.9, 0, -105.2, { h: 0.55, kind: 0 });
  basket(k, -37.4, 0, -104.9, { r: 0.22, h: 0.18, what: 'walnut' });
}

/** Mud wall with a worn top, from one point to another. */
function gardenWall(k, [ax, az], [bx, bz]) {
  const long = Math.hypot(bx - ax, bz - az),
    turn = Math.atan2(bx - ax, bz - az),
    m = k.within((ax + bx) / 2, 0, (az + bz) / 2, turn);
  m.solid(mudBox(0.5, 1.85, long, 0.7, false), { ...MUD, shift: [ax, az] });
  m.solid(wornCap(0.5, long), { ...MUD, shift: [bx, az] }, 0, 1.85, long / 2);
  m.collideBox(0, 0, 0.5, long);
}

/** Low bank of dug earth beside running water. */
function bank(k, [ax, az], [bx, bz], side) {
  const long = Math.hypot(bx - ax, bz - az),
    ox = (-(bz - az) / long) * side,
    oz = ((bx - ax) / long) * side;
  const point = (u, v) => {
    const q = side > 0 ? 1 - u : u,
      t = v * long,
      out = 0.36 + q * 0.95,
      high = 0.2 * Math.sin(Math.PI * Math.min(1, q * 1.25)) ** 0.7 * (1 + 0.5 * noise3(t * 0.7, q * 2, side * 5));
    return [ax + ((bx - ax) * t) / long + ox * out, high - 0.03 - 0.1 * Math.max(0, 0.12 - q) * 8, az + ((bz - az) * t) / long + oz * out];
  };
  k.solid(sheet(point, 10, Math.round(long / 0.5), 1.2, long), { layer: 'ground', tint: 0xe8d8bc, shift: [ax, bz] });
}

/** Where the water of the garden runs: past the east wall, and a branch under it between the beds. */
export const DITCHES = [
  [
    [GARDEN.ditch, GARDEN.z1 + 4],
    [GARDEN.ditch, GARDEN.z0 - 3],
  ],
  [
    [GARDEN.ditch - 0.4, GARDEN.middle],
    [GARDEN.x0 + 3, GARDEN.middle],
  ],
];

function garden(k) {
  const { x0, x1, z0, z1, gate, middle, ditch } = GARDEN;
  gardenWall(k, [x0, z0], [x1, z0]);
  gardenWall(k, [x0, z1], [x1, z1]);
  gardenWall(k, [x0, z0], [x0, z1]);
  gardenWall(k, [x1, z0], [x1, middle - 0.7]);
  gardenWall(k, [x1, middle + 0.7], [x1, gate - 1.1]);
  gardenWall(k, [x1, gate + 1.1], [x1, z1]);
  k.solid(mudBox(0.5, 1.2, 1.5, 0.5), MUD, x1, 0.72, middle);
  const [[top, end], [from, to]] = DITCHES;
  bank(k, top, end, 1);
  bank(k, top, [ditch, middle + 0.9], -1);
  bank(k, [ditch, middle - 0.9], end, -1);
  for (const side of [-1, 1]) bank(k, from, to, side);
  // a slab and two logs lead over the ditch to the gate
  k.solid(box(2.7, 0.09, 1.1, { bevel: 0.02 }), { layer: 'planks', tint: 0xc8b090 }, ditch, 0.17, gate);
  for (const s of [-0.95, 0.95]) k.solid(box(0.14, 2.1, 0.16), { layer: 'log' }, x1, 0, gate + s);
  k.solid(box(0.18, 0.16, 2.5), { layer: 'log' }, x1, 2.1, gate);
  // earth thrown up between the furrows
  for (let i = 0; i < 9; i++) {
    for (const [near, far] of [
      [middle - 2, z0 + 3],
      [middle + 2, gate - 2],
    ]) {
      const x = x0 + 5 + i * 2.6,
        long = Math.abs(far - near);
      const ridge = (u, v) => [
        x + (u - 0.5) * 1.5,
        0.17 * Math.sin(u * Math.PI) ** 1.5 * Math.min(1, v * 12, (1 - v) * 12) * (1 + 0.4 * noise3(i, v * long, u * 3)) - 0.01,
        Math.max(near, far) - v * long,
      ];
      k.solid(sheet(ridge, 8, Math.round(long / 0.45), 1.5, long), { layer: 'ground', tint: 0xb89c78, shift: [i, near] });
    }
  }
}

/** Lays the courses level, however high the wall still stands at that place. */
function coursed(shape) {
  for (let i = 0; i < shape.p.length / 3; i++) shape.uv[i * 2 + 1] = shape.p[i * 3 + 1];
  return shape;
}

/** Height of what still stands of the tower, all the way round. */
const standing = (a) => {
  const jag = 0.7 * noise3(Math.cos(a) * 3, 7, Math.sin(a) * 3) + 0.35 * noise3(Math.cos(a) * 9, 2, Math.sin(a) * 9);
  // broken off brick by brick
  return Math.round((6.2 + 1.7 * Math.cos(a - 2.1) + 1.9 * jag) * 3.5) / 3.5;
};

/** The ruined watchtower: a round shell of brick, split open on the side of the road, its bricks lying around. */
function tower(k) {
  const m = k.within(TOWER.x, TOWER.high, TOWER.z, 0),
    { wide } = TOWER,
    open = 0.34,
    from = -Math.PI / 2 + open,
    span = TAU - open * 2;
  const shell = (radius, inward) => (u, v) => {
    const a = from + (inward ? 1 - u : u) * span,
      edge = Math.min(1, u * 14, (1 - u) * 14),
      y = v * Math.max(0.5, standing(a) * (0.35 + 0.65 * edge)),
      r = radius - y * 0.045;
    return [Math.sin(a) * r, y - 0.3, Math.cos(a) * r];
  };
  m.tile('fort_brick', coursed(sheet(shell(wide, false), 96, 12, span * wide, 7)));
  m.tile('fort_brick', coursed(sheet(shell(wide - 0.95, true), 96, 12, span * wide * 0.8, 7)));
  const outer = shell(wide, false),
    inner = shell(wide - 0.95, false);
  const rim = (u, v) => {
    const a = outer(u, 1),
      b = inner(u, 1);
    return a.map((q, axis) => q + (b[axis] - q) * v + (axis === 1 ? 0.12 * Math.sin(v * Math.PI) : 0));
  };
  m.tile('fort_brick', sheet(rim, 96, 2, span * wide, 0.95));
  for (const u of [0, 1]) {
    const cheek = (s, v) => {
      const a = outer(u, v),
        b = inner(u, v);
      return a.map((q, axis) => q + (b[axis] - q) * (u ? s : 1 - s));
    };
    m.tile('fort_brick', coursed(sheet(cheek, 1, 8, 0.95, 3)));
  }
  for (let i = 0; i < 70; i++) {
    const a = k.rnd.chance(0.6) ? -Math.PI / 2 + k.rnd.around(0, 0.9) : k.rnd.next() * TAU,
      r = wide + 0.3 + k.rnd.next() ** 2 * 5,
      size = k.rnd.range(0.2, 0.62);
    m.tile(
      'fort_brick',
      box(size, size * 0.55, size * 0.8, { bevel: 0.03 }),
      Math.sin(a) * r,
      -0.12 - Math.max(0, r - 5) * 0.16,
      Math.cos(a) * r,
      [k.rnd.around(0, 0.4), k.rnd.next() * 6, k.rnd.around(0, 0.4)],
    );
  }
  for (let i = 0; i < 12; i++) {
    const a = from + ((i + 0.5) / 12) * span;
    m.collideCircle(Math.sin(a) * (wide - 0.35), Math.cos(a) * (wide - 0.35), 0.85);
  }
}

export function buildOutlands(kit) {
  const at = (name) => kit(name, 0, 0, 0, name);
  wallside(at('wallside'));
  woolTraders(at('wool'));
  garden(at('garden'));
  tower(at('tower'));
}
