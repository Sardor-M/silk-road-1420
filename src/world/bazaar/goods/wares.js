import { box, curve, lathe, tube } from '../kit/shapes.js';
import { BOWL, CLAYS } from './food.js';

const VASES = [
  [
    [0.3, 0],
    [0.32, 0.03],
    [0.42, 0.2],
    [0.62, 0.45],
    [0.66, 0.62],
    [0.52, 0.76],
    [0.24, 0.85],
    [0.18, 0.92],
    [0.24, 1],
    [0.2, 1],
    [0.13, 0.9],
    [0, 0.86],
  ],
  [
    [0.28, 0],
    [0.3, 0.04],
    [0.52, 0.22],
    [0.58, 0.4],
    [0.4, 0.6],
    [0.2, 0.74],
    [0.17, 0.88],
    [0.27, 1],
    [0.24, 1],
    [0.13, 0.88],
    [0, 0.84],
  ],
  [
    [0.34, 0],
    [0.36, 0.03],
    [0.6, 0.3],
    [0.66, 0.55],
    [0.55, 0.8],
    [0.42, 0.88],
    [0.44, 0.98],
    [0.4, 1],
    [0.36, 0.9],
    [0, 0.8],
  ],
];

const PORCELAIN = { layer: 'porcelain' };

export function vase(k, x, y, z, { h = 0.34, kind } = {}) {
  const prof = VASES[kind ?? k.rnd.int(0, 2)].map(([r, q]) => [r * h * 0.55, q * h]);
  k.detail(lathe(prof, 18, { uv: 'unit', around: 1 }), PORCELAIN, x, y, z, k.rnd.next() * 6);
}

export function dish(k, x, y, z, { r = 0.16, lean = 0, turn = 0, style = PORCELAIN } = {}) {
  const prof = [
    [0, 0.012],
    [r * 0.52, 0.012],
    [r * 0.6, 0.0],
    [r * 0.64, 0.008],
    [r * 0.98, r * 0.24],
    [r, r * 0.27],
    [r * 0.95, r * 0.26],
    [r * 0.62, 0.028],
    [0, 0.022],
  ];
  const g = lathe(prof, 20, { uv: 'unit', around: 2 });
  for (let i = 0; i < g.uv.length / 2; i++) {
    const q = Math.hypot(g.p[i * 3], g.p[i * 3 + 2]) / r;
    g.uv[i * 2 + 1] = 0.06 + q * 0.92;
  }
  k.detail(g, style, x, y, z, [lean, turn, 0]);
}

export function cups(k, x, y, z, n = 3, style = PORCELAIN) {
  for (let i = 0; i < n; i++)
    k.detail(
      lathe(BOWL(0.062, 0.05), 11, { uv: 'unit', around: 1 }),
      style,
      x + k.rnd.around(0, 0.003),
      y + i * 0.021,
      z,
      k.rnd.next() * 6,
    );
}

