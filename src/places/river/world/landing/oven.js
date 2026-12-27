import { ball, box, lathe, rod, sheet } from '../../../../world/bazaar/kit/shapes.js';
import { basket, bowl, bread, jar } from '../../../../world/bazaar/goods/pieces.js';

const CLAY = { layer: 'mud', tint: 0xf0dfc4 },
  SOOT = { layer: 'clay', tint: 0x1c1410, rough: 1.6 },
  TWIGS = [0xb8a080, 0xa08664, 0xccb692];
const WALL = [
  [0.6, -0.1],
  [0.64, 0.25],
  [0.57, 0.58],
  [0.36, 0.8],
  [0.3, 0.86],
  [0.24, 0.82],
  [0.36, 0.55],
  [0.38, 0.12],
  [0, 0.1],
];

/**
 * A round clay bread oven, open at the top, with a bench beside it, fuel, and the morning's bread.
 * Ovens of this kind are old in the region; one on a river landing is a guess. No flame is to be seen, only smoke.
 */
export function oven(k) {
  const { rnd } = k;
  k.solid(lathe(WALL, 32, { wobble: 0.04 }), CLAY);
  k.solid(
    lathe(
      [
        [0.22, 0],
        [0, 0.02],
      ],
      14,
    ),
    SOOT,
    0,
    0.74,
    0,
  );
  k.solid(ball(0.13, 0.1, 12, 8), SOOT, 0, 0.12, 0.58);

  // a low bench of mud with the bread on a cloth
  k.solid(box(1.15, 0.34, 0.62, { bevel: 0.05 }), CLAY, -1.15, -0.04, 0.05, 0.06);
  const cloth = sheet(
    (u, v) => {
      const x = (u - 0.5) * 1.16,
        over = Math.max(0, v - 0.86) / 0.14;
      return [x, 0.012 + 0.006 * Math.sin(u * 17 + v * 5) - 0.13 * over, (0.5 - v) * 0.6 - 0.02 * over];
    },
    16,
    14,
    1.1,
    0.6,
  );
  k.cloth(cloth, { layer: 'cloth', tint: 0xe8dcc4, rough: 0.9 }, -1.15, 0.3, 0.05, Math.PI + 0.06);
  for (let i = 0; i < 9; i++) {
    const x = -1.5 + (i % 4) * 0.235 + rnd.around(0, 0.02),
      z = 0.05 + rnd.around(0, 0.07);
    bread(k, x, 0.325 + Math.floor(i / 4) * 0.043, z, { r: rnd.range(0.125, 0.15), turn: i });
  }
  bowl(k, -0.72, 0.31, 0.14, { r: 0.1, h: 0.06, what: 'salt' });
  basket(k, 0.95, 0, 0.35, { r: 0.24, h: 0.22 });
  jar(k, 1.05, 0, -0.25, { h: 0.5 });

  // dry tamarisk and reed for the fire
  for (let i = 0; i < 44; i++) {
    const y = 0.03 + Math.floor(i / 9) * 0.05,
      z = -1.05 + (i % 9) * 0.05,
      off = () => rnd.around(0, 0.06);
    const twig = rod([0.25 + off(), y + off() * 0.3, z + off()], [1.35 + off() * 3, y + off() * 0.3, z + off()], rnd.range(0.01, 0.022), 6);
    k.solid(twig, { layer: 'log', tint: rnd.pick(TWIGS) });
  }
  k.collideCircle(0, 0, 0.68);
  k.collideBox(-1.15, 0.05, 1.2, 0.7);
  k.collideBox(0.85, -0.5, 1.1, 1.2);
}
