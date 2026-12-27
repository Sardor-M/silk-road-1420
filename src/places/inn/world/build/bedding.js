import { noise3 } from '../../../../world/bazaar/kit/random.js';
import { STYLES } from '../../../../surfaces/styles.js';
import { box, lathe, sheet, tube } from './parts.js';

const { PI, abs, sin, cos, max } = Math;
const COVERS = [
  { layer: 'ikat', tint: 0xffffff },
  { layer: 'stripes', tint: 0xf0d8c0 },
  { layer: 'ikat', tint: 0xc8d8e8 },
  { layer: 'stripes', tint: 0xd8b8a8 },
  { layer: 'cloth', tint: 0x7a3a2c },
  { layer: 'cloth', tint: 0x35506a },
];
const cover = (k) => ({ ...k.rnd.pick(COVERS), shift: [k.rnd.next(), k.rnd.next()] });

/** Rug lying on y, a little uneven as rugs on trodden ground are. */
export function rug(k, x, y, z, { w = 1.5, d = 2.4, turn = 0, layer = 'carpetA' } = {}) {
  const seed = k.rnd.next() * 40;
  const point = (u, v) => {
    const px = (u - 0.5) * w,
      pz = (0.5 - v) * d;
    return [px, 0.016 + 0.012 * noise3(px * 1.6 + seed, 0, pz * 1.6), pz];
  };
  k.cloth(sheet(point, 12, 14), { layer }, x, y, z, turn);
}

/** Cotton quilt to sit or lie on, stitched across in ribs. */
export function mattress(k, x, y, z, { w = 0.72, d = 1.8, h = 0.07, turn = 0 } = {}) {
  const ribs = Math.round(d / 0.13);
  const point = (u, v) => {
    const a = u * 2 - 1,
      edge = max(0, 1 - abs(a) ** 7) * max(0, 1 - abs(v * 2 - 1) ** 16);
    return [(a * w) / 2, h * (0.72 + 0.28 * abs(sin(v * ribs * PI))) * edge ** 0.4 + 0.004, (0.5 - v) * d];
  };
  k.solid(sheet(point, 12, ribs * 4, w, d), cover(k), x, y, z, turn);
}

/** Round cushion lying along x. */
export function bolster(k, x, y, z, { len = 0.7, r = 0.11, turn = 0 } = {}) {
  const profile = [
    [0, 0],
    [r * 0.7, 0.015],
    [r, 0.07],
    [r * 1.02, len / 2],
    [r, len - 0.07],
    [r * 0.7, len - 0.015],
    [0, len],
  ];
  const m = k.within(x, y + r * 0.94, z, turn);
  m.solid(lathe(profile, 18), cover(k), -len / 2, 0, 0, [0, 0, -PI / 2]);
}

/** Quilts folded and piled up for the day. */
export function quiltPile(k, x, y, z, { count = 6, w = 0.95, d = 0.5, turn = 0 } = {}) {
  const m = k.within(x, y, z, turn);
  let top = 0;
  for (let i = 0; i < count; i++) {
    const h = k.rnd.range(0.075, 0.12),
      wide = w * k.rnd.range(0.9, 1.04),
      deep = d * k.rnd.range(0.9, 1.05);
    const point = (u, v) => {
      const a = v * 2 * PI,
        c = cos(a),
        s = sin(a),
        sag = 0.012 * sin(u * 9 + i * 2);
      return [(u - 0.5) * wide, h / 2 + Math.sign(s) * abs(s) ** 0.5 * h * 0.5 + sag, Math.sign(c) * abs(c) ** 0.35 * deep * 0.5];
    };
    m.solid(sheet(point, 10, 18, wide, 1.2), cover(k), k.rnd.around(0, 0.02), top, k.rnd.around(0, 0.02), k.rnd.around(0, 0.05));
    for (const s of [-1, 1]) m.solid(box(0.012, h * 0.8, deep * 0.9, { bevel: 0.004 }), cover(k), s * wide * 0.495, top + h * 0.1, 0);
    top += h * 0.94;
  }
  return top;
}

