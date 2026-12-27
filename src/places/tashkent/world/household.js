import { box, lathe, mudBox, rod, sheet } from '../../../world/bazaar/kit/shapes.js';
import { plank, shift } from '../../../world/bazaar/kit/joinery.js';
import { ladder, oven, platform } from './yardthings.js';

const DARK = { layer: 'clay', tint: 0x17120e, rough: 1.6 };
const WASHING = [0x5a7a92, 0xb8a890, 0xa8604c, 0xe8dcc4, 0x6a7a5a];

/** A door and small windows on the side of a house that looks into its yard. */
function front(k, w, z, high, wood) {
  const r = k.rnd,
    door = r.around(0, w * 0.18);
  k.solid(box(1.05, 1.9, 0.05, { bevel: 0.01 }), { layer: 'log', tint: r.pick([0xa89478, 0x8a765e, 0xc0ac90]) }, door, 0, z + 0.04);
  plank(k, 1.5, 0.16, 0.22, door, 1.92, z + 0.06, { layer: 'log', tint: wood });
  for (const s of [-1, 1]) {
    const x = door + s * r.range(2, 2.8);
    if (Math.abs(x) > w / 2 - 0.6) continue;
    k.solid(box(0.55, 0.62, 0.04, { bevel: 0 }), DARK, x, high - 1.6, z + 0.03);
    plank(k, 0.85, 0.1, 0.14, x, high - 0.98, z + 0.05, { layer: 'log', tint: wood });
  }
}

/** Washing between two poles. */
function washing(k, x, z, long) {
  const pole = { layer: 'log', tint: 0xcfc4b4 };
  for (const s of [-1, 1]) k.solid(rod([x + (s * long) / 2, 0, z], [x + (s * long) / 2, 1.95, z], 0.035, 5), pole);
  k.solid(rod([x - long / 2, 1.9, z], [x + long / 2, 1.9, z], 0.012, 3), pole);
  for (let q = -long / 2 + 0.5; q < long / 2 - 0.3; q += k.rnd.range(0.85, 1.15)) {
    const drop = k.rnd.range(0.7, 1.2),
      wide = k.rnd.range(0.55, 0.8);
    k.solid(
      sheet((u, v) => [x + q + (u - 0.5) * wide, 1.9 - v * drop, z + 0.03 * Math.sin(u * 9 + q) * v], 5, 3, wide, drop),
      { layer: 'cloth', tint: k.rnd.pick(WASHING), shift: shift(k) },
    );
  }
}

/** Rows of onions, carrots or greens between low earth banks. */
function beds(k, x, z) {
  for (let i = 0; i < 4; i++) {
    const at = x + (i - 1.5) * 0.62;
    k.solid(mudBox(0.34, 0.14, 2.6, 0.5, false), { layer: 'ground', tint: 0x8a7258, warp: 0.05 }, at, -0.03, z);
    for (let q = -1.1; q <= 1.1; q += 0.32)
      k.solid(leaf(k.rnd), { layer: 'lumpy', tint: k.rnd.pick([0x6f8f45, 0x5c7a3a, 0x88a058]) }, at, 0.08, z + q);
  }
}
const leaf = (r) => {
  const s = r.range(0.1, 0.18);
  return lathe(
    [
      [s * 0.5, 0],
      [s, s * 0.8],
      [0, s * 1.5],
    ],
    6,
    { wobble: 0.3, seed: r.range(0, 40) },
  );
};

/** A stack of brushwood and straw under the wall. */
function fodder(k, x, z) {
  const s = k.rnd.range(0.7, 1.1);
  k.solid(
    lathe(
      [
        [s, 0],
        [s * 1.05, 0.5],
        [s * 0.7, 1.1],
        [0, 1.5],
      ],
      14,
      { wobble: 0.14, seed: k.rnd.range(0, 50) },
    ),
    { layer: 'mat', tint: k.rnd.pick([0xe8d49c, 0xb8a878, 0xc8b070]), shift: shift(k) },
    x,
    0,
    z,
  );
}

/** Where the smoke of the hearth comes out of a flat roof. */
export function smokeHole(k, x, y, z) {
  k.solid(mudBox(0.62, 0.55, 0.62, 0.4), { layer: 'mud', tint: 0xe8d8c4, warp: 0.06, shift: shift(k) }, x, y, z);
  k.solid(box(0.3, 0.02, 0.3, { bevel: 0 }), DARK, x, y + 0.56, z);
}

/**
 * What a family has in its yard, for the houses that are only seen from roofs and from the air.
 * The house front is at `z`, the yard runs from there to `end`, and `x0` to `x1` is free of buildings.
 */
export function household(k, { w, high, wood, z, end, x0, x1 }) {
  const r = k.rnd,
    long = end - z,
    middle = (x0 + x1) / 2;
  front(k, w, z, high, wood);
  if (r.chance(0.4)) ladder(k, r.pick([x0 + 0.5, x1 - 0.5]), z + 0.1, high + 0.5);
  const corners = [
    [x0 + 1.3, z + long * 0.35],
    [x1 - 1.3, z + long * 0.35],
    [x0 + 1.4, end - 1.6],
    [x1 - 1.4, end - 1.6],
  ];
  const things = [
    (x, y) => oven(k, x, y, x < middle ? 0.8 : -0.8),
    (x, y) => platform(k, x, y, r.pick([0, Math.PI / 2])),
    beds.bind(null, k),
    fodder.bind(null, k),
  ];
  for (const at of corners) if (things.length && r.chance(0.62)) things.splice(r.int(0, things.length - 1), 1)[0](...at);
  if (r.chance(0.35)) washing(k, middle, z + long * 0.6, Math.min(4, x1 - x0 - 1));
}
