import { box, heap, pole, rod } from '../kit/shapes.js';
import { Kit } from '../kit/site.js';
import { rng } from '../kit/random.js';
import { awning, shift } from '../kit/joinery.js';
import { bale, basket, drape, lantern, melon, sack } from '../goods/pieces.js';
import { BOOTHS, MARKET } from '../plan.js';
import { cart, fodder, trough } from './carts.js';
import { spread } from './pitches.js';

const AWNINGS = [
  { layer: 'cloth', tint: 0xb8452e },
  { layer: 'stripes', tint: 0xfff0dc },
  { layer: 'cloth', tint: 0xe2d2ae },
  { layer: 'cloth', tint: 0xd09038 },
  { layer: 'cloth', tint: 0x3b6f78 },
  { layer: 'sack', tint: 0xfff0d8 },
  { layer: 'cloth', tint: 0x8c3a42 },
];
const LOW = 2.15,
  HIGH = 2.6,
  WIDE = 3.3;

/** A cloth on four poles over goods that lie on the ground. */
function booth(site, chunk, { goods, x, z, heading }, i) {
  const k = new Kit(site, chunk, site.frame(x, z, heading), rng(`booth${i}`)),
    style = { ...AWNINGS[i % AWNINGS.length], shift: shift(k) };
  const wood = { layer: 'log', shift: shift(k) };
  awning(k, { w: WIDE, y0: HIGH, y1: LOW, z0: -1.4, z1: 1.35, style });
  for (const s of [-1, 1]) k.solid(pole(0.04, 0.032, HIGH + 0.08, 6), wood, s * (WIDE / 2 - 0.04), 0, -1.4);
  k.solid(rod([-WIDE / 2, HIGH, -1.4], [WIDE / 2, HIGH, -1.4], 0.028, 5), wood);
  if (k.rnd.chance(0.7)) for (const s of [-0.8, 0.8]) drape(k, s, HIGH - 0.04, -1.38, { w: 1.55, h: 1.9, folds: 3 });
  spread(k, goods, i);
  if (i % 3 !== 1) return;
  lantern(k, 0.4, LOW - 0.5, 0.7, { size: 1.1, kind: i % 2, rope: 0.3 });
  k.lamp(0.4, LOW - 0.35, 0.8, { intensity: 15, range: 10, color: 0xffa050 });
}

/** Melons piled up as they come from the fields; those that nobody can see are left out. */
function melonHeap(k, x, z, wide) {
  const step = 0.31,
    r = k.rnd;
  for (let layer = 0; layer < 4; layer++) {
    const across = wide - layer,
      deep = 4 - layer;
    for (let i = 0; i < across; i++) {
      for (let j = 0; j < deep; j++) {
        if (i && j && i < across - 1 && j < deep - 1) continue;
        melon(k, x + (i - (across - 1) / 2) * step, 0.13 + layer * 0.23, z + (j - (deep - 1) / 2) * step, { r: r.range(0.14, 0.18) });
      }
    }
  }
  k.collideBox(x, z, wide * step + 0.2, 4 * step + 0.2);
}

/** Loose grain on a mat, with the sacks it came in. */
function grainHeap(k, x, z, r, tint) {
  k.solid(box(r * 2.9, 0.015, r * 2.6, { bevel: 0.004 }), { layer: 'mat', shift: shift(k) }, x, 0.004, z, k.rnd.around(0, 0.3));
  k.solid(heap(r, r * 0.6, 20, 6, k.rnd.int(1, 40)), { layer: 'powder', tint }, x, 0, z);
  k.collideCircle(x, z, r);
  for (let i = 0; i < 5; i++) {
    const a = k.rnd.range(0, 6.28);
    sack(k, x + Math.cos(a) * (r + 0.4), 0, z + Math.sin(a) * (r + 0.4), { r: 0.25, h: 0.5, what: 'coriander' });
  }
}

/** A brass lantern on a low crate, where nothing hangs overhead. */
function lamplight(k, x, z) {
  k.solid(box(0.5, 0.45, 0.42), { layer: 'planks', shift: shift(k) }, x, 0, z);
  lantern(k, x, 0.5, z, { size: 1.2, kind: 1, rope: 0 });
  k.lamp(x, 1.5, z, { intensity: 14, range: 11, color: 0xffa858 });
}

