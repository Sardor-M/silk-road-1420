import { box, lathe, rod, sheet, tube } from '../../../world/bazaar/kit/shapes.js';
import { log } from '../../../world/bazaar/kit/joinery.js';
import { STYLES } from '../../../surfaces/styles.js';
import { cart } from '../../../world/bazaar/square/carts.js';

const WOOD = { layer: 'log', tint: 0xcdbca4 };

/** One wheel of a cart is new: rim on a trestle, spokes half set, shavings all round. */
export function buildWheelwright(k) {
  const r = k.rnd,
    fresh = { layer: 'planks', tint: 0xf0d8b4 };
  cart(k, 2.9, 0, -0.9, 0.35);
  const block = k.within(-0.2, 0, 0),
    R = 0.93,
    y = 0.62;
  for (const a of [0.5, 2.6, 4.7])
    block.solid(rod([Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62], [Math.cos(a) * 0.4, y - 0.05, Math.sin(a) * 0.4], 0.045, 7), WOOD);
  block.solid(
    lathe(
      [
        [0.3, 0.42],
        [0.3, y - 0.1],
        [0, y - 0.1],
      ],
      14,
    ),
    WOOD,
  );
  block.solid(
    tube(
      Array.from({ length: 29 }, (_, i) => [Math.cos((i / 32) * 6.283) * R, y, Math.sin((i / 32) * 6.283) * R]),
      0.05,
      7,
    ),
    fresh,
  );
  block.solid(
    lathe(
      [
        [0.05, -0.16],
        [0.13, -0.14],
        [0.16, 0],
        [0.13, 0.14],
        [0.05, 0.16],
        [0, 0.16],
      ],
      14,
    ),
    fresh,
    0,
    y,
    0,
  );
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 6.283 + 0.1;
    if (i < 9) block.solid(rod([Math.cos(a) * 0.12, y, Math.sin(a) * 0.12], [Math.cos(a) * 0.9, y, Math.sin(a) * 0.9], 0.024, 6), fresh);
  }
  block.detail(rod([-0.1, y + 0.17, 0.1], [0.28, y + 0.19, 0.2], 0.014, 6), { layer: 'planks', tint: 0xb8946f });
  block.detail(box(0.07, 0.06, 0.15, { bevel: 0.01 }), STYLES.iron, 0.3, y + 0.16, 0.21, 0.25);
  block.collideCircle(0, 0, 0.98);
  // spokes waiting in a row, curved pieces of rim, a trunk to be split, an adze stuck in it
  const yard = k.within(-2.4, 0, 0.2, 0.3);
  for (let i = 0; i < 5; i++)
    yard.solid(rod([(i - 2) * 0.075, 0.03, -0.4], [(i - 2) * 0.075 + r.around(0, 0.02), 0.03, 0.4], 0.026, 6), fresh);
  for (let i = 0; i < 4; i++)
    yard.solid(
      tube(
        Array.from({ length: 7 }, (_, n) => [Math.cos(n * 0.13 - 0.4) * R - R, 0.05 + i * 0.1, Math.sin(n * 0.13 - 0.4) * R]),
        0.05,
        7,
      ),
      fresh,
      -0.55,
      0,
      0,
    );
  log(yard, 0.35, 0.2, -1.1, { len: 1.8, r: 0.2 });
  yard.detail(rod([0.75, 0.42, -1.1], [0.95, 0.88, -0.95], 0.015, 6), { layer: 'planks', tint: 0xb8946f });
  yard.detail(box(0.09, 0.02, 0.17, { bevel: 0.004 }), STYLES.iron, 0.75, 0.39, -1.06, [0.5, 0, 0]);
  yard.collideBox(0.35, -1.1, 1.9, 0.45);
  for (let i = 0; i < 90; i++) {
    const a = r.next() * 6.28,
      q = 1.7 * Math.sqrt(r.next()),
      turn = r.range(3, 6);
    k.detail(
      sheet((u, v) => [Math.cos(v * turn) * 0.018, 0.018 + Math.sin(v * turn) * 0.018, (u - 0.5) * 0.03 + v * 0.02], 1, 6, 0.03, 0.1),
      { layer: 'planks', tint: r.pick([0xffe8c4, 0xf4d8a8]) },
      -0.3 + Math.cos(a) * q,
      0.004,
      Math.sin(a) * q,
      r.next() * 6,
      r.range(0.8, 1.7),
    );
  }
}
