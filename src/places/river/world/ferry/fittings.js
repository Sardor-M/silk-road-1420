import { LAYOUT } from '../../layout.js';
import { lathe, pole, rod, sheet, tube } from '../../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../../world/bazaar/kit/joinery.js';
import { basket, jar, sack } from '../../../../world/bazaar/goods/pieces.js';
import { ROPE as TWINE, coil } from '../making/workshop.js';

const { ferry: F } = LAYOUT,
  HALF = F.length / 2,
  WIDE = F.width / 2,
  DECK = F.deck,
  TAU = Math.PI * 2;
/** Where the hauling rope runs, across the deck and above it. */
export const ROPE = { z: 2.18, y: 1.13 };
/** The rail that people lean on: across the deck, and its height above the planks. */
export const RAIL = { z: -WIDE + 0.12, high: 0.98 };
/** The rail between the animals and the ferrymen: across the deck, and how far it reaches along it. */
export const INNER = { z: 1.5, reach: HALF - 0.9 };

/** A hand rail of poles lashed to posts. */
function rail(k, z, reach) {
  const { rnd } = k,
    posts = Array.from({ length: 6 }, (_, i) => -reach + (i * reach) / 2.5);
  for (const x of posts) {
    const lean = [rnd.around(0, 0.02), 0, rnd.around(0, 0.02)];
    k.solid(pole(0.042, 0.036, RAIL.high + 0.1, 10, 0.08, x), { layer: 'log', shift: shift(k) }, x, DECK - 0.03, z, lean);
  }
  for (const high of [RAIL.high, RAIL.high * 0.52]) {
    const line = [0, 0.25, 0.5, 0.75, 1].map((t) => [
      (reach + 0.25) * (2 * t - 1),
      DECK + high + rnd.around(0, 0.012),
      z + 0.045 + rnd.around(0, 0.006),
    ]);
    k.solid(
      tube(line, (t) => 0.034 - 0.008 * t, 12),
      { layer: 'log', tint: 0xf4dcb8, shift: shift(k) },
    );
    // five turns of twine around post and pole, the end tucked in
    for (const x of posts) {
      const wrap = Array.from({ length: 61 }, (_, i) => {
        const a = (i / 12) * TAU;
        return [x + Math.cos(a) * 0.052 + 0.02 * Math.sin(a), DECK + high + (i / 60 - 0.5) * 0.06, z + 0.022 + Math.sin(a) * 0.062];
      });
      k.solid(tube(wrap, 0.0065, 6), TWINE);
    }
  }
}

/** Forked posts that carry the hauling rope. */
function forks(k) {
  const style = { layer: 'log', tint: 0xe8d0ac };
  for (const x of [-HALF + 0.35, HALF - 0.35]) {
    k.solid(pole(0.065, 0.055, ROPE.y - 0.06, 12, 0.05), style, x, DECK - 0.3, ROPE.z);
    for (const s of [-1, 1]) k.solid(rod([x, ROPE.y - 0.42, ROPE.z], [x, ROPE.y + 0.12, ROPE.z + s * 0.1], 0.032, 9), style);
  }
}

/** The sail for the days when the wind is right: patched, rolled round its yard and tied along the outer side. */
function sail(k) {
  const z = -WIDE + 0.3,
    y = DECK + 0.14,
    long = 4.6,
    x0 = -2.3;
  k.solid(
    tube(
      [
        [x0 - 0.5, y + 0.02, z],
        [0, y, z],
        [x0 + long + 0.5, y + 0.03, z],
      ],
      0.036,
      10,
    ),
    { layer: 'log', tint: 0xecd4ae },
  );
  const roll = (from, to, grow, tint, layer = 'sack') => {
    const cloth = sheet(
      (u, v) => {
        const a = v * TAU,
          x = from + (to - from) * u,
          r = 0.098 + grow + 0.014 * Math.sin(x * 7 + a * 2) + 0.008 * Math.sin(x * 19);
        return [x, y + Math.sin(a) * r * 0.82, z + Math.cos(a) * r];
      },
      Math.ceil((to - from) * 10),
      18,
      to - from,
      0.62,
    );
    k.cloth(cloth, { layer, tint, shift: shift(k) });
  };
  roll(x0, x0 + long, 0, 0xe8dcc4);
  const patches = [
    [-1.9, 0.42, 0xb89878],
    [-0.7, 0.3, 0xa8b0ac],
    [0.35, 0.55, 0xd0a880],
    [1.6, 0.34, 0x9c8068],
  ];
  for (const [at, wide, tint] of patches) roll(at, at + wide, 0.004, tint);
  for (let x = x0 + 0.3; x < x0 + long; x += 0.72) {
    const tie = Array.from({ length: 41 }, (_, i) => {
      const a = (i / 16) * TAU;
      return [x + (i / 40 - 0.5) * 0.05, y + Math.sin(a) * 0.098, z + Math.cos(a) * 0.117];
    });
    k.solid(tube(tie, 0.007, 6), TWINE);
  }
}

/** Rails, rope posts, poles and what the ferrymen keep on their side of the boat. */
export function furnish(k) {
  rail(k, RAIL.z, HALF - 0.35);
  rail(k, INNER.z, INNER.reach);
  forks(k);
  sail(k);
  // two poles for the shallows, along the inner rail
  for (const [y, z] of [
    [0.05, 1.62],
    [0.12, 1.6],
  ]) {
    const line = [
      [-3.9, DECK + y, z],
      [0, DECK + y - 0.01, z],
      [3.8, DECK + y + 0.01, z],
    ];
    k.solid(
      tube(line, (t) => 0.03 - 0.008 * t, 10),
      { layer: 'log', tint: 0xf4deba },
    );
  }
  coil(k, 4.35, DECK, 1.95);
  coil(k, -4.45, DECK, 1.92, { r: 0.2, turns: 5 });
  jar(k, 3.55, DECK, 2.32, { h: 0.42 });
  sack(k, -3.55, DECK, 2.3, { r: 0.18, h: 0.34, what: 'coriander' });
  basket(k, -3.05, DECK, 2.3, { r: 0.17, h: 0.16 });
  // the scoop that keeps her dry
  const scoop = lathe(
    [
      [0.05, 0],
      [0.09, 0.03],
      [0.105, 0.1],
      [0.096, 0.1],
      [0.08, 0.036],
      [0, 0.016],
    ],
    18,
  );
  k.solid(scoop, { layer: 'planks', tint: 0xdcccb0 }, 3.05, DECK, 2.3, [0.2, 0.4, 0]);
}
