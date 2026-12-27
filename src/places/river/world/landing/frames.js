import { lathe, pole, rod, sheet, tube } from '../../../../world/bazaar/kit/shapes.js';
import { plank, shift } from '../../../../world/bazaar/kit/joinery.js';
import { basket, jar } from '../../../../world/bazaar/goods/pieces.js';

const TAU = Math.PI * 2,
  WASH = [0xe8e2d4, 0x7e94a8, 0xd8b48c, 0xb8685a];
const SCALES = [0xd8c09a, 0xc8aa80, 0xe4d0ae, 0xb89670];
/** Half the outline of a fish, tail up. */
const FISH = [
  [0, -1],
  [0.19, -0.94],
  [0.046, -0.8],
  [0.17, -0.55],
  [0.21, -0.35],
  [0.15, -0.12],
  [0.004, 0],
];
/** Fresh from the water, not yet dried. */
const FRESH = { tint: 0xb4b2a4, rough: 0.3, thick: 0.5 };

/** One fish, tail down, split and flattened. */
function fish(k, x, y, z, { long = 0.3, turn = 0, tint = k.rnd.pick(SCALES), rough = 0.62, thick = 0.32 } = {}) {
  const body = lathe(
    FISH.map(([r, h]) => [r * long, h * long]),
    12,
  );
  k.solid(body, { layer: 'clay', tint, rough, shift: shift(k) }, x, y, z, turn, [thick, 1, 1]);
}

/** Split fish drying in rows on a frame. */
export function fishRack(k, { w = 2.6, high = 1.55 } = {}) {
  const { rnd } = k;
  for (const s of [-1, 1]) {
    for (const q of [-1, 1]) {
      k.solid(rod([(s * w) / 2, -0.1, q * 0.5], [(s * w) / 2, high + 0.14, -q * 0.07], 0.032, 8), { layer: 'log', shift: shift(k) });
    }
  }
  for (const [y, z] of [
    [high, 0],
    [high * 0.62, 0.21],
    [high * 0.62, -0.21],
  ]) {
    k.solid(rod([-w / 2 - 0.15, y, z], [w / 2 + 0.15, y + 0.01, z], 0.02, 7), { layer: 'log', tint: 0xf0dcb8 });
    for (let x = -w / 2 + 0.15; x < w / 2 - 0.1; x += rnd.range(0.1, 0.15)) {
      fish(k, x, y - 0.01, z, { long: rnd.range(0.24, 0.36), turn: rnd.around(Math.PI / 2, 0.5) });
    }
  }
  k.collideBox(0, 0, w, 0.9);
}

/** Where the morning's catch is cleaned: a board on two logs, a knife, fish, a basket and a jar of water. */
export function cleaningBoard(k) {
  for (const x of [-0.42, 0.42]) k.solid(rod([x, 0.1, -0.24], [x, 0.1, 0.24], 0.1, 12), { layer: 'log', shift: shift(k) });
  plank(k, 1.2, 0.04, 0.4, 0, 0.2, 0, { tint: 0xd0c0a8 });
  for (let i = 0; i < 4; i++) {
    fish(k, -0.44 + i * 0.15, 0.27, 0.13, { long: 0.3, turn: [Math.PI / 2 + 0.05, 0, k.rnd.around(0, 0.2)], ...FRESH });
  }
  k.solid(rod([0.3, 0.25, -0.05], [0.4, 0.25, -0.1], 0.011, 7), { layer: 'log', tint: 0xb08a60 });
  const blade = sheet((u, v) => [0.4 + u * 0.16, 0.252, -0.1 - u * 0.075 + (v - 0.5) * 0.028 * (1 - u ** 4)], 6, 1, 0.16, 0.03);
  k.solid(blade, { layer: 'hammered', tint: 0xb0aaa0, metal: 1 });
  basket(k, 0.95, 0, 0.1, { r: 0.24, h: 0.2 });
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3;
    fish(k, 0.95 + Math.cos(a) * 0.08, 0.2, 0.1 + Math.sin(a) * 0.08, { long: 0.26, turn: [1.2, a, 0], ...FRESH });
  }
  jar(k, -0.92, 0, 0.05, { h: 0.42 });
  k.collideBox(0, 0, 1.3, 0.5);
}

/** Washing on a line between two poles. */
export function washing(k, w = 3.2) {
  const { rnd } = k,
    high = 1.75,
    line = (x) => high - 0.16 * (1 - ((2 * x) / w) ** 2);
  for (const s of [-1, 1]) {
    k.solid(pole(0.04, 0.032, high + 0.25, 8, 0.06, s), { layer: 'log', shift: shift(k) }, (s * w) / 2, -0.2, 0, [0, 0, -s * 0.05]);
    k.collideCircle((s * w) / 2, 0, 0.1);
  }
  const cord = Array.from({ length: 13 }, (_, i) => (i / 12 - 0.5) * w).map((x) => [x, line(x), 0]);
  k.solid(tube(cord, 0.008, 6), { layer: 'wicker', tint: 0xd8c498 });
  let x = -w / 2 + 0.25;
  for (const tint of WASH) {
    const wide = rnd.range(0.45, 0.68),
      long = rnd.range(0.6, 1),
      from = x,
      bend = rnd.next() * 6;
    const cloth = sheet(
      (u, v) => {
        const at = from + u * wide,
          over = Math.max(0, v - 0.12) / 0.88;
        return [at, line(at) + 0.012 - over * long, (v < 0.12 ? -0.03 : 0.02) + 0.05 * Math.sin(u * 8 + bend) * over];
      },
      18,
      12,
      wide,
      long,
    );
    k.cloth(cloth, { layer: 'cloth', tint, shift: shift(k), sway: (_x, y) => 0.6 * Math.max(0, high - y) });
    x += wide + rnd.range(0.08, 0.2);
  }
}

/** Stout post with the ferry's rope wound round it, braced from behind. brace: which way it leans, in x. */
export function ropePost(k, high, brace) {
  k.solid(pole(0.13, 0.11, high + 0.55, 14, 0.05), { layer: 'log', tint: 0xe4ccaa }, 0, -0.3, 0);
  k.solid(rod([brace * 1.15, -0.2, 0], [0.04 * brace, high * 0.82, 0], 0.06, 10), { layer: 'log', tint: 0xd8c09c });
  const turns = Array.from({ length: 91 }, (_, i) => {
    const a = (i / 18) * TAU;
    return [Math.cos(a) * 0.137, high - 0.1 + (i / 90) * 0.2, Math.sin(a) * 0.137];
  });
  k.solid(tube(turns, 0.021, 8), { layer: 'wicker', tint: 0xe4cfa4 });
  k.collideCircle(0, 0, 0.2);
  k.collideCircle(brace * 0.7, 0, 0.12);
}
