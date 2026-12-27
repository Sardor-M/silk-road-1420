import { box, lathe, pole, rod, sheet } from '../../../world/bazaar/kit/shapes.js';
import { plank, shift } from '../../../world/bazaar/kit/joinery.js';
import * as P from '../../../world/bazaar/goods/pieces.js';
import { GRAIN, grainHeap } from './yardthings.js';

/** Traders without a shop. Every stall faces its own +z. */
export const STALLS = {
  bread: { x: 37.4, z: 6.0, heading: Math.PI - 0.12 },
  hay: { x: 5.0, z: 7.6, heading: Math.PI + 0.25 },
  melons: { x: 34.5, z: 12.5, heading: Math.PI + 0.35 },
  grain: { x: 36, z: -15, heading: 0.2 },
  pots: { x: 27.5, z: 9.6, heading: 2.7 },
  baskets: { x: 27, z: -10.4, heading: 0.5 },
  carpets: { x: -0.6, z: 10.8, heading: Math.PI + 0.12 },
};
const MAKE = { bread, hay, melons, grain, pots, baskets, carpets };
const POST = { layer: 'log', tint: 0xdccab0 };

export function buildStalls(site) {
  for (const [name, { x, z, heading }] of Object.entries(STALLS)) MAKE[name](site.kit('square-goods', x, z, heading, name));
}

/** Reed mats over four posts, lower toward the buyers. */
export function shelter(k, { w = 4.4, d = 3.0, front = 2.35, back = 2.75 } = {}) {
  const r = k.rnd;
  for (const [z, h] of [
    [d / 2, front],
    [-d / 2, back],
  ]) {
    for (const s of [-1, 1]) {
      k.solid(pole(0.055, 0.045, h, 7), { ...POST, shift: shift(k) }, (s * w) / 2, 0, z);
      k.collideCircle((s * w) / 2, z, 0.12);
    }
    k.solid(rod([-w / 2 - 0.3, h, z], [w / 2 + 0.3, h, z], 0.045, 6), POST);
  }
  for (const s of [-0.5, 0, 0.5]) k.solid(rod([s * w, back + 0.05, -d / 2 - 0.3], [s * w, front + 0.05, d / 2 + 0.35], 0.03, 6), POST);
  for (let i = 0; i < 3; i++)
    k.cloth(
      sheet(
        (u, v) => [
          ((i - 1) * w) / 3 + (u - 0.5) * (w / 3 + 0.14),
          front + 0.07 + (1 - v) * (back - front + 0.03) - Math.sin(v * Math.PI) * 0.05 + Math.sin(u * 9 + i) * 0.008,
          -d / 2 - 0.35 + v * (d + 0.75),
        ],
        8,
        10,
        w / 3,
        d,
      ),
      { layer: 'mat', tint: r.pick([0xffffff, 0xf0e2c4, 0xe4d2ac]), shift: shift(k), sway: 0.05 },
    );
}
const spread = (k, w, d) => k.solid(box(w, 0.014, d, { bevel: 0.004 }), { layer: 'mat', shift: shift(k) }, 0, 0.005, 0);

function melons(k) {
  const r = k.rnd,
    size = 0.14;
  shelter(k);
  spread(k, 4.1, 2.7);
  for (const cx of [-1.15, 0.95])
    for (let l = 0; l < 4; l++)
      for (let j = 0; j < 5 - l; j++)
        for (let i = 0; i < 6 - l; i++)
          P.melon(
            k,
            cx + (i - (5 - l) / 2) * size * 2.1 + r.around(0, 0.02),
            0.01 + l * size * 1.55,
            0.35 + (j - (4 - l) / 2) * size * 2.3,
            {
              r: size * r.range(0.86, 1.1),
              long: r.pick([1.1, 1.35, 1.6]),
            },
          );
  k.collideBox(0, 0.2, 4.0, 2.2);
}

function grain(k) {
  const r = k.rnd;
  shelter(k);
  spread(k, 4.1, 2.7);
  [
    [-1.3, 0.3],
    [0.1, 0.45],
    [1.35, 0.3],
  ].forEach(([x, z], i) => grainHeap(k, x, 0.02, z, 0.6, GRAIN[i]));
  for (let i = 0; i < 5; i++) P.sack(k, (i - 2) * 0.72, 0, -0.75, { r: 0.3, h: 0.58, what: r.pick(GRAIN) });
  k.collideBox(0, 0.2, 4.0, 2.2);
}

function pots(k) {
  const r = k.rnd;
  shelter(k, { w: 3.8, d: 2.6 });
  spread(k, 3.4, 2.1);
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 3; j++)
      if (r.chance(0.9))
        P.jar(k, (i - 2.5) * 0.5 + r.around(0, 0.05), 0.01, (j - 1) * 0.55 + r.around(0, 0.05), {
          h: r.range(0.28, 0.62),
          kind: r.int(0, 2),
        });
  // one did not survive the morning
  for (let i = 0; i < 9; i++)
    k.detail(
      lathe(
        [
          [0.12, 0],
          [0.13, 0.05],
          [0.122, 0.05],
          [0.112, 0],
        ],
        14,
        { around: r.range(0.08, 0.22) },
      ),
      { layer: 'clay', tint: 0xb67a50 },
      1.95 + r.around(0, 0.25),
      0.01,
      0.9 + r.around(0, 0.25),
      [r.around(0, 0.6), r.next() * 6, r.around(0, 0.6)],
    );
  k.collideBox(0, 0, 3.0, 1.7);
}

