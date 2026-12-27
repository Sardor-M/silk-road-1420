import { ball, curve, heap, lathe, tube, isFine } from '../kit/shapes.js';

const TAU = Math.PI * 2;

export const SPICES = {
  saffron: 0xb8330c,
  turmeric: 0xe09a12,
  cumin: 0x8a6a3a,
  sumac: 0x6e1524,
  pepper: 0x2f2823,
  coriander: 0xb99a5c,
  cinnamon: 0x8a4a22,
  ginger: 0xd9bf86,
  salt: 0xe6ddd0,
  henna: 0x66703a,
  madder: 0x9b2c1c,
  indigo: 0x1d2b5c,
  rose: 0xb0566a,
};

const FRUIT = {
  // tint, half width, half length, roughness
  almond: [0xb07a45, 0.0085, 0.014, 1],
  pistachio: [0xc9b98a, 0.008, 0.011, 0.9],
  raisin: [0x54241c, 0.007, 0.01, 0.7],
  goldraisin: [0xb98a34, 0.007, 0.01, 0.6],
  apricot: [0xd9741c, 0.017, 0.01, 0.75],
  walnut: [0xa07c50, 0.017, 0.017, 1],
  fig: [0x6b4a34, 0.018, 0.013, 0.9],
  date: [0x5a2c14, 0.01, 0.018, 0.5],
  mulberry: [0xd8cfae, 0.008, 0.012, 1],
};

/** Loose pieces over a heap, so that its edge is never smooth. */
function scatter(k, x, y, z, r, h, kind, count) {
  const [tint, a, b, rough] = FRUIT[kind],
    big = a > 0.012,
    piece = ball(a * 1.25, b * 1.25, big ? 6 : 4, big ? 4 : 3),
    fine = isFine();
  for (let i = 0; i < count; i++) {
    const t = Math.sqrt(k.rnd.next()) * 0.98,
      q = k.rnd.next() * TAU,
      up = h * (1 - t) ** 1.02 - b * 0.5;
    const turn = [k.rnd.range(0.6, 2.4), q, k.rnd.range(0, 3)],
      size = k.rnd.range(0.85, 1.15);
    if (fine)
      k.detail(piece, { layer: 'clay', tint, rough: rough * 0.8 }, x + Math.cos(q) * r * t, y + up, z + Math.sin(q) * r * t, turn, size);
  }
}

/** What fills a sack, bowl or tray: powder in a cone, or a heap of pieces. */
export function fill(k, x, y, z, r, what, { peak = 0.62, dense = 1 } = {}) {
  const powder = SPICES[what],
    shift = [k.rnd.next(), k.rnd.next()];
  if (powder !== undefined) k.detail(heap(r, r * peak, 14, 5, k.rnd.range(0, 50)), { layer: 'powder', tint: powder, shift }, x, y, z);
  else {
    const h = r * peak * 0.72,
      [tint, a] = FRUIT[what];
    k.detail(heap(r, h, 12, 4, k.rnd.range(0, 50)), { layer: 'lumpy', tint, shift }, x, y, z);
    scatter(k, x, y, z, r, h, what, Math.round((a > 0.012 ? 40 : 85) * dense * (r / 0.2) ** 1.4));
  }
}

export const BOWL = (r, h) => [
  [r * 0.4, 0],
  [r * 0.42, h * 0.1],
  [r * 0.72, h * 0.35],
  [r * 0.93, h * 0.75],
  [r, h],
  [r * 0.96, h * 1.01],
  [r * 0.86, h * 0.74],
  [r * 0.6, h * 0.4],
  [0, h * 0.3],
];

export function bowl(k, x, y, z, { r = 0.17, h = 0.09, style, what, peak } = {}) {
  k.detail(lathe(BOWL(r, h), 16), style || { layer: 'planks', tint: 0xe0b890, rough: 0.8 }, x, y, z);
  if (what) fill(k, x, y + h * 0.78, z, r * 0.9, what, { peak });
}

export const GLAZES = [
  { layer: 'clay', tint: 0x2f9aa0, rough: 0.28 },
  { layer: 'clay', tint: 0x1f6f8f, rough: 0.28 },
  { layer: 'clay', tint: 0xd8cdb2, rough: 0.3 },
  { layer: 'clay', tint: 0x3f7a4e, rough: 0.3 },
  { layer: 'clay', tint: 0x7a3d1e, rough: 0.35 },
];

export const CLAYS = [0xc98d62, 0xb67a50, 0xd3a27a, 0xa87252];