export function jar(k, x, y, z, { h = 0.5, kind = 0, style, tilt = 0 } = {}) {
  const P = [
    [
      [0.18, 0],
      [0.24, 0.05],
      [0.42, 0.3],
      [0.46, 0.52],
      [0.36, 0.76],
      [0.2, 0.86],
      [0.19, 0.94],
      [0.25, 1],
      [0.21, 1],
      [0.15, 0.93],
      [0.14, 0.85],
      [0, 0.78],
    ],
    [
      [0.26, 0],
      [0.3, 0.04],
      [0.4, 0.3],
      [0.4, 0.6],
      [0.32, 0.8],
      [0.28, 0.86],
      [0.34, 0.97],
      [0.3, 1],
      [0.24, 0.88],
      [0.24, 0.8],
      [0, 0.7],
    ],
    [
      [0.12, 0],
      [0.2, 0.06],
      [0.36, 0.26],
      [0.38, 0.45],
      [0.28, 0.66],
      [0.13, 0.78],
      [0.11, 0.92],
      [0.16, 1],
      [0.12, 1],
      [0.08, 0.9],
      [0, 0.86],
    ],
  ][kind];
  k.detail(
    lathe(
      curve(
        P.map(([r, q]) => [r * h, q * h]),
        2,
      ),
      28,
      { wobble: 0.015, seed: k.rnd.range(0, 30) },
    ),
    style || { layer: 'clay', tint: k.rnd.pick(CLAYS), shift: [k.rnd.next(), k.rnd.next()] },
    x,
    y,
    z,
    [tilt, k.rnd.next() * 6, 0],
  );
  if (kind === 2)
    k.detail(
      tube(
        [
          [0, h * 0.86, h * 0.11],
          [0, h * 0.9, h * 0.26],
          [0, h * 0.74, h * 0.36],
          [0, h * 0.58, h * 0.3],
        ],
        0.03 * h,
        6,
      ),
      style || { layer: 'clay', tint: CLAYS[0] },
      x,
      y,
      z,
      k.rnd.next() * 6,
    );
}

const GLASS = [0x4aa890, 0x2f7fb0, 0xc98a2c, 0x7fc0a8, 0x8a4a86, 0xc9dcd0];

export function bottle(k, x, y, z, { h = 0.2, kind = k.rnd.int(0, 2) } = {}) {
  const P = [
    [
      [0.2, 0],
      [0.34, 0.06],
      [0.4, 0.28],
      [0.3, 0.46],
      [0.1, 0.56],
      [0.08, 0.86],
      [0.15, 1],
      [0.12, 1],
      [0, 0.94],
    ],
    [
      [0.24, 0],
      [0.26, 0.05],
      [0.24, 0.5],
      [0.1, 0.6],
      [0.08, 0.9],
      [0.13, 1],
      [0.1, 1],
      [0, 0.94],
    ],
    [
      [0.2, 0],
      [0.22, 0.03],
      [0.1, 0.12],
      [0.34, 0.36],
      [0.36, 0.55],
      [0.2, 0.72],
      [0.34, 1],
      [0.31, 1],
      [0.17, 0.74],
      [0, 0.7],
    ],
  ][kind];
  k.detail(
    lathe(
      P.map(([r, q]) => [r * h, q * h]),
      14,
    ),
    { layer: 'clay', tint: k.rnd.pick(GLASS), rough: 0.12, glow: 0.018 },
    x,
    y,
    z,
  );
}

export function papers(k, x, y, z, { w = 0.3, d = 0.22, h = 0.08, turn = 0, tint = 0xf2e8cc } = {}) {
  const n = Math.max(2, Math.round(h / 0.012));
  for (let i = 0; i < n; i++)
    k.detail(
      box(w, (h / n) * 0.94, d, { bevel: 0.002, skipBottom: true }),
      { layer: 'clay', tint: i % 5 === 4 ? k.rnd.pick([0xd8b888, 0xb8c8c0, 0xe0b8a0, 0xf8f0dc]) : tint, rough: 1.1 },
      x + k.rnd.around(0, 0.007),
      y + (i * h) / n,
      z + k.rnd.around(0, 0.007),
      turn + k.rnd.around(0, 0.05),
    );
}

export function book(k, x, y, z, { w = 0.2, d = 0.28, h = 0.045, turn = 0, tint } = {}) {
  tint ??= k.rnd.pick([0x6e2418, 0x2a3a2c, 0x4a2a1a, 0x24304a]);
  const leather = { layer: 'brocade', tint, rough: 1 };
  k.detail(box(w, 0.006, d, { bevel: 0.002 }), leather, x, y, z, turn);
  k.detail(box(w, 0.006, d, { bevel: 0.002 }), leather, x, y + h, z, turn);
  k.detail(box(w - 0.014, h - 0.006, d - 0.014, { bevel: 0.002 }), { layer: 'clay', tint: 0xeadfc0 }, x, y + 0.006, z, turn);
}