function buildFarmers(site, chunk) {
  const { x, z } = MARKET.farmers,
    k = new Kit(site, chunk, site.frame(x, z), rng('farmers'));
  for (const [dx, dz, wide] of [
    [-3.6, -2.4, 8],
    [1.4, -3.2, 6],
    [-4.4, 2.6, 7],
  ])
    melonHeap(k, dx, dz, wide);
  grainHeap(k, 1.6, 1.4, 1.25, 0xd9b676);
  grainHeap(k, -1.1, 4.6, 0.95, 0xe6d3a4);
  grainHeap(k, 3.9, 4.1, 0.85, 0xb99058);
  const melons = (m, deck) => {
    for (let i = 0; i < 18; i++) melon(m, m.rnd.around(0, 0.42), deck + 0.12 + (i % 3) * 0.17, m.rnd.around(-0.15, 0.85), { r: 0.15 });
  };
  const sacks = (m, deck) => {
    for (const [sx, sz] of [
      [-0.3, -0.8],
      [0.3, -0.7],
      [-0.3, 0],
      [0.28, 0.1],
      [0, 0.6],
    ])
      bale(m, sx, deck, sz, { r: 0.25, h: 0.62 });
  };
  cart(k, -7.4, 0, 0.6, 0.35, { load: melons });
  cart(k, 5.6, 0, 0.4, -0.5, { load: sacks });
  for (const [dx, dz] of [
    [-0.8, -1],
    [-0.4, -0.2],
    [3.4, -1.9],
  ])
    basket(k, dx, 0, dz, { r: 0.28, h: 0.3 });
  lamplight(k, -1.6, 0.6);
}

/** Where animals are bought: ropes to tie them to, hay, water and bales. */
function buildAnimalMarket(site, chunk) {
  const { x, z } = MARKET.animals,
    k = new Kit(site, chunk, site.frame(x, z), rng('animals')),
    wood = { layer: 'log' };
  for (const [ax, az, bx, bz] of MARKET.ropes) {
    const long = Math.hypot(bx - ax, bz - az),
      posts = Math.round(long / 3);
    for (let i = 0; i <= posts; i++) {
      const px = ax + ((bx - ax) * i) / posts,
        pz = az + ((bz - az) * i) / posts;
      k.solid(pole(0.06, 0.05, 1.15, 7), wood, px, -0.05, pz);
      k.collideCircle(px, pz, 0.15);
    }
    k.solid(rod([ax, 0.95, az], [bx, 0.95, bz], 0.018, 5), { layer: 'sack', tint: 0xf0e0bc });
  }
  for (const [dx, dz, r] of [
    [-7.6, -4.6, 1.3],
    [-6.4, -2.2, 0.8],
    [7.6, 8.2, 1.1],
  ])
    fodder(k, dx, 0, dz, r);
  trough(k, -8.6, 0, 5.6, 1.45, 4.4);
  for (const [dx, dz] of [
    [-4.6, 10.6],
    [-3.9, 10.9],
    [-4.3, 11.5],
    [6.2, -7.4],
    [6.9, -7.1],
  ])
    bale(k, dx, 0, dz, { r: 0.3, h: 0.8 });
  for (const [dx, dz] of [
    [-4.4, 9.4],
    [1.6, -3.4],
  ])
    lamplight(k, dx, dz);
  // the drivers' place for the evening
  const { x: dx, z: dz } = MARKET.drivers;
  k.solid(box(3.6, 0.016, 2.8, { bevel: 0.005 }), { layer: 'mat', shift: shift(k) }, dx, 0.004, dz, 0.2);
  lantern(k, dx, 0.03, dz, { size: 1.3, kind: 0, rope: 0 });
  k.lamp(dx, 1.1, dz, { intensity: 17, range: 12, color: 0xffa858 });
}

/** Glazed tiles laid out face up, sorted before the masons carry them to the lodge. */
function layTiles(site, chunk) {
  const { x, z, heading } = MARKET.tiles,
    k = new Kit(site, chunk, site.frame(x, z, heading), rng('tiles'));
  ['turquoise_glaze', 'girih_stars', 'strap_border', 'bannai_diagonal'].forEach((name, row) => {
    for (let i = 0; i < 5; i++) {
      if (k.rnd.chance(0.12)) continue;
      const turn = k.rnd.around(0, 0.05),
        at = [(i - 2) * 1.35, 0, (row - 1.5) * 1.35];
      k.solid(box(1.02, 0.03, 1.02, { bevel: 0.004 }), { layer: 'planks', shift: shift(k) }, ...at, turn);
      k.tile(name, box(0.94, 0.05, 0.94, { bevel: 0.004 }), ...at, turn);
    }
  });
  k.collideBox(0, 0, 6.8, 5.3);
}

/** Everything that is bought and sold on the open side of the square, toward the bazaar and the inn. */
export function buildMarket(site) {
  const chunk = site.chunk('square-market');
  chunk.whole = true;
  BOOTHS.forEach((spot, i) => booth(site, chunk, spot, i));
  buildFarmers(site, chunk);
  buildAnimalMarket(site, chunk);
  layTiles(site, chunk);
}
