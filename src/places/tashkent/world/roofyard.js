import { ball, box, lathe, pole, rod, sheet } from '../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../world/bazaar/kit/joinery.js';
import * as P from '../../../world/bazaar/goods/pieces.js';

/** Middle of the mat with the best apricots, in the axes of the roof. */
export const APRICOTS = { x: -1.75, z: -1.35 };

const HALF = [
  [0, 0.002],
  [0.016, 0],
  [0.0225, 0.007],
  [0.021, 0.013],
  [0.014, 0.011],
  [0.006, 0.006],
  [0, 0.005],
];

/** Late fruit drying on a flat roof. y = 0 is the roof, z = 0 its front edge. */
export function dryingRoof(k, w, deep) {
  const r = k.rnd,
    apricot = lathe(HALF, 9),
    raisin = ball(0.0085, 0.011, 5, 4);
  const mat = (x, z, mw, md, turn) => {
    const m = k.within(x, 0.07, z, turn);
    m.solid(box(mw, 0.014, md, { bevel: 0.004 }), { layer: 'mat', tint: r.pick([0xffffff, 0xf0e2c4]), shift: shift(k) });
    return m.within(0, 0.014, 0);
  };
  const lay = (m, mw, md, step, put) => {
    for (let z = -md / 2 + step; z < md / 2 - step / 2; z += step)
      for (let x = -mw / 2 + step; x < mw / 2 - step / 2; x += step)
        if (r.chance(0.94)) put(m, x + r.around(0, step * 0.22), z + r.around(0, step * 0.22));
  };
  const half = (m, x, z) =>
    m.detail(
      apricot,
      { layer: 'clay', tint: r.pick([0xe08428, 0xd87420, 0xe8963a, 0xc8641c, 0xb85818]), rough: 0.62 },
      x,
      0,
      z,
      [r.around(0, 0.25), r.next() * 6, r.around(0, 0.25)],
      r.range(0.85, 1.15),
    );
  lay(mat(APRICOTS.x, APRICOTS.z, 1.7, 1.15, 0.05), 1.7, 1.15, 0.062, half);
  lay(mat(-1.8, -2.85, 1.6, 1.1, -0.04), 1.6, 1.1, 0.066, half);
  const grapes = mat(1.55, -3.0, 1.9, 1.1, 0.03);
  lay(grapes, 1.9, 1.1, 0.027, (m, x, z) =>
    m.detail(
      raisin,
      { layer: 'clay', tint: r.pick([0x54241c, 0x6a3a28, 0x7a6030, 0x44201c]), rough: 0.7 },
      x,
      0,
      z,
      [1.5, r.next() * 6, 0],
      r.range(0.8, 1.2),
    ),
  );

  // strips of melon, plaited over a rail
  const wood = { layer: 'log', tint: 0xd8c4a4 },
    rail = k.within(1.6, 0.06, -1.55, 0.12);
  for (const s of [-1, 1]) for (const q of [-1, 1]) rail.solid(rod([s * 0.85, 0, q * 0.26], [s * 0.85, 0.98, 0], 0.02, 6), wood);
  rail.solid(rod([-1, 0.96, 0], [1, 0.96, 0], 0.02, 7), wood);
  for (let i = 0; i < 17; i++) {
    const a = r.next() * 6,
      long = r.range(0.34, 0.5),
      x = (i - 8) * 0.095;
    rail.cloth(
      sheet(
        (u, v) => {
          const t = a + v * 13;
          return [x + Math.cos(t) * (u - 0.5) * 0.034, 0.985 - v * long, 0.022 + Math.sin(t) * (u - 0.5) * 0.034];
        },
        2,
        16,
        0.034,
        long,
      ),
      { layer: 'clay', tint: r.pick([0xe8c070, 0xd8a850, 0xf0d090]), rough: 0.7, sway: 0.1 },
    );
  }

  // the end of the morning's work: a basket half full, a knife, stones of the fruit, a rake against the wall
  P.basket(k, -0.42, 0.06, -2.2, { r: 0.22, h: 0.2, what: 'apricot' });
  k.detail(box(0.11, 0.004, 0.018, { bevel: 0.001 }), { layer: 'hammered', tint: 0x9a948c, metal: 1 }, -0.75, 0.075, -1.95, 0.7);
  k.detail(rod([0, 0, 0], [0.1, 0, 0], 0.009, 6), { layer: 'planks', tint: 0x8a5a3a }, -0.71, 0.082, -1.99, 0.7 + Math.PI);
  for (let i = 0; i < 34; i++)
    k.detail(
      ball(0.009, 0.007, 6, 4),
      { layer: 'clay', tint: 0x8a5a34 },
      -0.55 + r.around(0, 0.2),
      0.062,
      -1.75 + r.around(0, 0.16),
      r.next() * 6,
      [1, 1, 1.4],
    );
  k.solid(pole(0.016, 0.014, 1.7, 6), wood, -w / 2 + 0.75, 0.05, -deep + 0.62, [-0.22, 0, 0.1]);
  P.jar(k, w / 2 - 0.6, 0.05, -deep + 0.55, { h: 0.4, kind: 0 });
}
