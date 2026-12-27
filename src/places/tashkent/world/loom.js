import { ball, box, rod, sheet, tube } from '../../../world/bazaar/kit/shapes.js';
import { plank, shift } from '../../../world/bazaar/kit/joinery.js';
import { STYLES } from '../../../surfaces/styles.js';
import { DYES } from './dyeing.js';

/** A treadle loom: posts, beams, the warp half woven, a shuttle left on the cloth. */
export function buildLoom(k) {
  const r = k.rnd,
    wood = { layer: 'log', tint: 0xc0a07c },
    W = 0.62,
    L = 1.15;
  for (const s of [-1, 1]) {
    for (const [z, h] of [
      [-L, 1.0],
      [0.05, 1.75],
      [L * 0.75, 0.82],
    ])
      k.solid(box(0.075, h, 0.085, { grain: 'v', bevel: 0.01 }), { ...wood, shift: shift(k) }, s * (W + 0.06), 0, z);
    k.solid(rod([s * (W + 0.06), 0.72, -L], [s * (W + 0.06), 0.72, L * 0.78], 0.035, 7), wood);
  }
  k.solid(rod([-W - 0.12, 0.78, L * 0.75], [W + 0.12, 0.78, L * 0.75], 0.055, 12), wood);
  k.solid(rod([-W - 0.12, 0.95, -L], [W + 0.12, 0.95, -L], 0.06, 12), wood);
  k.solid(rod([-W - 0.12, 1.72, 0.05], [W + 0.12, 1.72, 0.05], 0.035, 8), wood);
  // woven cloth in front, open warp behind, with a gap between the two halves of the threads
  k.cloth(
    sheet((u, v) => [(u - 0.5) * W * 1.7, 0.835 + 0.01 * Math.sin(v * 3), L * 0.73 - v * 0.42], 4, 3, W * 1.7, 0.42),
    { layer: 'ikat', shift: shift(k) },
  );
  k.cloth(
    sheet((u, v) => [(u - 0.5) * W * 1.7, 0.78 - v * 0.42, L * 0.75 + 0.06 - v * 0.05], 4, 3, W * 1.7, 0.42),
    { layer: 'ikat', shift: shift(k) },
  );
  for (let i = 0; i < 64; i++) {
    const x = (i / 63 - 0.5) * W * 1.66,
      up = i % 2 ? 0.055 : -0.035,
      tint = DYES[[5, 0, 5, 1, 4, 5][Math.floor(i / 5) % 6]];
    k.detail(
      tube(
        [
          [x, 0.835, L * 0.73 - 0.42],
          [x, 0.87 + up, 0.05],
          [x, 1.0, -L],
        ],
        0.0022,
        3,
      ),
      { layer: 'cloth', tint, rough: 0.7 },
    );
  }
  for (const [z, y] of [
    [0.0, 0.62],
    [0.1, 0.72],
  ]) {
    for (const h of [0, 0.46]) k.solid(rod([-W, y + h, z], [W, y + h, z], 0.013, 6), wood);
    for (let i = 0; i < 40; i++)
      k.detail(rod([(i / 39 - 0.5) * W * 1.68, y, z], [(i / 39 - 0.5) * W * 1.68, y + 0.46, z], 0.0016, 3), {
        layer: 'cloth',
        tint: 0xe8dcc0,
      });
    for (const s of [-0.7, 0.7]) k.detail(rod([s * W, y + 0.46, z], [s * W, 1.72, 0.05], 0.004, 4), STYLES.rope);
  }
  k.detail(ball(0.022, 0.11, 10, 8), { layer: 'planks', tint: 0x9a6a44 }, 0.18, 0.862, L * 0.5, [Math.PI / 2, 1.2, 0]);
  for (let i = 0; i < 2; i++) plank(k, 0.1, 0.025, 0.7, (i - 0.5) * 0.2, 0.06, 0.35, { tint: 0xa88a68 });
  plank(k, 1.1, 0.05, 0.3, 0, 0.45, L + 0.25, { tint: 0xc8a888 });
  for (const s of [-1, 1]) plank(k, 0.06, 0.45, 0.26, s * 0.45, 0, L + 0.25, { tint: 0xb89878 });
  for (let i = 0; i < 9; i++)
    k.detail(
      tube(
        [
          [r.around(0, 0.5), 0.006, r.range(0.4, 1.1)],
          [r.around(0, 0.5), 0.008, r.range(0.4, 1.1)],
          [r.around(0, 0.5), 0.006, r.range(0.4, 1.1)],
        ],
        0.002,
        3,
      ),
      { layer: 'cloth', tint: r.pick(DYES) },
    );
  k.collideBox(0, 0.05, 1.45, 2.7);
}
