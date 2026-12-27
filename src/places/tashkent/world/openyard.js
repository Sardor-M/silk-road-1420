import { pole, rod } from '../../../world/bazaar/kit/shapes.js';
import { jar } from '../../../world/bazaar/goods/pieces.js';
import { barWindow, mudWall } from './parts.js';
import { firewood, oven, platform, quilt, trellis } from './yardthings.js';
import { house, recess, tree } from './houseparts.js';

/** A low, broken wall: the rider looks over it into the yard. */
export function buildOpenYard(k, w, o) {
  const r = k.rnd,
    h = 1.55;
  mudWall(k, w, h, 0, -0.25, { mud: o.mud });
  for (const s of [-1, 1]) mudWall(k.within(s * (w / 2 - 0.1), 0, -4.4, Math.PI / 2), 8.4, 2.3, 0, 0, { mud: o.mud });
  tree(k, -w * 0.28, -3.4, r.range(7, 9), 'mulberry');
  house(k, 0, -8.6, w, 3.1, 4.4, o, false);
  const back = k.within(0, 0, -8.6);
  recess(back, -w * 0.22, o);
  barWindow(back, w * 0.05, 1.3, 0.03, { w: 0.75, h: 0.85, tint: o.wood, shutter: true });
  platform(k, w * 0.18, -5.2, 0.06);
  oven(k, -w / 2 + 1.1, -6.9, 0.8);
  firewood(back, w * 0.34, 0.45, 1.6, 1.0);
  for (let i = 0; i < 4; i++) jar(k, -w * 0.05 + i * 0.42, 0, -7.9 + r.around(0, 0.15), { h: r.range(0.45, 0.75), kind: i % 2 });
  // an arbour over the platform
  const H = 2.75,
    X = [-w * 0.08, w * 0.42],
    Z = [-7.2, -3.2];
  for (const x of X) for (const z of Z) k.solid(pole(0.06, 0.05, H, 7), { layer: 'log', tint: o.wood }, x, 0, z);
  for (let i = 0; i <= 6; i++)
    k.solid(rod([X[0] - 0.3, H, Z[0] + ((Z[1] - Z[0]) * i) / 6], [X[1] + 0.3, H + 0.03, Z[0] + ((Z[1] - Z[0]) * i) / 6], 0.03, 5), {
      layer: 'log',
      tint: o.wood,
    });
  for (const x of X) k.solid(rod([x, H - 0.05, Z[0] - 0.3], [x, H - 0.05, Z[1] + 0.3], 0.04, 6), { layer: 'log', tint: o.wood });
  trellis(k, {
    x0: X[0] - 0.2,
    x1: X[1] + 0.2,
    z0: Z[0] - 0.2,
    z1: Z[1] + 0.2,
    y: H + 0.05,
    stems: [
      [X[0] + 0.1, Z[1] + 0.1],
      [X[1] - 0.1, Z[1] + 0.1],
    ],
    seed: r.int(1, 99),
  });
  quilt(k, -w * 0.28, h, 0, { w: 1.1, front: 0.85 });
  if (r.chance(0.7)) quilt(k, -w * 0.28 + 1.3, h, 0, { w: 0.9, front: 0.7 });
}
