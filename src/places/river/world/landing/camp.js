import { lathe, rod, sheet } from '../../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../../world/bazaar/kit/joinery.js';
import { bowl, bread, folded, jar, melon, saddle } from '../../../../world/bazaar/goods/pieces.js';

const MATS = [0xf0e0b8, 0xdcc89c, 0xf8ecca];

/** A reed mat spread on the sand to sit on, its edges worn and curling. */
export function mat(k, w = 1.5, d = 1.1) {
  const lift = (u, v) => ((0.03 * Math.max(0, Math.abs(u - 0.5) * 2 - 0.86)) / 0.14) * (0.5 + 0.5 * Math.sin(v * 9));
  const reed = sheet((u, v) => [(u - 0.5) * w, 0.028 + 0.01 * Math.sin(u * 9 + v * 4) + lift(u, v), (0.5 - v) * d], 24, 10, w, d);
  k.cloth(reed, { layer: 'mat', tint: k.rnd.pick(MATS), shift: shift(k) });
}

/** Breakfast on a mat: torn bread, a bowl, melon rinds and a jar, and what the travellers took off their animals. */
export function breakfast(k) {
  mat(k, 1.7, 1.2);
  bread(k, 0.1, 0.045, 0.22, { r: 0.14 });
  bread(k, 0.34, 0.045, 0.1, { r: 0.13, turn: 2 });
  bowl(k, -0.18, 0.045, 0.14, { r: 0.1, h: 0.055 });
  bowl(k, 0.55, 0.045, 0.3, { r: 0.085, h: 0.05 });
  melon(k, -0.5, 0.04, 0.3, { r: 0.1 });
  for (let i = 0; i < 4; i++) {
    const rind = sheet(
      (u, v) => {
        const a = (u - 0.5) * 2.4,
          r = 0.09 - Math.abs(v - 0.5) * 0.02;
        return [Math.sin(a) * r, 0.09 - Math.cos(a) * r, (v - 0.5) * 0.045 * Math.cos(a * 0.62)];
      },
      10,
      3,
      0.2,
      0.05,
    );
    const x = -0.35 + i * 0.09,
      z = 0.42 + (i % 2) * 0.06;
    k.solid(rind, { layer: 'clay', tint: i % 2 ? 0xc8b060 : 0xe8dca0, rough: 0.6 }, x, 0.045, z, i * 1.7);
  }
  jar(k, 0.78, 0.02, -0.3, { h: 0.34, kind: 1 });
  folded(k, -0.95, 0.01, -0.35, { w: 0.5, d: 0.4, h: 0.12, turn: 0.3 });
  saddle(k, -1.35, 0, 0.35, { turn: 0.9 });
}

/** Where a fire burned last night: a ring of stones, ash and burnt ends. */
export function coldHearth(k) {
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785 + k.rnd.around(0, 0.15),
      r = k.rnd.range(0.075, 0.12);
    const stone = lathe(
      [
        [0, 0],
        [r, r * 0.25],
        [r * 0.95, r * 0.7],
        [r * 0.5, r * 1.1],
        [0, r * 1.15],
      ],
      11,
      { wobble: 0.22, seed: i * 3 },
    );
    k.solid(stone, { layer: 'ground', tint: k.rnd.pick([0xb8aea0, 0xa09688, 0xd0c4b2]) }, Math.cos(a) * 0.38, -0.02, Math.sin(a) * 0.38, a);
  }
  k.solid(
    lathe(
      [
        [0.3, 0.004],
        [0.2, 0.03],
        [0, 0.045],
      ],
      18,
      { wobble: 0.1 },
    ),
    { layer: 'powder', tint: 0x8c867e, rough: 1 },
  );
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05,
      end = (r) => [Math.cos(a) * r, 0.045, Math.sin(a) * r];
    k.solid(rod(end(0.1), end(k.rnd.range(0.26, 0.4)), 0.016, 7), { layer: 'log', tint: 0x3a3028 });
  }
}
