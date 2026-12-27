import { box, lathe, rod, sheet, tube } from '../../../../world/bazaar/kit/shapes.js';
import { plank, shift } from '../../../../world/bazaar/kit/joinery.js';
import { basket, jar } from '../../../../world/bazaar/goods/pieces.js';
import { coil } from '../making/workshop.js';

const TARRED = [0x74685a, 0x867a6a, 0x9c9080],
  INSIDE = 0xb8b0a2,
  TAR = { layer: 'clay', tint: 0x2a211b, rough: 0.5 };
const IRON = { layer: 'hammered', tint: 0x6a5a4e, metal: 1, rough: 1.8 };

/** A small plank boat, along z, sitting on its flat bottom. */
export function skiff(k, { long = 4.4, wide = 1.15, high = 0.44, floor = 0.05 } = {}) {
  const half = (t) => (wide / 2) * (1 - Math.abs(t) ** 2.6 * 0.82),
    low = (t) => 0.34 * Math.abs(t) ** 2.4,
    rows = 3,
    N = 24;
  const rim = (t) => low(t) + high + 0.16 * t * t;
  for (const s of [-1, 1]) {
    const strake = (row, t, q) => {
      const h = (row + q) / rows;
      return [s * (half(t) * (0.72 + 0.28 * h) + row * 0.011), low(t) + (high + 0.16 * t * t) * h, (t * long) / 2];
    };
    for (let row = 0; row < rows; row++) {
      for (const inside of [0, 1]) {
        const way = s > 0 === !inside ? 1 : -1,
          side = sheet(
            (u, v) => {
              const [x, y, z] = strake(row, way * (1 - 2 * u), v * 1.03);
              return [x - s * inside * 0.028, y, z];
            },
            N,
            1,
            long,
            0.18,
          );
        k.solid(side, { layer: 'planks', tint: inside ? INSIDE : TARRED[row], shift: shift(k) });
      }
      // tar in the seam, and the nails above it
      const seam = Array.from({ length: 15 }, (_, i) => {
        const [x, y, z] = strake(row, -0.98 + i * 0.14, 0.02);
        return [x + s * 0.004, y, z];
      });
      k.solid(tube(seam, 0.006, 5), TAR);
      for (let t = -0.9; t < 0.95; t += 0.15) {
        const [x, y, z] = strake(row, t, 0.2);
        k.solid(
          lathe(
            [
              [0, 0],
              [0.008, 0],
              [0.006, 0.004],
              [0, 0.006],
            ],
            6,
          ),
          IRON,
          x + s * 0.001,
          y,
          z,
          [0, 0, (-s * Math.PI) / 2],
        );
      }
    }
    const gunwale = Array.from({ length: 17 }, (_, i) => {
      const t = -1 + i / 8;
      return [s * (half(t) + 0.02), rim(t) + 0.02, (t * long) / 2];
    });
    k.solid(tube(gunwale, 0.026, 8), { layer: 'log', tint: 0xd8ccb4 });
  }
  const bottom = (share, y, way) =>
    sheet(
      (u, v) => {
        const t = 2 * v - 1;
        return [way * (u - 0.5) * 2 * half(t) * share, y + low(t), (t * long) / 2];
      },
      4,
      14,
      wide,
      long,
    );
  k.solid(bottom(0.76, floor, -1), { layer: 'planks', tint: 0xaca290 });
  k.solid(bottom(0.72, 0, 1), { layer: 'planks', tint: TARRED[0] });
  // the posts that close both ends
  for (const s of [-1, 1]) plank(k, 0.23, 0.68, 0.06, 0, low(1) - 0.02, (s * long) / 2, { tint: TARRED[1] });
  // ribs and thwarts
  for (let t = -0.75; t < 0.8; t += 0.25) {
    const rib = [-1, -0.9, -0.55, 0.55, 0.9, 1].map((q, i) => {
      const up = [1, 0.45, 0.06, 0.06, 0.45, 1][i];
      return [half(t) * q * (0.7 + 0.24 * up), low(t) + floor + (high - 0.05) * up, (t * long) / 2];
    });
    k.solid(tube(rib, 0.022, 7), { layer: 'log', tint: 0xb8a68a, shift: shift(k) });
  }
  for (const t of [-0.45, 0.1, 0.6]) plank(k, half(t) * 1.8, 0.035, 0.2, 0, high * 0.72 + low(t), (t * long) / 2, { tint: 0xd8ccb4 });
}

