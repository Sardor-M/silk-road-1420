import { ball, box, lathe, mudBox, pole, rod, tube } from '../../../world/bazaar/kit/shapes.js';
import { plank, shift } from '../../../world/bazaar/kit/joinery.js';
import * as P from '../../../world/bazaar/goods/pieces.js';
import { STYLES } from '../../../surfaces/styles.js';
import { shelter } from './stalls.js';

const WOOD = { layer: 'log', tint: 0xcdbca4 };

/** A smith who shoes donkeys and mends pots: hearth, bellows, anvil, iron on the posts. */
export function buildSmithy(k) {
  const r = k.rnd;
  shelter(k, { w: 4.2, d: 3.2, front: 2.45, back: 2.85 });
  const mud = { layer: 'mud', tint: 0xdcc8ac, warp: 0.04 };
  k.solid(mudBox(4.3, 2.6, 0.3, 0.7, false), { ...mud, shift: shift(k) }, 0, -0.2, -1.75);
  k.collideBox(0, -1.75, 4.3, 0.35);
  k.mark('soot', -1.05, 1.75, -1.59, { warp: 0.04, size: 1.7, strength: 1 });
  k.mark('tally', 0.55, 1.6, -1.59, { warp: 0.04 });

  const hearth = k.within(-1.05, 0, -1.05);
  hearth.solid(mudBox(1.15, 0.72, 0.85, 0.35, false), { ...mud, shift: shift(k) }, 0, -0.05, 0);
  hearth.solid(
    lathe(
      [
        [0.3, 0.02],
        [0.33, 0.1],
        [0.27, 0.11],
        [0.22, 0.03],
        [0, 0.0],
      ],
      18,
      { wobble: 0.08 },
    ),
    { ...mud, tint: 0x8a7258 },
    0,
    0.65,
    0,
  );
  for (let i = 0; i < 60; i++) {
    const a = r.next() * 6.28,
      q = 0.24 * Math.sqrt(r.next());
    hearth.detail(
      ball(0.024, 0.02, 6, 4, { wobble: 0.3, seed: i }),
      { layer: 'lumpy', tint: q < 0.1 ? 0xe0561c : r.pick([0x1c1714, 0x2a221e, 0x6a625c]) },
      Math.cos(a) * q,
      0.7 + (0.24 - q) * 0.2,
      Math.sin(a) * q,
    );
  }
  // goatskin bellows with two boards
  const bellows = k.within(-2.0, 0.5, -0.95, Math.PI / 2 - 0.1);
  bellows.solid(
    tube(
      [
        [0, 0.12, -0.45],
        [0, 0.13, -0.2],
        [0, 0.12, 0.15],
        [0, 0.1, 0.4],
        [0, 0.12, 0.72],
      ],
      (t) => [0.05, 0.19, 0.2, 0.07, 0.022][Math.min(4, Math.round(t * 4))],
      12,
    ),
    STYLES.leather,
    0,
    0,
    0,
    0,
    [1.1, 0.8, 1],
  );
  for (const s of [-1, 1]) plank(bellows, 0.1, 0.025, 0.5, 0, 0.12 + s * 0.13, -0.3, { tint: 0xa88a68 });
  bellows.solid(mudBox(0.5, 0.5, 0.7, 0.4, false), mud, 0, -0.52, -0.1);
  k.collideBox(-1.4, -1.0, 1.9, 1.1);

  // anvil on a stump, with a hot shoe, hammer and tongs left on it
  const stump = k.within(0.35, 0, -0.1);
  stump.solid(
    lathe(
      [
        [0.27, -0.05],
        [0.24, 0.1],
        [0.22, 0.5],
        [0, 0.505],
      ],
      16,
      { wobble: 0.06 },
    ),
    { ...WOOD, tint: 0xb89a78 },
  );
  stump.solid(box(0.3, 0.09, 0.15, { bevel: 0.01 }), STYLES.iron, 0, 0.5, 0);
  stump.solid(box(0.42, 0.075, 0.17, { bevel: 0.008 }), { ...STYLES.iron, tint: 0x8a8078, rough: 1.1 }, 0, 0.585, 0);
  stump.solid(
    tube(
      [
        [0.2, 0.625, 0],
        [0.34, 0.632, 0],
        [0.42, 0.645, 0],
      ],
      (t) => 0.055 * (1 - t * 0.85),
      10,
    ),
    STYLES.iron,
  );
  const shoe = Array.from({ length: 13 }, (_, i) => {
    const a = -0.6 + (i / 12) * (Math.PI + 1.2);
    return [Math.cos(a) * 0.05, 0, Math.sin(a) * 0.055];
  });
  stump.detail(tube(shoe, 0.008, 6), { ...STYLES.iron, tint: 0x6a4438 }, -0.08, 0.668, 0.01);
  stump.collideCircle(0, 0, 0.32);
  const tools = k.within(1.35, 0, -0.95);
  plank(tools, 1.3, 0.05, 0.5, 0, 0.62, 0, { tint: 0xb89878 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) tools.solid(pole(0.035, 0.03, 0.62, 6), WOOD, a * 0.56, 0, b * 0.18);
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.17;
    tools.detail(
      rod([x, 0.685, -0.16], [x + r.around(0, 0.03), 0.685, r.range(0.05, 0.2)], 0.009, 6),
      i % 3 ? STYLES.iron : { layer: 'planks', tint: 0xb8946f },
    );
    if (i % 3 === 0) tools.detail(box(0.055, 0.05, 0.13, { bevel: 0.006 }), STYLES.iron, x, 0.67, -0.17, Math.PI / 2);
  }
  tools.collideBox(0, 0, 1.3, 0.5);
  P.cauldron(k, 1.7, 0, 0.55, { r: 0.27, style: { layer: 'hammered', tint: 0xa86a40, metal: 1, rough: 1.5 } });
  P.cauldron(k, 1.25, 0, 0.75, { r: 0.18, style: { layer: 'hammered', tint: 0x5a5048, metal: 1, rough: 1.7 } });
  k.solid(
    lathe(
      [
        [0.26, 0],
        [0.31, 0.44],
        [0.29, 0.44],
        [0.27, 0.36],
        [0, 0.35],
      ],
      20,
    ),
    { layer: 'log', tint: 0xa88a68 },
    -0.45,
    0,
    -0.45,
  );
  const rail = k.within(1.0, 0, -1.55);
  rail.solid(rod([-0.8, 1.85, 0.05], [0.85, 1.85, 0.05], 0.014, 6), STYLES.iron);
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 0.18;
    if (i % 4 === 1)
      rail.detail(
        tube(
          [
            [x, 1.85, 0.06],
            [x, 1.55, 0.07],
            [x + 0.05, 1.42, 0.08],
            [x + 0.11, 1.47, 0.08],
          ],
          0.01,
          6,
        ),
        STYLES.iron,
      );
    else
      for (let n = 0; n < 3; n++)
        rail.detail(tube(shoe, 0.008, 5), STYLES.iron, x, 1.79 - n * 0.045, 0.08 + n * 0.006, [Math.PI / 2, 0, r.around(0, 0.2)], 1.15);
  }
  for (let i = 0; i < 40; i++)
    k.detail(
      ball(0.006, 0.004, 4, 3),
      { layer: 'lumpy', tint: 0x2a2420 },
      0.35 + r.around(0, 0.5),
      0.004,
      -0.1 + r.around(0, 0.5),
      r.next() * 6,
      [1, 1, 2],
    );
  k.mark('stain', 0.3, 0.03, 0.1, { flat: true, tint: 0x1a1512, size: 2.2, strength: 0.55 });
}
