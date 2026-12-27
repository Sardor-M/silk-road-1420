/** Square pictures of numbers that repeat at the edges: the height, tone and masks that surfaces are painted from. */
import { hash, perlin, clamp } from './noise.mjs';

export const S = 1024;
const wrap = (i) => i & (S - 1);

/** fn(u, v, index) for every pixel. */
export function field(fn) {
  const f = new Float32Array(S * S);
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) f[i] = fn((x + 0.5) / S, (y + 0.5) / S, i);
  return f;
}

/** Three box blurs in each direction come close to a Gaussian of this radius, in pixels. */
export function blur(source, rx, ry = rx) {
  let from = source,
    to = new Float32Array(S * S);
  const pass = (r, step, line) => {
    const out = to,
      w = 1 / (2 * r + 1);
    for (let l = 0; l < S; l++) {
      const start = l * line;
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += from[start + wrap(k) * step];
      for (let k = 0; k < S; k++) {
        out[start + k * step] = sum * w;
        sum += from[start + wrap(k + r + 1) * step] - from[start + wrap(k - r) * step];
      }
    }
    to = from === source ? new Float32Array(S * S) : from;
    from = out;
  };
  for (let n = 0; n < 3; n++) {
    if (rx >= 1) pass(Math.round(rx), 1, S);
    if (ry >= 1) pass(Math.round(ry), S, 1);
  }
  return from;
}

/** How far each point lies above (+) or below (-) its surroundings. Hollows hold dirt, high points wear pale. */
export function cavity(height, radius) {
  const low = blur(height, radius);
  return height.map((h, i) => h - low[i]);
}

/** White noise blurred to one grain size and brought to a spread of 1. Softer and less regular than lattice noise. */
export function grit(radius, seed, ry = radius) {
  const f = blur(
    field((_u, _v, i) => hash(i, seed, 71) - 0.5),
    radius,
    ry,
  );
  let sum = 0;
  for (const x of f) sum += x * x;
  const k = 1 / Math.sqrt(sum / f.length);
  return f.map((x) => x * k);
}

/**
 * Lays many short fibres on a surface: chopped straw, wool, scratches. Lengths and widths are in pixels.
 * Returns { rise: height of the fibre 0..1, tone: a random number per fibre, 0 where there is none }.
 */
export function fibres({ count, length, width, seed, angle = null, spread = Math.PI, bend = 0.4 }) {
  const rise = new Float32Array(S * S),
    tone = new Float32Array(S * S);
  for (let n = 0; n < count; n++) {
    const r = (k) => hash(n, k, seed);
    const long = length * (0.35 + 1.1 * r(1) ** 2),
      wide = width * (0.6 + 0.8 * r(2)),
      up = 0.45 + 0.55 * r(3);
    const dip = r(4),
      curve = ((r(5) - 0.5) * bend) / Math.max(1, long);
    let a = angle === null ? r(6) * Math.PI * 2 : angle + (r(6) - 0.5) * spread;
    let x = r(7) * S,
      y = r(8) * S;
    const reach = Math.ceil(wide + 1),
      stride = Math.max(0.5, wide * 0.4);
    for (let t = 0; t < long; t += stride) {
      // one end is often pressed under the surface
      const deep = up * clamp((1 - Math.abs((2 * t) / long - 1)) * 5) * (1 - (0.8 * dip * t) / long);
      for (let j = -reach; j <= reach; j++)
        for (let i = -reach; i <= reach; i++) {
          const px = Math.round(x) + i,
            py = Math.round(y) + j,
            d = Math.hypot(px - x, py - y) / wide;
          if (d >= 1) continue;
          const at = wrap(py) * S + wrap(px),
            h = deep * Math.sqrt(1 - d * d);
          if (h > rise[at]) {
            rise[at] = h;
            tone[at] = 0.2 + 0.8 * r(9);
          }
        }
      x += Math.cos(a) * stride;
      y += Math.sin(a) * stride;
      a += curve * stride;
    }
  }
  return { rise, tone };
}

/**
 * Thin cracks along the borders of warped cells, broken up by a mask. Returns the closeness to a crack: 1 on it,
 * 0 at `reach` pixels away. Cracks thin out toward their ends.
 */
export function crackle(cells, { n, reach, seed, warp = 0.03, broken = 0.1, jag = 0 }) {
  const bend = (u, v, at) =>
    warp * (perlin(u, v, n, n, at) * 0.7 + perlin(u, v, n * 4, n * 4, at + 1) * 0.35 + perlin(u, v, n * 13, n * 13, at + 2) * jag);
  const gap = field((u, v) => {
    const a = u + bend(u, v, seed + 1),
      b = v + bend(u, v, seed + 20);
    const { d1, d2 } = cells(a, b, n, n, seed, 0.95);
    return d2 - d1;
  });
  return field((u, v, i) => {
    const x = i & (S - 1),
      y = i - x,
      across = gap[y + wrap(x + 1)] - gap[y + wrap(x - 1)];
    const down = gap[wrap(y / S + 1) * S + x] - gap[wrap(y / S - 1) * S + x];
    const pixels = gap[i] / Math.max((0.5 / S) * n * 0.6, Math.hypot(across, down) / 2);
    const part = clamp((perlin(u, v, 4, 4, seed + 5) - broken) * 3.2);
    return clamp(Math.min(1 - pixels / reach, part));
  });
}