export function sack(k, x, y, z, { r = 0.25, h = 0.42, what = 'cumin' } = {}) {
  const s = k.rnd.range(0, 60),
    prof = [
      [r * 0.78, 0],
      [r * 1.02, h * 0.1],
      [r * 1.1, h * 0.36],
      [r * 1.02, h * 0.66],
      [r * 0.93, h * 0.88],
      [r * 1.02, h * 0.97],
      [r * 1.1, h * 0.93],
      [r * 1.09, h * 1.02],
      [r * 0.98, h * 1.07],
      [r * 0.9, h * 0.98],
      [r * 0.88, h * 0.88],
    ];
  k.detail(
    lathe(curve(prof, 2), 24, { wobble: 0.07, seed: s }),
    { layer: 'sack', tint: k.rnd.pick([0xffffff, 0xf0dcc0, 0xd8c8b0]), shift: [k.rnd.next(), k.rnd.next()] },
    x,
    y,
    z,
    k.rnd.next() * 6,
  );
  fill(k, x, y + h * 0.86, z, r * 0.95, what);
}

/** Closed sack lying or standing: caravan goods. */
export function bale(k, x, y, z, { r = 0.3, h = 0.8, turn = 0, tint = 0xffffff } = {}) {
  const prof = [
    [0, 0],
    [r * 0.7, 0.01],
    [r, h * 0.16],
    [r * 1.08, h * 0.45],
    [r * 0.98, h * 0.74],
    [r * 0.5, h * 0.88],
    [r * 0.18, h * 0.92],
    [r * 0.34, h],
    [r * 0.1, h * 0.99],
    [0, h * 0.96],
  ];
  k.detail(
    lathe(curve(prof, 2), 24, { wobble: 0.12, seed: k.rnd.range(0, 60) }),
    { layer: 'sack', tint, shift: [k.rnd.next(), k.rnd.next()] },
    x,
    y,
    z,
    turn,
  );
}

export function basket(k, x, y, z, { r = 0.24, h = 0.2, what, flare = 1.15, dense } = {}) {
  const prof = [
    [0, 0.005],
    [r * 0.82, 0],
    [r * 0.9, h * 0.3],
    [r * flare, h * 0.94],
    [r * flare * 1.04, h],
    [r * flare * 0.98, h * 1.04],
    [r * flare * 0.92, h * 0.96],
    [r * 0.84, h * 0.3],
    [0, h * 0.2],
  ];
  k.detail(
    lathe(curve(prof, 2), 26, { wobble: 0.025, seed: k.rnd.range(0, 50) }),
    { layer: 'wicker', tint: k.rnd.pick([0xffffff, 0xf0d0a8, 0xe0c8a0]) },
    x,
    y,
    z,
  );
  if (what) fill(k, x, y + h * 0.8, z, r * flare * 0.93, what, { peak: 0.5, dense });
}

export function lidBasket(k, x, y, z, { r = 0.2, h = 0.4 } = {}) {
  k.detail(
    lathe(
      [
        [0, 0],
        [r * 0.7, 0],
        [r, h * 0.3],
        [r * 1.04, h * 0.55],
        [r * 0.82, h * 0.78],
        [r * 0.86, h * 0.8],
        [r * 0.8, h * 0.86],
        [r * 0.3, h * 0.98],
        [r * 0.12, h],
        [r * 0.12, h * 1.05],
        [0, h * 1.06],
      ],
      18,
    ),
    { layer: 'wicker', tint: k.rnd.pick([0xffffff, 0xd8a878, 0xf0d8a0]) },
    x,
    y,
    z,
  );
}

export function melon(k, x, y, z, { r = 0.13, long = 1.35, tint } = {}) {
  const turn = [Math.PI / 2 + k.rnd.around(0, 0.3), k.rnd.next() * 6.3, 0];
  tint ??= k.rnd.pick([0xffffff, 0xf8f0c0, 0xd8e0a0, 0xfff0d0]);
  const m = k.within(x, y + r, z, turn);
  m.detail(ball(r, r * long, 12, 8, { uv: 'unit' }), { layer: 'melon', tint, shift: [k.rnd.next(), 0] }, 0, -r * long, 0);
  m.detail(
    tube(
      [
        [0, 0, 0],
        [0.006, 0.025, 0],
        [0.02, 0.05, 0.004],
      ],
      0.008,
      5,
    ),
    { layer: 'log', tint: 0xa8b070 },
    0,
    r * long - 0.004,
    0,
  );
}

