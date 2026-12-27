import { ball, lathe, tube } from '../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../world/bazaar/kit/joinery.js';
import * as P from '../../../world/bazaar/goods/pieces.js';
import { GRAIN, grainHeap } from './yardthings.js';

const spread = (w, n, fn) => {
  for (let i = 0; i < n; i++) fn(n > 1 ? (i / (n - 1) - 0.5) * w : 0, i);
};
/** Trades the Samarkand street does not have. */
export const OWN = {
  grain(k, S) {
    spread(S.w - 0.6, 5, (x, i) => P.sack(k, x, S.low.y, (S.low.z0 + S.low.z1) / 2, { r: 0.29, h: 0.46, what: GRAIN[i % GRAIN.length] }));
    spread(S.w - 1.2, 3, (x, i) => grainHeap(k, x, S.deck.y, 0, 0.5, GRAIN[(i * 2 + 1) % GRAIN.length]));
    spread(S.w - 0.7, 4, (x) => P.bale(k, x, S.back.y0, S.back.z + 0.45, { r: 0.33, h: 0.95 }));
    spread(S.w - 1.4, 3, (x) => P.bale(k, x, S.back.y0 + 0.6, S.back.z + 0.42, { r: 0.3, h: 0.85, turn: [1.35, k.rnd.next(), 0] }));
    P.garland(k, -S.w * 0.4, S.bar.y, S.bar.z, { h: 0.7 });
    P.garland(k, S.w * 0.42, S.bar.y, S.bar.z, { h: 0.6, what: 'onion' });
  },
  /** Melons as they are still sold here: heaped on the ground on reed mats, long ones and round ones. */
  melons(k, S) {
    const r = k.rnd,
      R = 0.135;
    const pile = (cx, cz, y, across, deep, high) => {
      for (let l = 0; l < high; l++)
        for (let j = 0; j < deep - l; j++)
          for (let i = 0; i < across - l; i++)
            P.melon(
              k,
              cx + (i - (across - l - 1) / 2) * R * 2.15 + r.around(0, 0.02),
              y + l * R * 1.5,
              cz + (j - (deep - l - 1) / 2) * R * 2.35,
              { r: R * r.range(0.85, 1.1), long: r.pick([1.1, 1.35, 1.6]) },
            );
    };
    pile(-S.w * 0.24, 0.0, S.deck.y, 6, 3, 3);
    pile(S.w * 0.25, 0.0, S.deck.y, 6, 3, 3);
    pile(-S.w * 0.27, 0.85, S.low.y, 6, 2, 2);
    pile(S.w * 0.24, 0.85, S.low.y, 6, 2, 2);
    for (const [x, turn] of [
      [-0.08, 0.3],
      [0.16, -0.5],
    ]) {
      const m = k.within(x, S.low.y + 0.09, S.low.z1 - 0.14, [0.75, turn, 0]);
      m.detail(
        lathe(
          [
            [0, -0.14],
            [0.07, -0.125],
            [0.12, -0.07],
            [0.135, 0],
          ],
          16,
          { uv: 'unit' },
        ),
        { layer: 'melon' },
      );
      m.detail(
        lathe(
          [
            [0.135, 0],
            [0.105, 0.002],
            [0.08, -0.02],
            [0.04, -0.045],
            [0, -0.05],
          ],
          16,
        ),
        { layer: 'clay', tint: 0xf4bc6c, rough: 0.35 },
      );
    }
    spread(S.w - 0.8, 7, (x) => {
      const l = r.range(0.2, 0.55),
        y = S.bar.y - l;
      k.detail(
        tube(
          [
            [x, S.bar.y, S.bar.z],
            [x, y, S.bar.z],
          ],
          0.006,
          4,
        ),
        { layer: 'sack' },
      );
      P.melon(k, x, y - 0.27, S.bar.z, { r: 0.115 });
    });
    spread(S.w - 0.8, 6, (x) =>
      P.basket(k, x, S.back.y0, S.back.z + 0.4, { r: 0.27, h: 0.3, what: r.pick(['apricot', 'goldraisin', 'walnut']) }),
    );
  },
  felt(k, S) {
    const tints = [0xe6dcc6, 0x8a7a66, 0xb0563c, 0xd8c8a8, 0x4a4038];
    spread(S.w - 0.8, 6, (x, i) => {
      for (let j = 0; j < 3; j++)
        k.detail(
          lathe(
            [
              [0, 0],
              [0.12, 0],
              [0.12, 1.1],
              [0, 1.1],
            ],
            14,
          ),
          { layer: 'cloth', tint: tints[(i + j) % 5], rough: 1.1, shift: shift(k) },
          x + (j - 1) * 0.02,
          S.deck.y + 0.12 + j * 0.2,
          0.36 - j * 0.24,
          [Math.PI / 2, 0, 0],
        );
    });
    spread(S.w - 1, 3, (x, i) =>
      P.drape(k, x, S.bar.y, S.bar.z, {
        w: 0.9,
        h: 1.1,
        folds: 1,
        deep: 0.03,
        style: { layer: 'cloth', tint: tints[i + 1], rough: 1.1 },
      }),
    );
    spread(S.w - 0.8, 5, (x, i) => {
      for (let j = 0; j < 3; j++)
        k.detail(ball(0.11, 0.09, 10, 6), { layer: 'cloth', tint: tints[(i + j) % 5], rough: 1.1 }, x, S.low.y + j * 0.07, 0.86);
    });
  },
};
