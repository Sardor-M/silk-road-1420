import { ball, curve, tube } from '../kit/shapes.js';

const LEAF = {
  p: [0, 0, 0, 0.5, 0.1, 0.25, 0.36, 0, 0.62, 0, 0.12, 1, -0.36, 0, 0.62, -0.5, 0.1, 0.25],
  n: Array(6).fill([0, 1, 0]).flat(),
  uv: [0.5, 0, 1, 0.3, 0.9, 0.6, 0.5, 1, 0.1, 0.6, 0, 0.3].map((q) => q * 0.1),
  i: [0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 5, 4],
};

/** People brush a climbing stem bare as high as they reach. */
const HEADROOM = 2.3;

/** Grape vine along a line of points: a twisting stem and leaves that move and let light through. */
export function vine(k, pts, { leaves = 260, spread = 0.45, size = 0.15 } = {}) {
  const line = curve(pts, 4),
    last = line.length - 1;
  k.solid(
    tube(line, (t) => 0.03 - 0.018 * t, 7),
    { layer: 'log', tint: 0xa89880 },
    0,
    0,
    0,
  );
  const bare = line.findIndex((p) => p[1] > HEADROOM),
    climbs = bare >= 0,
    leafy = climbs ? bare / last : 0;
  const point = (t) => {
    const i = Math.min(last - 1, Math.floor(t * last)),
      f = t * last - i;
    return line[i].map((v, j) => v + (line[i + 1][j] - v) * f);
  };
  for (let i = 0; i < leaves; i++) {
    const t = leafy + (1 - leafy) * Math.sqrt(k.rnd.next()),
      at = point(t),
      s = spread * (0.35 + 0.65 * t);
    const style = { layer: 'cloth', tint: k.rnd.pick([0x4f7a2c, 0x638a34, 0x3f6a2a, 0x7a9440, 0x9a8a38]), rough: 0.7, sway: 0.55 };
    // most leaves sit close to the stem, so that none seems to float
    const away = (reach) => k.rnd.around(0, 1) ** 3 * reach;
    const [x, y, z] = [at[0] + away(s), at[1] - 0.05 + away(s * 0.6), at[2] + away(s)];
    const turn = [k.rnd.around(0.7, 0.8), k.rnd.next() * 6.3, k.rnd.around(0, 0.5)];
    k.cloth(LEAF, style, x, climbs ? Math.max(y, HEADROOM) : y, z, turn, size * k.rnd.range(0.7, 1.25));
  }
  for (let i = 0; i < leaves / 45; i++) {
    const at = point(leafy + (1 - leafy) * (0.25 + 0.7 * k.rnd.next()));
    grapes(k, at[0] + k.rnd.around(0, 0.05), at[1], at[2] + k.rnd.around(0, 0.05));
  }
}

/** A bunch hanging by its stalk from y. */
function grapes(k, x, y, z) {
  k.detail(
    tube(
      [
        [0, 0.02, 0],
        [0.012, -0.05, 0.006],
        [0, -0.17, 0],
        [0, -0.33, 0],
      ],
      0.0035,
      4,
    ),
    { layer: 'log', tint: 0x9a9a58 },
    x,
    y,
    z,
  );
  for (let j = 0; j < 22; j++) {
    const h = j / 22,
      a = j * 2.4,
      r = 0.036 * (1 - h) + 0.006;
    const [dx, dz] = [k.rnd.around(Math.cos(a) * r, 0.006), k.rnd.around(Math.sin(a) * r, 0.006)];
    k.detail(ball(0.014, 0.015, 7, 5), { layer: 'clay', tint: 0x4a2a4c, rough: 0.5 }, x + dx, y - 0.12 - h * 0.2, z + dz);
  }
}
