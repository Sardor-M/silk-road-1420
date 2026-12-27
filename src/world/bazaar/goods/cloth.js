import { box, lathe, panel, pole, sheet, tube, isFine } from '../kit/shapes.js';

const TAU = Math.PI * 2;

const CLOTHS = [
  () => ({ layer: 'ikat' }),
  () => ({ layer: 'stripes' }),
  () => ({ layer: 'brocade', tint: 0xc23a44 }),
  () => ({ layer: 'brocade', tint: 0x2c6e86 }),
  () => ({ layer: 'cloth', tint: 0xb5262e, rough: 0.6 }),
  () => ({ layer: 'cloth', tint: 0x1f4f8a, rough: 0.6 }),
  () => ({ layer: 'cloth', tint: 0xd9a02c, rough: 0.6 }),
  () => ({ layer: 'cloth', tint: 0x3f7f5a, rough: 0.6 }),
  () => ({ layer: 'cloth', tint: 0x7a2a5c, rough: 0.6 }),
  () => ({ layer: 'brocade', tint: 0xe0c070 }),
  () => ({ layer: 'cloth', tint: 0xe8dcc4, rough: 0.7 }),
];

/** Rolls are never plain yellow or red-yellow: from the saddle those look like maize, which came later. */
const ROLLED = CLOTHS.filter((_, i) => ![2, 4, 6, 9].includes(i));

export const someCloth = (k) => ({ ...k.rnd.pick(CLOTHS)(), shift: [k.rnd.next(), k.rnd.next()] });

/** Cloth on a wooden roller lying along x: square ends, the rolled edge showing, and a loose flap. */
export function bolt(k, x, y, z, { r = 0.065, len = 0.7, turn = 0 } = {}) {
  const style = { ...k.rnd.pick(ROLLED)(), shift: [k.rnd.next(), k.rnd.next()] },
    m = k.within(x, y + r, z, [0, turn, Math.PI / 2]);
  m.detail(
    lathe(
      [
        [r, 0],
        [r, len],
      ],
      14,
    ),
    style,
    0,
    -len / 2,
    0,
  );
  for (const s of [-1, 1]) {
    m.detail(
      lathe(
        [
          [r, 0],
          [0, 0.0005],
        ],
        14,
      ),
      { ...style, layer: 'cloth', tint: 0xcdbb98 },
      0,
      (s * len) / 2,
      0,
      s > 0 ? 0 : [Math.PI, 0, 0],
    );
    if (isFine())
      for (const q of [0.45, 0.72])
        m.detail(
          lathe(
            [
              [r * q, 0],
              [r * (q + 0.07), 0.002],
              [r * (q + 0.13), 0],
            ],
            12,
          ),
          { layer: 'cloth', tint: 0x6a5238 },
          0,
          s * (len / 2 + 0.001),
          0,
          s > 0 ? 0 : [Math.PI, 0, 0],
        );
  }
  m.detail(pole(0.013, 0.013, len + 0.09, 6), { layer: 'log' }, 0, -len / 2 - 0.045, 0);
  k.within(x, y, z, turn).detail(
    sheet((u, v) => [(u - 0.5) * (len - 0.03), r * 2 * (1 - v) + 0.004, r * (0.25 + 0.85 * Math.sin(v * 2.1))], 2, 5, len, 0.2),
    style,
    0,
    0,
    0,
  );
}

/** Folded cloth: a soft block whose front shows the folds. */
export function folded(k, x, y, z, { w = 0.42, d = 0.32, h = 0.05, style, turn = 0 } = {}) {
  style ||= someCloth(k);
  const layers = Math.max(1, Math.round(h / 0.017)),
    t = h / layers;
  for (let i = 0; i < layers; i++)
    k.detail(
      box(w - 0.008 * (i % 2), t * 0.97, d - 0.01 * ((i + 1) % 2), { bevel: t * 0.42, skipBottom: true }),
      style,
      x,
      y + i * t,
      z,
      turn,
    );
}

