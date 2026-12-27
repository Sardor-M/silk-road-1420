import { ball, lathe, rod, tube } from '../../world/bazaar/kit/shapes.js';
import { BOWL } from '../../world/bazaar/goods/food.js';
import { STYLES } from '../../surfaces/styles.js';
import { makePiece } from './world/build/piece.js';

const WOODEN = { layer: 'planks', tint: 0xa86c3e, rough: 0.75 };

/** A stone that fits the hand. */
export const stone = (material) =>
  makePiece(material, 'stone', (k) => {
    k.detail(ball(0.052, 0.03, 16, 10, { wobble: 0.24, seed: 8 }), { layer: 'ground', tint: 0x8d7a66 });
  });

/** A crust of salt with cubes grown on it. */
export const saltCrystal = (material) =>
  makePiece(material, 'salt', (k) => {
    k.detail(ball(0.055, 0.014, 18, 8, { wobble: 0.3, seed: 3 }), { layer: 'ground', tint: 0xc9b296 });
    for (let i = 0; i < 90; i++) {
      const out = 0.047 * Math.sqrt(k.rnd.next()),
        a = k.rnd.next() * 6.283,
        size = k.rnd.range(0.004, 0.0125) * (1.25 - out / 0.05);
      const turn = [k.rnd.around(0, 0.5), a, k.rnd.around(0, 0.5)],
        style = { layer: 'clay', tint: k.rnd.pick([0xffffff, 0xf7efe6, 0xf3e2da]), rough: 0.22 };
      k.detail(crystal(size), style, Math.cos(a) * out, 0.018 + (0.05 - out) * 0.35, Math.sin(a) * out, turn);
    }
  });

/** A cube with sunken faces, as salt grows when the water goes quickly. */
function crystal(size) {
  const shape = { p: [], n: [], uv: [], i: [] },
    h = size / 2;
  const face = (u, v, n) => {
    const at = (a, b, c) => [0, 1, 2].map((q) => (u[q] * a + v[q] * b + n[q] * c) * h),
      steps = [
        [1, 1],
        [0.72, 1],
        [0.62, 0.78],
        [0, 0.66],
      ];
    for (const [half, high] of steps) {
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        shape.p.push(...at(a * half, b * half, high));
        shape.n.push(...n);
        shape.uv.push(a * half * h, b * half * h);
      }
    }
    const first = shape.p.length / 3 - 16;
    for (let ring = 0; ring < 3; ring++) {
      for (let q = 0; q < 4; q++) {
        const a = first + ring * 4 + q,
          b = first + ring * 4 + ((q + 1) % 4);
        shape.i.push(a, b, b + 4, a, b + 4, a + 4);
      }
    }
  };
  const X = [1, 0, 0],
    Y = [0, 1, 0],
    Z = [0, 0, 1],
    minus = (w) => w.map((c) => -c);
  for (const [u, v, n] of [
    [X, Y, Z],
    [Y, Z, X],
    [Z, X, Y],
  ]) {
    face(u, v, n);
    face(v, u, minus(n));
  }
  return shape;
}

/** A bronze bell with its clapper, hanging from its own middle top. */
export const bell = (material) =>
  makePiece(material, 'storm bell', (k) => {
    const bronze = { ...STYLES.brass, tint: 0xa8804c };
    const wall = [
      [0, -0.02],
      [0.03, -0.022],
      [0.048, -0.04],
      [0.054, -0.09],
      [0.062, -0.13],
      [0.076, -0.152],
      [0.072, -0.154],
      [0.056, -0.126],
      [0.044, -0.05],
      [0, -0.034],
    ];
    k.detail(lathe(wall.reverse(), 30), bronze);
    for (const y of [-0.066, -0.118])
      k.detail(
        lathe(
          [
            [0.05, y - 0.004],
            [0.0625, y - 0.001],
            [0.0625, y + 0.003],
            [0.05, y + 0.006],
          ],
          30,
        ),
        bronze,
      );
    k.detail(
      tube(
        [
          [-0.018, -0.024, 0],
          [-0.014, 0.008, 0],
          [0.014, 0.008, 0],
          [0.018, -0.024, 0],
        ],
        0.0055,
        7,
      ),
      bronze,
    );
    k.detail(rod([0, -0.04, 0], [0.004, -0.145, 0], 0.004, 6), STYLES.iron);
    k.detail(ball(0.012, 0.014, 10, 7), STYLES.iron, 0.004, -0.17, 0);
    k.detail(
      tube(
        [
          [0.004, -0.165, 0],
          [0.01, -0.23, 0.004],
          [0.004, -0.29, 0],
        ],
        0.0045,
        5,
      ),
      STYLES.rope,
    );
  });

/** A wooden scoop with a long handle, lying along x. */
export const scoop = (material) =>
  makePiece(material, 'scoop', (k) => {
    k.detail(lathe(BOWL(0.072, 0.052), 26), WOODEN, 0, 0, 0);
    k.detail(
      tube(
        [
          [0.066, 0.043, 0],
          [0.12, 0.06, 0],
          [0.25, 0.066, 0],
          [0.33, 0.058, 0],
        ],
        (t) => 0.0095 - 0.002 * t,
        8,
      ),
      WOODEN,
    );
  });

/** A bowl of mare's milk. */
export const fullBowl = (material) =>
  makePiece(material, 'bowl', (k) => {
    k.detail(lathe(BOWL(0.066, 0.046), 30), WOODEN);
    k.detail(
      lathe(
        [
          [0.059, 0.034],
          [0.03, 0.0335],
          [0, 0.0335],
        ],
        30,
      ),
      { layer: 'clay', tint: 0xfbf4e4, rough: 0.16 },
    );
  });
