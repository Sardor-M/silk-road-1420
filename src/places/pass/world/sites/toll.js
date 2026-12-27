import { awning, plank } from '../../../../world/bazaar/kit/joinery.js';
import { ball, box, lathe, pole, rod, sheet, tube } from '../../../../world/bazaar/kit/shapes.js';
import { basket, book, bowl, carpet, jar, papers, sack } from '../../../../world/bazaar/goods/pieces.js';
import { STYLES } from '../../../../surfaces/styles.js';
import { BEAM } from '../../sites.js';

const MAT = { layer: 'mat', tint: 0xe8d4a4 },
  BARK = { layer: 'log', tint: 0xf4e0c8 };
export const BENCH = { x: 0.55, z: -0.75, high: 0.46 };

/** The roof of reed mats where the toll is taken: a wide bench, a chest, scales, and sacks taken in payment. */
export function buildToll(k) {
  awning(k, { w: 4.2, y0: 2.75, y1: 2.35, z0: -1.55, z1: 1.35, sag: 0.05, style: MAT, valance: false });
  for (const x of [-2, 0, 2]) k.solid(pole(0.055, 0.042, 2.8, 8), BARK, x, 0, -1.5);
  k.solid(rod([-2.2, 2.74, -1.5], [2.2, 2.76, -1.5], 0.035, 7), BARK);
  // reed screens against the wind from the gorge, tied to the poles
  const screen = (x0, z0, x1, z1) =>
    k.cloth(
      sheet(
        (u, v) => [x0 + (x1 - x0) * u, 2.1 * (1 - v), z0 + (z1 - z0) * u + 0.025 * Math.sin(u * 17)],
        10,
        3,
        Math.hypot(x1 - x0, z1 - z0),
        2.1,
      ),
      MAT,
    );
  screen(-2, -1.55, 2, -1.55);
  screen(2.02, -1.5, 2.02, 0.2);
  for (const y of [0.35, 1.1, 1.85]) k.solid(rod([-2.05, y, -1.59], [2.05, y + 0.03, -1.59], 0.014, 5), BARK);

  const { high } = BENCH;
  for (const x of [-0.95, 0.55, 1.85]) for (const z of [-1.3, -0.25]) plank(k, 0.09, high - 0.05, 0.09, x, 0, z);
  for (let i = 0; i < 6; i++) plank(k, 2.95, 0.05, 0.2, 0.45, high - 0.05, -1.32 + i * 0.212, { tint: [0xf4dcc0, 0xe0c09c][i % 2] });
  carpet(k.within(0.55, high + 0.012, -0.78, [-Math.PI / 2, 0, Math.PI / 2]), 0, 0.92, 0, {
    w: 1.02,
    h: 1.85,
    which: 'carpetB',
    sway: 0,
  });
  k.detail(ball(0.12, 0.12, 14, 8), { layer: 'stripes', tint: 0xb86a4a }, 1.62, high + 0.12, -0.9, [0, 0, 0], [1, 1, 3]);

  // a low desk with the book of what has passed, and a pair of scales
  k.solid(box(0.72, 0.045, 0.46, { grain: 'u' }), { layer: 'planks', tint: 0xe0b890 }, -0.55, high + 0.23, -0.75);
  for (const x of [-0.86, -0.24]) k.solid(box(0.04, 0.22, 0.4), { layer: 'planks', tint: 0xe0b890 }, x, high + 0.01, -0.75);
  book(k, -0.68, high + 0.277, -0.7, { turn: 0.25, tint: 0x5a2a1c });
  papers(k, -0.36, high + 0.277, -0.82, { h: 0.03, turn: -0.3 });
  scales(k, -1.42, 0, 0.55);

  k.solid(box(0.95, 0.5, 0.5, { bevel: 0.015, grain: 'u' }), { layer: 'planks', tint: 0xc89a70 }, -1.5, 0.02, -1.15);
  for (const x of [-1.8, -1.2]) k.detail(box(0.05, 0.52, 0.515, { bevel: 0.004 }), STYLES.iron, x, 0.02, -1.15);
  sack(k, 1.3, 0, 0.55, { r: 0.27, h: 0.5, what: 'ginger' });
  sack(k, 1.78, 0, 0.75, { r: 0.23, h: 0.42 });
  basket(k, 0.85, 0, 0.85, { r: 0.2, h: 0.2 });
  jar(k, 2.35, 0, 0.9, { h: 0.62, kind: 1 });
  bowl(k, 2.35, 0.62, 0.9, { r: 0.1, h: 0.05 });
  // spears leaning in the corner, and a round shield of cane
  for (const [x, lean] of [
    [1.55, 0.1],
    [1.72, 0.14],
  ]) {
    k.solid(rod([x, 0.02, -1.0], [x + lean, 2.35, -1.45], 0.014, 7), { layer: 'planks', tint: 0xe8ccaa });
    k.detail(
      lathe(
        [
          [0.001, 0.2],
          [0.022, 0.05],
          [0.014, 0],
          [0.013, -0.07],
        ],
        8,
      ),
      STYLES.iron,
      x + lean,
      2.35,
      -1.45,
    );
  }
  k.detail(
    lathe(
      [
        [0, 0.09],
        [0.1, 0.082],
        [0.24, 0.04],
        [0.3, 0],
        [0.285, 0],
        [0, 0.07],
      ],
      28,
    ),
    { layer: 'wicker', tint: 0xb06a48 },
    1.95,
    1.35,
    -0.6,
    [0, 0, Math.PI / 2],
  );
  k.collideBox(0.45, -0.8, 3, 1.2);
  k.collideBox(-1.5, -1.15, 1, 0.55);
  k.collideCircle(1.5, 0.65, 0.5);
  k.collideCircle(2.35, 0.9, 0.3);
  k.collideCircle(-1.42, 0.55, 0.3);
}

