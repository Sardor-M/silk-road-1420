import { ball, box, heap, lathe, pole, rod, sheet } from '../../../world/bazaar/kit/shapes.js';
import { plank, shift } from '../../../world/bazaar/kit/joinery.js';
import { SPICES } from '../../../world/bazaar/goods/pieces.js';

const GREY = { layer: 'log', tint: 0xcfc4b4 };

export function ladder(k, x, z, h, { lean = 0.55, w = 0.42 } = {}) {
  const at = (t) => [x, h * t, z + lean * (1 - t)];
  for (const s of [-1, 1]) k.solid(rod([x + (s * w) / 2, 0, z + lean], [x + ((s * w) / 2) * 0.86, h, z], 0.032, 6), GREY);
  for (let y = 0.3; y < h - 0.1; y += 0.33) {
    const p = at(y / h);
    k.detail(rod([x - w / 2, p[1], p[2]], [x + w / 2, p[1] + k.rnd.around(0, 0.02), p[2]], 0.02, 5), GREY);
  }
}
/** Round cakes of dung and straw, slapped on a sunny wall to dry for fuel. */
export function dungCakes(k, x, y, z, w, h, mud = 0xffffff) {
  // they are pressed on a patch of smooth plaster, which bulges a little out of the rough wall
  const swell = (t) => 1 - Math.abs(2 * t - 1) ** 14;
  k.solid(
    sheet((u, v) => [x + (u - 0.5) * (w + 0.5), y - 0.3 + v * (h + 0.4), z - 0.14 + 0.2 * swell(u) * swell(v)], 14, 10, w + 0.5, h + 0.4),
    { layer: 'mud', tint: mud, shift: shift(k) },
  );
  const shapes = [3, 11, 24, 37].map((seed) =>
    lathe(
      [
        [0.1, -0.05],
        [0.1, 0.018],
        [0.085, 0.042],
        [0.045, 0.05],
        [0, 0.048],
      ],
      16,
      { wobble: 0.12, seed },
    ),
  );
  for (let j = 0, rows = Math.floor(h / 0.24); j < rows; j++)
    for (let i = 0, n = Math.floor(w / 0.25); i < n; i++)
      if (k.rnd.chance(0.82))
        k.detail(
          k.rnd.pick(shapes),
          { layer: 'lumpy', tint: k.rnd.pick([0x7a6248, 0x8c7252, 0x6a523c]), shift: shift(k) },
          x + (i - n / 2 + (j % 2) * 0.5) * 0.25 + k.rnd.around(0, 0.025),
          y + j * 0.24 + k.rnd.around(0, 0.02),
          z + 0.06,
          [Math.PI / 2, 0, 0],
          k.rnd.range(0.9, 1.08),
        );
}
export function firewood(k, x, z, w = 1.3, h = 0.8) {
  for (let y = 0.06; y < h; y += 0.1)
    for (let q = -w / 2; q < w / 2; q += 0.115)
      if (k.rnd.chance(0.93)) {
        const l = k.rnd.range(0.26, 0.36),
          a = x + q + k.rnd.around(0, 0.03),
          b = k.rnd.around(0, 0.05);
        k.detail(rod([a, y, z - 0.3], [a + b, y + k.rnd.around(0, 0.02), z + l], k.rnd.range(0.032, 0.056), 6), {
          layer: 'log',
          tint: k.rnd.pick([0xc8a880, 0xe0c498, 0xa88a60]),
          shift: shift(k),
        });
      }
  k.site.collideBox(k.f, x, z, w, 0.7);
}
const QUILTS = [
  { layer: 'stripes' },
  { layer: 'ikat' },
  { layer: 'cloth', tint: 0xa8382e },
  { layer: 'cloth', tint: 0x4a6272 },
  { layer: 'stripes', tint: 0xd8c0a0 },
  { layer: 'cloth', tint: 0xc89034 },
];
/** Bedding hung over a wall to air in the sun. */
export function quilt(k, x, h, z, { w = 1.0, front = 1.15, d = 0.5 } = {}) {
  const a = k.rnd.next() * 6,
    back = 0.4,
    style = { ...k.rnd.pick(QUILTS), shift: shift(k) },
    long = front + back + d;
  k.cloth(
    sheet(
      (u, v) => {
        const s = v * long,
          wave = Math.sin(u * 7 + a) * 0.02,
          X = x + (u - 0.5) * w;
        return s < back
          ? [X, h + 0.09 - back + s, z - d - 0.08]
          : s < back + d
            ? [X, h + 0.09 + 0.12 * Math.sin(((s - back) / d) * Math.PI), z - d - 0.08 + ((s - back) / d) * (d + 0.2)]
            : [X + (s - back - d) * 0.03, h + 0.09 - (s - back - d), z + 0.12 + wave + 0.02 * Math.sin((s - d) * 5)];
      },
      10,
      22,
      w,
      long,
    ),
    { ...style, sway: (px, py) => Math.max(0, h - py) * 0.12 },
  );
}
/** Wide wooden platform for sitting in the shade of a yard. */
export function platform(k, x, z, turn = 0, { w = 2.3, d = 1.9 } = {}) {
  const m = k.within(x, 0, z, turn);
  for (const a of [-1, 1]) for (const b of [-1, 1]) m.solid(pole(0.06, 0.05, 0.85, 7), GREY, a * (w / 2 - 0.08), 0, b * (d / 2 - 0.08));
  plank(m, w, 0.08, d, 0, 0.42, 0, { tint: 0xd8c4a4 });
  for (const b of [-1, 1]) m.solid(rod([-w / 2, 0.8, b * (d / 2 - 0.08)], [w / 2, 0.8, b * (d / 2 - 0.08)], 0.028, 6), GREY);
  for (let i = 0; i < 3; i++)
    m.solid(box(w * 0.94, 0.05, d / 3 - 0.03, { bevel: 0.02 }), { ...k.rnd.pick(QUILTS), shift: shift(k) }, 0, 0.5, ((i - 1) * d) / 3);
  m.collideBox(0, 0, w, d);
}
/** A vine over poles, given to site.vines in world metres. area: x0, x1, z0, z1 in the kit's own frame; stems: [x, z]. */
export function trellis(k, { x0, x1, z0, z1, y, stems, seed = 5, ...look }) {
  const at = (x, z) => {
    const p = k.f.point(x, 0, z);
    return [p.x, p.z];
  };
  k.site.vines.push({
    roof: [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
    ].map((p) => at(...p)),
    height: () => y,
    seed,
    stems: stems.map((p) => {
      const [x, z] = at(...p);
      return [x, z, k.site.heightAt(x, z)];
    }),
    ...look,
  });
}
/** Clay oven with a black mouth. */
export function oven(k, x, z, turn = 0) {
  const m = k.within(x, 0, z, turn);
  m.solid(
    lathe(
      [
        [0.62, 0],
        [0.64, 0.4],
        [0.58, 0.75],
        [0.42, 1.0],
        [0.2, 1.12],
        [0, 1.14],
      ],
      18,
      { wobble: 0.05 },
    ),
    { layer: 'mud', tint: 0xe8d4bc },
  );
  m.solid(ball(0.2, 0.17, 12, 8), { layer: 'clay', tint: 0x15100c, rough: 1.6 }, 0, 0.45, 0.47);
}

/** Grains use the bazaar's spice heaps: the same powders under other names. */
export const GRAIN = ['ginger', 'coriander', 'salt', 'cumin', 'ginger', 'coriander'];
/** Loose heap on a mat, with a wooden measure stuck in it. */
export function grainHeap(k, x, y, z, r, what) {
  k.solid(box(r * 2.3, 0.012, r * 2.2, { bevel: 0.003 }), { layer: 'mat', shift: shift(k) }, x, y, z, k.rnd.around(0, 0.2));
  k.solid(heap(r, r * 0.52, 24, 8, k.rnd.range(0, 40)), { layer: 'powder', tint: SPICES[what], shift: shift(k) }, x, y + 0.01, z);
  k.detail(
    lathe(
      [
        [0, 0.01],
        [0.1, 0],
        [0.105, 0.16],
        [0.09, 0.16],
        [0.085, 0.03],
        [0, 0.03],
      ],
      12,
    ),
    { layer: 'planks', tint: 0xd8b48c },
    x + r * 0.3,
    y + r * 0.34,
    z + r * 0.35,
    [0.7, 0.4, 0.3],
  );
}
