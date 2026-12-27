import { mudBox, tube } from '../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../world/bazaar/kit/joinery.js';

/** A stuffed bundle: a block whose edges and corners are pressed round. */
function bundle(w, h, d, cell) {
  const g = mudBox(w, h, d, cell),
    soft = 0.62;
  for (let i = 0; i < g.p.length; i += 3) {
    const x = (g.p[i] / w) * 2,
      y = (g.p[i + 1] / h) * 2 - 1,
      z = (g.p[i + 2] / d) * 2,
      X = x * Math.sqrt(1 - (y * y) / 2 - (z * z) / 2 + (y * y * z * z) / 3),
      Y = y * Math.sqrt(1 - (x * x) / 2 - (z * z) / 2 + (x * x * z * z) / 3),
      Z = z * Math.sqrt(1 - (x * x) / 2 - (y * y) / 2 + (x * x * y * y) / 3);
    g.p[i] = (x + (X - x) * soft) * w * 0.53;
    g.p[i + 1] = ((y + (Y - y) * soft + 1) * h) / 2;
    g.p[i + 2] = (z + (Z - z) * soft) * d * 0.53;
    const n = [g.n[i] + X * 0.9, g.n[i + 1] + Y * 0.9, g.n[i + 2] + Z * 0.9],
      l = Math.hypot(...n);
    for (let q = 0; q < 3; q++) g.n[i + q] = n[q] / l;
  }
  return g;
}
/** One caravan load: a cloth-wrapped bundle tied with rope. */
export function load(k, x, y, z, turn = 0) {
  const r = k.rnd,
    m = k.within(x, y, z, turn),
    style = r.pick([
      { layer: 'sack' },
      { layer: 'sack', tint: 0xe0c8a4 },
      { layer: 'stripes', tint: 0xe8d4b8 },
      { layer: 'cloth', tint: 0x9a5a3c },
      { layer: 'sack', tint: 0xf4e4c8 },
      { layer: 'cloth', tint: 0xb89a6c },
    ]);
  m.detail(bundle(0.98, 0.56, 0.74, 0.15), { ...style, warp: 0.05, shift: shift(k) });
  for (const q of [-0.24, 0.24])
    m.detail(
      tube(
        [
          [q, 0.25, 0.362],
          [q, 0.52, 0.33],
          [q, 0.525, -0.33],
          [q, 0.25, -0.362],
          [q, 0.0, -0.33],
          [q, 0, 0.33],
          [q, 0.25, 0.362],
        ],
        0.012,
        5,
      ),
      { layer: 'sack', tint: 0x8a6a44 },
    );
  m.detail(
    tube(
      [
        [-0.48, 0.27, 0],
        [-0.44, 0.52, 0],
        [0, 0.535, 0],
        [0.44, 0.52, 0],
        [0.48, 0.27, 0],
      ],
      0.012,
      5,
    ),
    { layer: 'sack', tint: 0x8a6a44 },
  );
}