/** A beam scale hung from a tripod. */
function scales(k, x, y, z) {
  const top = [x, y + 1.32, z];
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 0.4;
    k.solid(rod([x + Math.cos(a) * 0.36, y, z + Math.sin(a) * 0.36], [top[0], top[1] + 0.05, top[2]], 0.014, 6), BARK);
  }
  k.detail(rod([x - 0.34, y + 1.16, z + 0.02], [x + 0.34, y + 1.19, z - 0.02], 0.01, 6), STYLES.iron);
  k.detail(rod([x, y + 1.17, z], top, 0.005, 5), STYLES.iron);
  for (const s of [-1, 1]) {
    const high = y + 0.72 + s * 0.03;
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094,
        end = [x + s * 0.33 + Math.cos(a) * 0.14, high, z + Math.sin(a) * 0.14];
      k.detail(tube([[x + s * 0.33, y + 1.175 + s * 0.013, z], end], 0.0025, 4), STYLES.rope);
    }
    k.detail(
      lathe(
        [
          [0, -0.03],
          [0.1, -0.022],
          [0.145, 0],
          [0.142, 0.002],
          [0.098, -0.018],
          [0, -0.026],
        ],
        20,
      ),
      STYLES.brass,
      x + s * 0.33,
      high,
      z,
    );
  }
}

/** Forked posts on both sides of the road; the beam hangs in the first and rests in the second. */
export function buildPosts(k) {
  for (const z of [0, BEAM.length - 0.9]) {
    for (const s of [-1, 1]) k.solid(rod([s * 0.13, z ? 0.75 : 0.95, z], [s * 0.2, z ? 1.02 : 1.3, z], 0.035, 7), BARK);
    k.solid(pole(0.085, 0.07, z ? 0.8 : 1.0, 9), BARK, 0, 0, z);
    k.solid(rod([-0.15, z ? 0.76 : 0.98, z], [0.15, z ? 0.76 : 0.98, z], 0.045, 8), BARK);
    k.collideCircle(0, z, 0.16);
  }
}

/** The beam, lying along +z from its hinge, with a net of stones as counterweight behind it. */
export function buildBeam(k) {
  k.solid(
    tube(
      [
        [0, 0, -1.3],
        [0, 0.01, 2],
        [0, -0.01, 5],
        [0, 0, BEAM.length - 0.7],
      ],
      0.05,
      9,
    ),
    BARK,
  );
  for (let i = 0; i < 4; i++) k.solid(tube(ring(0.056, 1.6 + i * 1.7), 0.011, 5), { layer: 'cloth', tint: 0x9a2f22 });
  k.detail(ball(0.24, 0.2, 14, 9, { wobble: 0.2, seed: 3 }), { layer: 'ground', tint: 0xb8a58c }, 0, -0.42, -1.18);
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785;
    k.detail(
      tube(
        [
          [0, 0.05, -1.18],
          [Math.cos(a) * 0.2, -0.3, -1.18 + Math.sin(a) * 0.2],
          [Math.cos(a + 0.6) * 0.18, -0.56, -1.18 + Math.sin(a + 0.6) * 0.18],
        ],
        0.009,
        5,
      ),
      STYLES.rope,
    );
  }
  // the rope it is let down by
  k.cloth(
    sheet((u, v) => [(u - 0.5) * 0.02, -v * 1.5, 3.1], 1, 8, 0.02, 1.5),
    { layer: 'wicker', tint: 0xd9c6a0, sway: (x, y) => -y * 0.2 },
  );
}
const ring = (r, z) => Array.from({ length: 13 }, (_, i) => [Math.cos(i * 0.5236) * r, Math.sin(i * 0.5236) * r, z]);