export function pileOfCloth(k, x, y, z, count, opt = {}) {
  let at = y;
  for (let i = 0; i < count; i++) {
    const h = k.rnd.range(0.035, 0.07);
    folded(k, x + k.rnd.around(0, 0.012), at, z + k.rnd.around(0, 0.012), { h, turn: k.rnd.around(0, 0.05), ...opt });
    at += h;
  }
  return at;
}

/** Length of cloth hanging from a bar at y, in soft folds. */
export function drape(k, x, y, z, { w = 0.7, h = 1.5, folds = 4, deep = 0.045, style, turn = 0, sway = 0.7 } = {}) {
  style ||= someCloth(k);
  const a = k.rnd.next() * 6,
    open = k.rnd.range(0.86, 1);
  const fn = (u, v) => [
    (u - 0.5) * w * (1 - (1 - open) * Math.sin(v * 2)),
    -v * h,
    Math.sin(u * folds * TAU + a) * deep * (0.25 + 0.75 * v) + Math.sin(u * 5 + a + v * 2) * deep * 0.5,
  ];
  k.cloth(sheet(fn, folds * 6, 5, w * 1.15, h), { ...style, sway: (px, py) => Math.min(1, -py / 1.4) * sway }, x, y, z, turn);
}

export function carpet(k, x, y, z, { w = 1.4, h = 2.2, which, turn = 0, tint = 0xffffff, sway = 0.12 } = {}) {
  which ||= k.rnd.pick(['carpetA', 'carpetB']);
  const a = k.rnd.next() * 6;
  k.cloth(
    sheet((u, v) => [(u - 0.5) * w, -v * h, Math.sin(u * 3 + a) * 0.02 + Math.sin(v * 4 + a) * 0.015], 6, 8),
    { layer: which, tint, sway: (px, py) => (-py / 2.2) * sway },
    x,
    y,
    z,
    turn,
  );
  for (const end of [0.02, -h])
    for (let i = 0; i < 26; i++)
      k.detail(
        panel(0.022, 0.07),
        { layer: 'cloth', tint: 0xe6dcc6 },
        x + Math.cos(turn) * (i / 25 - 0.5) * (w - 0.05),
        y + end - 0.05,
        z - Math.sin(turn) * (i / 25 - 0.5) * (w - 0.05),
        turn,
      );
}

export function carpetRoll(k, x, y, z, { r = 0.13, len = 1.3, turn = 0, stand = false, which } = {}) {
  which ||= k.rnd.pick(['carpetA', 'carpetB']);
  const m = stand ? k.within(x, y, z, [0.1, turn, 0]) : k.within(x, y + r, z, [0, turn, Math.PI / 2]),
    y0 = stand ? 0 : -len / 2;
  const spiral = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40,
      q = t * TAU * 3.2;
    spiral.push([Math.cos(q) * r * (0.12 + 0.86 * t), 0, Math.sin(q) * r * (0.12 + 0.86 * t)]);
  }
  m.detail(
    lathe(
      [
        [r * 0.96, 0],
        [r, 0.02],
        [r, len - 0.02],
        [r * 0.96, len],
      ],
      18,
      { uv: 'unit' },
    ),
    { layer: which, shift: [0, 0] },
    0,
    y0,
    0,
  );
  for (const e of [y0 + 0.004, y0 + len - 0.004]) {
    m.detail(
      lathe(
        [
          [r * 0.95, 0],
          [0, 0.0005],
        ],
        14,
      ),
      { layer: 'cloth', tint: 0x5a2420 },
      0,
      e,
      0,
      e > y0 + 0.1 ? 0 : [Math.PI, 0, 0],
    );
    m.detail(tube(spiral, 0.006, 4), { layer: 'cloth', tint: 0xb08a68 }, 0, e, 0);
  }
}