/** What lies in a boat that was used this morning: a pole, a bailer, a wet basket, a line. */
export function boatGear(k, { long = 4.4, floor = 0.05 } = {}) {
  const pole = [
    [-0.22, 0.4, -long * 0.42],
    [-0.12, 0.4, 0],
    [0.05, 0.47, long * 0.56],
  ];
  k.solid(
    tube(pole, (t) => 0.026 - 0.006 * t, 8),
    { layer: 'log', tint: 0xe4d2b2 },
  );
  const scoop = [
    [0.05, 0],
    [0.085, 0.03],
    [0.1, 0.09],
    [0.092, 0.09],
    [0.075, 0.035],
    [0, 0.015],
  ];
  k.solid(lathe(scoop, 16), { layer: 'planks', tint: 0xc4b294 }, 0.2, floor + 0.02, 0.75);
  basket(k, 0.05, floor + 0.02, -0.55, { r: 0.2, h: 0.18 });
  coil(k, 0, floor + 0.12, long * 0.33, { r: 0.13, turns: 5, thick: 0.011, loose: 0.12 });
}

/** The mender's workplace beside an upturned boat: trestle, new plank, adze, mallet, shavings and a pot of cold tar. */
export function boatyard(k) {
  for (const z of [-0.75, 0.75]) {
    for (const s of [-1, 1]) k.solid(rod([s * 0.3, -0.05, z], [s * 0.05, 0.56, z], 0.03, 7), { layer: 'log', shift: shift(k) });
    k.solid(rod([-0.32, 0.55, z], [0.32, 0.55, z], 0.035, 8), { layer: 'log', shift: shift(k) });
  }
  plank(k, 0.26, 0.035, 2.3, 0.02, 0.585, 0, { tint: 0xfff0d8 });
  // adze on the plank, mallet and a caulking iron on the ground
  k.solid(rod([-0.04, 0.64, 0.3], [0.2, 0.66, 0.86], 0.016, 8), { layer: 'log', tint: 0xe8d0a8 });
  k.solid(box(0.055, 0.02, 0.17, { bevel: 0.006 }), IRON, -0.06, 0.625, 0.27, 1.95);
  const head = [
    [0, 0],
    [0.05, 0],
    [0.056, 0.02],
    [0.056, 0.13],
    [0.05, 0.15],
    [0, 0.15],
  ];
  k.solid(lathe(head, 16), { layer: 'log', tint: 0xd0b088 }, 0.72, 0.055, 0.22, [0, 0.4, 1.57]);
  k.solid(rod([0.65, 0.055, 0.22], [0.78, 0.03, -0.14], 0.013, 7), { layer: 'log', tint: 0xe8d0a8 });
  k.solid(rod([0.88, 0.012, 0.1], [0.93, 0.012, 0.3], 0.008, 6), IRON);
  // tar, black and wrinkled, with its brush
  jar(k, -0.75, 0, 0.5, { h: 0.3, kind: 1 });
  k.solid(
    lathe(
      [
        [0.075, 0],
        [0.04, 0.004],
        [0, 0.002],
      ],
      14,
    ),
    TAR,
    -0.75,
    0.292,
    0.5,
  );
  k.solid(rod([-0.74, 0.25, 0.5], [-0.58, 0.52, 0.44], 0.011, 7), { layer: 'log' });
  for (let i = 0; i < 60; i++) {
    const a = k.rnd.next() * 6.3,
      r = 0.25 + 0.75 * k.rnd.next(),
      turn = k.rnd.next() * 6,
      curl = k.rnd.range(0.012, 0.024);
    const shaving = sheet(
      (u, v) => {
        const q = u * 4.6;
        return [Math.cos(q) * curl + u * 0.03, 0.004 + curl + Math.sin(q) * curl, (v - 0.5) * 0.022];
      },
      9,
      1,
      0.09,
      0.022,
    );
    k.cloth(shaving, { layer: 'planks', tint: 0xffe8c4, shift: shift(k) }, Math.cos(a) * r, 0, Math.sin(a) * r * 1.3, turn);
  }
  k.collideBox(0, 0, 0.7, 2.3);
}
