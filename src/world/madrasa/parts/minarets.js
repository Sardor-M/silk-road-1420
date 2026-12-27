import { muqarnasTier, ring, turned } from '../kit/turned.js';
import { MINARET as M } from '../plan.js';

const LEVEL = {
  marble: 3.4,
  script: 3.55,
  shaft: 5.95,
  neck: 26.4,
  neckTop: 28.9,
  writing: 29.15,
  writingTop: 30.45,
  flare: 30.85,
  top: M.height,
};
const radius = (y) => M.baseRadius + (M.topRadius - M.baseRadius) * (y / 31);
const taper = (y0, y1, n = 2) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const y = y0 + ((y1 - y0) * i) / n;
    return [radius(y), y];
  });
const bead = (y, h, out) => [
  [radius(y), y],
  [radius(y) + out, y + h * 0.25],
  [radius(y) + out, y + h * 0.75],
  [radius(y + h), y + h],
];

/** Corner minaret, 33 m, flaring into four rings of tiled niches. */
export function buildMinaret(b, x, z, { fine = true } = {}) {
  const segments = fine ? 72 : 40,
    L = LEVEL,
    o = { segments };
  turned(
    b,
    'marble',
    x,
    z,
    [
      [3.02, 0],
      [3.02, 0.55],
      [2.86, 0.7],
      [2.86, 0.78],
      [radius(1) + 0.17, 0.95],
      [radius(3) + 0.17, L.marble - 0.35],
      [radius(3) + 0.3, L.marble - 0.22],
      [radius(3) + 0.3, L.marble - 0.06],
      [radius(3.4), L.marble],
    ],
    { ...o, repeats: 5 },
  );
  turned(b, 'mosaic_border', x, z, bead(L.marble, 0.15, 0.05), { ...o, repeats: 30 });
  turned(b, 'kufic_band', x, z, taper(L.script, L.shaft - 0.2), { ...o, repeats: 4, bandHeight: true });
  turned(b, 'turquoise_glaze', x, z, bead(L.shaft - 0.2, 0.2, 0.06), { ...o, repeats: 12 });
  turned(b, 'bannai_lozenge', x, z, taper(L.shaft, L.neck, 24), { ...o, repeats: 4 });
  turned(b, 'turquoise_glaze', x, z, bead(L.neck, 0.18, 0.06), { ...o, repeats: 9 });
  turned(b, 'kufic_band', x, z, taper(L.neck + 0.18, L.neckTop), { ...o, repeats: 3, bandHeight: true });
  turned(b, 'turquoise_glaze', x, z, bead(L.neckTop, 0.25, 0.07), { ...o, repeats: 9 });
  turned(b, 'inscription_band', x, z, taper(L.writing, L.writingTop), { ...o, repeats: 2, bandHeight: true });
  turned(b, 'mosaic_border', x, z, bead(L.writingTop, 0.4, 0.05), { ...o, repeats: 24 });

  // capital: each ring leans further out than the last
  const r = [radius(L.flare) + 0.02, 1.98, 2.24, 2.5, 2.74],
    y = [L.flare, 31.4, 31.95, 32.42, 32.8];
  const detail = fine ? { across: 8, up: 6 } : { across: 4, up: 3 };
  for (let i = 0; i < 4; i++) muqarnasTier(b, 'muqarnas', x, z, r[i], r[i + 1], y[i], y[i + 1], 26, i % 2 === 1, detail);
  turned(
    b,
    'turquoise_glaze',
    x,
    z,
    [
      [2.74, 32.8],
      [2.84, 32.83],
      [2.84, 32.97],
      [2.76, L.top],
    ],
    { ...o, repeats: 14 },
  );
  ring(b, 'brick_roof', x, z, 0, 2.76, L.top, true, o);
}