/** Leathery, blotched and with a tall crown, so that nobody takes it for a tomato. cut: a half with its seeds up. */
export function pomegranate(k, x, y, z, { r = 0.05, cut = false } = {}) {
  const skin = {
    layer: 'lumpy',
    tint: k.rnd.pick([0xa8483a, 0xb8603c, 0xc07848, 0x983c34, 0xc89060]),
    rough: 0.7,
    shift: [k.rnd.next(), k.rnd.next()],
  };
  if (cut) {
    k.detail(
      lathe(
        [
          [0, 0],
          [r * 0.7, r * 0.2],
          [r, r * 0.95],
          [r * 0.9, r],
        ],
        10,
      ),
      skin,
      x,
      y,
      z,
    );
    k.detail(
      lathe(
        [
          [r * 0.93, 0],
          [r * 0.8, 0.002],
          [0, 0.003],
        ],
        10,
      ),
      { layer: 'clay', tint: 0xeedcae },
      x,
      y + r * 0.97,
      z,
    );
    for (let i = 0; i < 16; i++) {
      const q = i * 2.4,
        t = r * 0.74 * Math.sqrt((i + 0.5) / 16);
      k.detail(
        ball(r * 0.13, r * 0.13, 5, 3),
        { layer: 'clay', tint: 0x8a1020, rough: 0.25 },
        x + Math.cos(q) * t,
        y + r * 0.95,
        z + Math.sin(q) * t,
      );
    }
    return;
  }
  const m = k.within(x, y + r * 0.96, z, [k.rnd.around(0, 1), k.rnd.next() * 6, k.rnd.around(0, 1)]);
  m.detail(ball(r, r * 0.93, 8, 6), skin, 0, -r * 0.93, 0);
  m.detail(
    lathe(
      [
        [r * 0.3, 0],
        [r * 0.24, r * 0.25],
        [r * 0.5, r * 0.72],
        [r * 0.28, r * 0.4],
        [0, r * 0.2],
      ],
      6,
    ),
    { layer: 'clay', tint: 0xb88048 },
    0,
    r * 0.8,
    0,
  );
}

export function bread(k, x, y, z, { r = 0.15, tilt = 0, turn = 0 } = {}) {
  const h = 0.042,
    prof = [
      [0, 0],
      [r * 0.9, 0],
      [r, h * 0.45],
      [r * 0.95, h * 0.9],
      [r * 0.82, h],
      [r * 0.66, h * 0.72],
      [r * 0.55, h * 0.4],
      [0, h * 0.36],
    ];
  const g = lathe(prof, 18);
  for (let i = 0; i < g.uv.length / 2; i++) {
    g.uv[i * 2] = 0.5 + (g.p[i * 3] / r) * 0.5;
    g.uv[i * 2 + 1] = 0.5 + (g.p[i * 3 + 2] / r) * 0.5;
  }
  k.detail(g, { layer: 'crust', tint: k.rnd.pick([0xffffff, 0xfff0dc, 0xf0dcc4]), rough: 0.8 }, x, y, z, [tilt, turn, 0]);
}

const STRUNG = {
  garlic: [0xeee6d6, 0.03, 1.1],
  onion: [0xb98a52, 0.036, 0.95],
  fig: [0x8f7354, 0.034, 0.42],
  apricot: [0xd08a3c, 0.03, 0.45],
};

/** Strings of garlic, onions or dried fruit. Pale, brown or flat pieces only: a red string would look like chillies. */
export function garland(k, x, y, z, { h = 0.8, what = 'garlic' } = {}) {
  const [tint, r, tall] = STRUNG[what],
    flat = tall < 0.6,
    step = flat ? r * 1.05 : r * 1.25,
    n = Math.floor(h / step),
    piece = ball(r, r * tall, 7, 4);
  k.detail(
    tube(
      [
        [0, 0, 0],
        [0, -h, 0],
      ],
      0.006,
      4,
    ),
    { layer: 'sack' },
    x,
    y,
    z,
  );
  for (let i = 0; i < n; i++) {
    const q = i * 2.4,
      off = flat ? r * 0.12 : r * 0.9;
    k.detail(
      piece,
      { layer: flat ? 'lumpy' : 'clay', tint, rough: 0.9 },
      x + Math.cos(q) * off,
      y - 0.06 - i * step - r,
      z + Math.sin(q) * off,
      [k.rnd.around(0, 0.25), q, 0],
    );
  }
}

export function herbs(k, x, y, z, { h = 0.35, tint = 0x7a7a48 } = {}) {
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4,
      s = 0.02 + 0.014 * (i % 4);
    k.detail(
      tube(
        [
          [0, 0, 0],
          [Math.cos(a) * s * 0.5, -h * 0.4, Math.sin(a) * s * 0.5],
          [Math.cos(a) * s * 1.7, -h * k.rnd.range(0.8, 1.05), Math.sin(a) * s * 1.7],
        ],
        (t) => 0.002 + 0.006 * t,
        3,
      ),
      { layer: 'sack', tint: k.rnd.pick([tint, 0x8a8450, 0x94785a]) },
      x,
      y,
      z,
    );
  }
}
