import { ball, box, lathe, mudBox, pole, rod } from '../../../world/bazaar/kit/shapes.js';
import { plank, shift } from '../../../world/bazaar/kit/joinery.js';
import * as P from '../../../world/bazaar/goods/pieces.js';
import { firewood } from './yardthings.js';
import { shelter } from './stalls.js';

/** The big pot, in the axes of the cook's shelter. */
export const COOKPOT = { right: -0.75, y: 0.95, out: -0.35 };
const WOOD = { layer: 'log', tint: 0xcdbca4 };

/** Soup for the drivers: a range with two pots, bowls, and a cloth on the ground where people eat. */
export function buildKitchen(k) {
  const r = k.rnd,
    { right, out } = COOKPOT;
  shelter(k, { w: 4.6, d: 2.8 });
  k.solid(mudBox(2.3, 0.62, 0.95, 0.35, false), { layer: 'mud', tint: 0xe4d0b4, warp: 0.04, shift: shift(k) }, -0.3, -0.05, out);
  for (const x of [right, right + 0.95]) {
    k.solid(box(0.3, 0.27, 0.03, { bevel: 0 }), { layer: 'clay', tint: 0x120d0a, rough: 1.8 }, x, 0.05, out + 0.485);
    k.mark('soot', x, 0.45, out + 0.5, { size: 0.55, warp: 0.04 });
    for (let i = 0; i < 4; i++)
      k.detail(rod([x + r.around(0, 0.1), 0.06 + i * 0.03, out + 0.3], [x + r.around(0, 0.14), 0.05 + i * 0.02, out + 0.85], 0.022, 6), {
        layer: 'log',
        tint: 0x9a8468,
      });
  }
  P.cauldron(k, right, 0.5, out, { r: 0.4, h: 0.8, style: { layer: 'hammered', tint: 0x5a4c42, metal: 1, rough: 1.4 } });
  k.solid(
    lathe(
      [
        [0.37, 0],
        [0, 0.004],
      ],
      24,
    ),
    { layer: 'lumpy', tint: 0xc88a44, rough: 0.4 },
    right,
    0.77,
    out,
  );
  k.detail(rod([right + 0.08, 0.7, out], [right + 0.4, 1.12, out + 0.18], 0.012, 6), { layer: 'planks', tint: 0xb8946f });
  P.cauldron(k, right + 0.95, 0.5, out, { r: 0.28, h: 0.8, style: { layer: 'hammered', tint: 0x5a4c42, metal: 1, rough: 1.5 } });
  k.solid(
    lathe(
      [
        [0.3, 0],
        [0.28, 0.03],
        [0.05, 0.05],
        [0.04, 0.09],
        [0, 0.1],
      ],
      22,
    ),
    { layer: 'planks', tint: 0xb89878 },
    right + 0.95,
    0.77,
    out,
  );
  k.collideBox(-0.3, out, 2.4, 1.0);

  const side = k.within(1.55, 0, -0.55);
  plank(side, 1.0, 0.045, 0.6, 0, 0.6, 0, { tint: 0xc8a888 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) side.solid(pole(0.034, 0.03, 0.6, 6), WOOD, a * 0.42, 0, b * 0.22);
  for (let s = 0; s < 3; s++)
    for (let i = 0; i < 5 - s; i++)
      P.bowl(side, -0.32 + s * 0.27, 0.645 + i * 0.022, -0.1, {
        r: 0.105,
        h: 0.065,
        style: { layer: 'clay', tint: r.pick([0xb67a50, 0xc98d62]), rough: 0.6 },
      });
  for (let i = 0; i < 5; i++) P.bread(side, 0.2, 0.65 + i * 0.038, 0.14, { r: 0.125, turn: r.next() * 6 });
  P.herbs(side, -0.25, 0.86, 0.18, { h: 0.2, tint: 0x5c7a3a });
  side.collideBox(0, 0, 1.0, 0.6);
  P.jar(k, 1.75, 0, 0.35, { h: 0.62, kind: 1 });
  for (const x of [-1.6, -0.2, 1.1]) P.garland(k, x, 2.6, -1.35, { h: 0.6, what: x < 0 ? 'onion' : 'garlic' });
  firewood(k.within(-1.95, 0, -0.75, Math.PI / 2), 0, 0, 1.2, 0.6);

  // the dining cloth, with bowls in every state
  const cloth = k.within(0.1, 0, 2.55);
  cloth.solid(box(3.0, 0.014, 2.2, { bevel: 0.004 }), { layer: 'mat', shift: shift(k) }, 0, 0.005, 0);
  cloth.solid(box(1.7, 0.008, 0.75, { bevel: 0.002 }), { layer: 'stripes', shift: shift(k) }, 0, 0.02, 0);
  [
    [-0.55, 0.18],
    [0.1, -0.2],
    [0.6, 0.15],
  ].forEach(([x, z], i) => {
    P.bowl(cloth, x, 0.029, z, { r: 0.105, h: 0.065, style: { layer: 'clay', tint: 0xb67a50, rough: 0.6 } });
    if (i < 2)
      cloth.solid(
        lathe(
          [
            [0.08, 0],
            [0, 0.002],
          ],
          16,
        ),
        { layer: 'lumpy', tint: 0xc88a44, rough: 0.5 },
        x,
        0.06 + i * 0.012,
        z,
      );
    P.bread(cloth, x + 0.24, 0.029, z + 0.06, { r: 0.12, turn: i });
  });
  for (let i = 0; i < 26; i++) cloth.detail(ball(0.005, 0.003, 4, 3), { layer: 'crust' }, r.around(0, 0.8), 0.03, r.around(0, 0.35));
  P.ewer(cloth, -0.1, 0.028, 0.2, { h: 0.27 });
}