function baskets(k) {
  const r = k.rnd;
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 4 - (i % 3); j++) P.basket(k, (i - 2) * 0.62, j * 0.1, r.around(0, 0.1), { r: 0.26, h: 0.28 });
  for (let i = 0; i < 4; i++) P.lidBasket(k, (i - 1.5) * 0.7, 0, 0.75, { r: 0.24, h: 0.5 });
  k.collideBox(0, 0.3, 3.0, 1.4);
}

/** Carpets over a rail, one unrolled on the ground, rolls behind. */
function carpets(k) {
  const w = 4.8,
    h = 2.3;
  for (const s of [-1, 0, 1]) {
    k.solid(pole(0.06, 0.05, h + 0.1, 7), { ...POST, shift: shift(k) }, (s * w) / 2, 0, 0);
    k.solid(rod([(s * w) / 2, 0, -0.75], [(s * w) / 2, h - 0.4, 0], 0.035, 6), POST);
  }
  k.solid(rod([-w / 2 - 0.2, h, 0], [w / 2 + 0.2, h, 0], 0.045, 7), POST);
  ['carpetA', 'carpetB', 'carpetA'].forEach((which, i) =>
    P.carpet(k, (i - 1) * 1.52, h + 0.04, 0.07, { w: 1.34, h: 2.05, which, tint: [0xffffff, 0xf0dcc8, 0xd8c8c0][i] }),
  );
  k.solid(box(1.3, 0.016, 2.0, { bevel: 0.004 }), { layer: 'carpetB', shift: [0, 0] }, 1.1, 0.006, 1.6, 0.14);
  for (let i = 0; i < 3; i++) P.carpetRoll(k, -1.6 + i * 0.06, i === 2 ? 0.24 : 0, 0.75 + (i % 2) * 0.28, { len: 1.35 });
  k.collideBox(0, -0.2, w + 0.2, 0.9);
  k.collideBox(-1.6, 0.88, 1.4, 0.6);
}

/** Flat loaves stood up in rows on a low table. */
function bread(k) {
  const r = k.rnd,
    w = 2.6;
  for (const a of [-1, 1])
    for (const b of [-1, 1]) k.solid(pole(0.045, 0.04, 0.5, 6), { layer: 'log', tint: 0xd8c4a4 }, a * (w / 2 - 0.1), 0, b * 0.36);
  plank(k, w, 0.05, 0.92, 0, 0.5, 0, { tint: 0xd8bc98 });
  k.solid(box(w - 0.1, 0.012, 0.88, { bevel: 0.004 }), { layer: 'cloth', tint: 0xeee4d0 }, 0, 0.552, 0);
  for (let i = 0; i < 9; i++)
    for (let l = 0, n = r.int(3, 6); l < n; l++)
      P.bread(k, (i - 4) * 0.28 + r.around(0, 0.015), 0.566 + l * 0.04, 0.2 + r.around(0, 0.02), {
        r: 0.132,
        turn: r.next() * 6,
      });
  for (let i = 0; i < 7; i++) P.bread(k, (i - 3) * 0.36, 0.72, -0.2, { r: 0.155, tilt: 1.15 });
  k.solid(rod([-w / 2 + 0.05, 0.66, -0.27], [w / 2 - 0.05, 0.66, -0.27], 0.02, 6), { layer: 'log' });
  P.basket(k, w / 2 + 0.4, 0, 0.1, { r: 0.28, h: 0.36 });
  for (let i = 0; i < 5; i++)
    P.bread(k, w / 2 + 0.4 + r.around(0, 0.06), 0.3 + i * 0.045, 0.1 + r.around(0, 0.06), { r: 0.15, tilt: r.around(0, 0.2) });
  k.collideBox(0, 0, w, 0.95);
}

/** Green fodder in sheaves, sold by the armful. */
function hay(k) {
  const r = k.rnd;
  shelter(k, { w: 3.6, d: 2.4 });
  for (let l = 0; l < 3; l++)
    for (let i = 0; i < 6 - l; i++) sheaf(k.within((i - (5 - l) / 2) * 0.36, 0.18 + l * 0.27, -0.45, [Math.PI / 2, 0, r.around(0, 0.12)]));
  for (let i = 0; i < 3; i++)
    sheaf(k.within(-1.35 + r.around(0, 0.1), 0, -0.5 + i * 0.42, [r.around(0, 0.1), r.next() * 6, r.around(0, 0.1)]));
  k.collideBox(-0.1, 0, 2.7, 1.2);
}
function sheaf(k) {
  const r = k.rnd,
    tint = r.pick([0x9cab58, 0x8a9c4c, 0xb0b268, 0xa8a058]);
  k.solid(
    lathe(
      [
        [0, 0],
        [0.17, 0.0],
        [0.15, 0.2],
        [0.095, 0.42],
        [0.15, 0.64],
        [0.2, 0.86],
        [0.1, 0.92],
        [0, 0.9],
      ],
      12,
      { wobble: 0.2, seed: r.range(0, 40) },
    ),
    { layer: 'mat', tint, shift: shift(k) },
  );
  k.solid(
    lathe(
      [
        [0.1, 0.39],
        [0.112, 0.42],
        [0.1, 0.45],
      ],
      10,
    ),
    { layer: 'mat', tint: 0xe8d8a0 },
  );
  for (let i = 0; i < 12; i++) {
    const a = r.next() * 6.28,
      out = r.range(0.2, 0.3);
    k.detail(rod([Math.cos(a) * 0.12, 0.7, Math.sin(a) * 0.12], [Math.cos(a) * out, r.range(0.85, 1.05), Math.sin(a) * out], 0.006, 3), {
      layer: 'mat',
      tint,
    });
  }
}