/** Heights of a body lying on its side, from the head to the feet, and how far it bends out at the knees. */
const BODY = [
  [0, 0.17, 0],
  [0.1, 0.21, 0],
  [0.17, 0.16, 0],
  [0.26, 0.33, 0],
  [0.4, 0.25, 0.02],
  [0.52, 0.31, 0.05],
  [0.68, 0.23, 0.17],
  [0.8, 0.2, 0.1],
  [0.94, 0.17, 0],
  [1, 0.12, 0],
];
function along(t, column) {
  let i = 1;
  while (i < BODY.length - 1 && BODY[i][0] < t) i++;
  const a = BODY[i - 1],
    b = BODY[i],
    q = Math.min(1, max(0, (t - a[0]) / (b[0] - a[0])));
  return a[column] + (b[column] - a[column]) * (0.5 - 0.5 * cos(q * PI));
}

/** Somebody asleep under a quilt pulled over the ears. The head lies toward -z. */
export function sleeper(k, x, y, z, { turn = 0, boots = true } = {}) {
  const m = k.within(x, y, z, turn),
    side = k.rnd.chance(0.5) ? 1 : -1,
    seed = k.rnd.next() * 50,
    long = k.rnd.range(1.6, 1.78);
  mattress(m, 0, 0, 0.02, { w: 0.86, d: long + 0.25 });
  const point = (u, v) => {
    const t = v * 1.02 - 0.01,
      a = u * 2 - 1,
      bend = along(t, 2) * side,
      px = a * 0.47;
    const from = (px - bend) / (0.27 + 0.05 * sin(t * 9 + seed)),
      dome = max(0, 1 - abs(from) ** 2.1) ** 0.75;
    const folds = 0.022 * noise3(px * 7 + seed, t * 9, 2) + 0.012 * sin(px * 26 + t * 14 + seed) * (1 - dome);
    return [px, 0.075 + along(t, 1) * dome + folds * (0.4 + dome), (0.5 - (1 - t)) * long];
  };
  m.solid(
    sheet((u, v) => point(1 - u, v), 26, 44, 0.95, long),
    cover(k),
  );
  // a cap and the cushion under it are all that shows of the sleeper
  bolster(m, 0, 0.02, -long / 2 - 0.05, { len: 0.52, r: 0.09 });
  m.solid(
    lathe(
      [
        [0.098, 0],
        [0.1, 0.05],
        [0.075, 0.085],
        [0, 0.1],
      ],
      18,
    ),
    cover(k),
    0.02 * side,
    0.16,
    -long / 2 + 0.05,
    [-PI / 2 - 0.25, 0, 0],
  );
  if (boots) for (const s of [0, 1]) boot(m, 0.62 + s * 0.13, 0, long / 2 - 0.2 + s * 0.05, { turn: k.rnd.around(0.1, 0.25) });
}

/** Soft leather boot, standing. */
export function boot(k, x, y, z, { turn = 0 } = {}) {
  const m = k.within(x, y, z, turn),
    hide = { ...STYLES.leather, tint: 0xb8784c };
  m.detail(
    lathe(
      [
        [0.05, 0],
        [0.052, 0.06],
        [0.046, 0.16],
        [0.058, 0.29],
        [0.054, 0.29],
        [0.042, 0.16],
        [0, 0.1],
      ],
      14,
    ),
    hide,
    0,
    0,
    0,
  );
  const foot = (u, v) => {
    const a = u * PI,
      t = v,
      r = 0.046 * (1 - 0.35 * t ** 3) * max(0.05, 1 - t ** 9);
    return [cos(a) * r, sin(a) * (0.085 - 0.05 * t) * max(0.1, 1 - t ** 8) + 0.03 * t ** 6, -0.03 + t * 0.2];
  };
  m.detail(sheet(foot, 10, 8, 0.15, 0.2), hide);
}

/** Rope hung in a slack curve from a to b. */
export function rope(k, a, b, { sag = 0.12, r = 0.009, fine = true } = {}) {
  const pts = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    return a.map((v, axis) => v + (b[axis] - v) * t - (axis === 1 ? sag * 4 * t * (1 - t) : 0));
  });
  k[fine ? 'detail' : 'solid'](tube(pts, r, 5), STYLES.rope);
}
