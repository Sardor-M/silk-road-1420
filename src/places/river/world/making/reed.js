import { empty, quad, rod, sheet, tube } from '../../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../../world/bazaar/kit/joinery.js';
import { strands } from './workshop.js';

const TAU = Math.PI * 2;
const REED = [0xe0d0a4, 0xcdbc90, 0xeedfb6, 0xb8a882, 0xd8c89c, 0xc2b28a],
  CANES = [0xe2d3ac, 0xcfc098, 0xeaddb8];
export const lerp = (a, b, t) => a + (b - a) * t;
const between = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

/** One bundle of reeds tied round, from a to b. */
export function bundle(k, a, b, r, ties = 3) {
  const thin = (t) => r * (1 - 0.35 * t);
  k.solid(tube([a, between(a, b, 0.5), b], thin, 10), { layer: 'mat', tint: k.rnd.pick(CANES), shift: shift(k) });
  for (let i = 1; i <= ties; i++) {
    const t = i / (ties + 1);
    k.solid(rod(between(a, b, t), between(a, b, t + 0.025), thin(t) * 1.07, 9), { layer: 'wicker', tint: 0xc4a878 });
  }
}

/** Reed matting hung from (x, z) `a` to `b`, h0 high at one end and h1 at the other. */
export function matting(k, a, b, h0, h1, tint) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    nx = (b[1] - a[1]) / l,
    nz = (a[0] - b[0]) / l;
  const wall = sheet(
    (u, v) => {
      const wave = 0.02 * Math.sin(u * 11 + v * 3);
      return [lerp(a[0], b[0], u) + wave * nx, -0.05 + lerp(h0, h1, u) * v, lerp(a[1], b[1], u) + wave * nz];
    },
    10,
    4,
    l,
    1.6,
  );
  k.cloth(wall, { layer: 'mat', tint, shift: shift(k), sway: 0.02 });
}

/** Reeds standing side by side in front of the matting, uneven at the top and splayed at the foot. */
export function palisade(k, a, b, h0, h1) {
  const { rnd } = k,
    l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    dx = (b[0] - a[0]) / l,
    dz = (b[1] - a[1]) / l;
  for (let s = 0; s < l; s += 0.021) {
    const t = s / l,
      w = rnd.range(0.007, 0.014),
      h = lerp(h0, h1, t) + rnd.range(-0.12, 0.1),
      lean = rnd.around(0, 0.045);
    const off = rnd.range(0.025, 0.065),
      x = a[0] + dx * s + dz * off,
      z = a[1] + dz * s - dx * off,
      g = empty();
    const at = (along, y) => [x + dx * along, y, z + dz * along];
    quad(g, at(-w, -0.08), at(w, -0.08), at(w + lean, h), at(lean - w, h), [0, 0, w * 2, 0, w * 2, h, 0, h]);
    k.cloth(g, { layer: 'log', tint: rnd.pick(REED), shift: shift(k), sway: 0.01 });
  }
  for (const y of [0.42, 1.12]) {
    if (y > Math.min(h0, h1)) continue;
    const end = (p) => [p[0] + dz * 0.075, y + rnd.around(0, 0.03), p[1] - dx * 0.075];
    k.solid(rod(end(a), end(b), 0.022, 6), { layer: 'log', tint: 0xd8ccac, shift: shift(k) });
  }
}

/** One flat handful of thatch, lying on the slope. */
function handful(k, a, b) {
  const w = k.rnd.range(0.018, 0.042),
    q = between(a, b, k.rnd.range(0.8, 1.35)),
    g = empty();
  const side = ([x, y, z], d) => [x, y, z + d];
  quad(g, side(a, -w), side(a, w), side(q, w), side(q, -w), [0, 0, w * 2, 0, w * 2, 0.7, 0, 0.7]);
  k.cloth(g, { layer: 'log', tint: k.rnd.pick(REED), shift: shift(k), sway: 0.015 });
}

/** Both slopes of a thatched roof: a sheet that closes it, then rows of loose reed from the eaves up. */
export function thatch(k, { half, ridge, eaves, back, front, rows = 13 }) {
  for (const s of [-1, 1]) {
    const at = (t) => [lerp(s * half, 0, t), lerp(eaves, ridge, t) - 0.08 * Math.sin(t * Math.PI)];
    const under = sheet((u, v) => [...at(v), lerp(back, front, s > 0 ? 1 - u : u)], 12, 6, front - back, Math.hypot(half, ridge - eaves));
    k.cloth(under, { layer: 'mat', tint: 0xd8c092, shift: shift(k) });
    for (let row = 0; row < rows; row++) {
      const t = (row + 1.6) / (rows + 0.6),
        up = at(Math.min(1, t)),
        down = at(Math.max(-0.05, t - 0.2));
      for (let z = back; z < front; z += 0.058) {
        handful(k, [up[0], up[1] + 0.07, z], [down[0] + s * 0.05, down[1] + k.rnd.range(0.03, 0.12), z + k.rnd.around(0, 0.13)]);
      }
    }
  }
}

/** Cut reeds standing in sheaves against each other, ready for mats and roofs. */
export function sheaves(k, n = 5) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + k.rnd.around(0, 0.2),
      out = (r, h) => [Math.cos(a) * r, h, Math.sin(a) * r];
    const foot = out(0.5, 0),
      tip = out(-0.1, k.rnd.range(2, 2.6)),
      at = (t) => between(foot, tip, t);
    strands(k, foot, tip, 110, { width: 0.017, spread: 0.13, sway: 0.05 });
    k.solid(
      tube([at(0), at(0.45), at(0.9)], (t) => 0.1 - 0.05 * t, 8),
      { layer: 'mat', tint: 0xb8ab88, shift: shift(k) },
    );
    for (const t of [0.3, 0.62]) k.solid(rod(at(t), at(t + 0.018), 0.135 - 0.04 * t, 9), { layer: 'wicker', tint: 0xb49c70 });
  }
  k.collideCircle(0, 0, 0.55);
}

/** Bundles of reed laid flat in a pile, tips one way. */
export function reedPile(k, n = 7) {
  for (let i = 0; i < n; i++) {
    const row = i < 4 ? 0 : 1,
      x = row ? (i - 5) * 0.27 : (i - 1.5) * 0.27,
      y = 0.1 + row * 0.17,
      tip = [x + k.rnd.around(0, 0.1), y, 1.25];
    bundle(k, [x, y, -1.05], [x, y, 0.95], 0.12, 2);
    strands(k, [x, y, 0.6], tip, 26, { width: 0.014, spread: 0.1, sway: 0.03 });
  }
  k.collideBox(0, 0, 1.2, 2.2);
}
