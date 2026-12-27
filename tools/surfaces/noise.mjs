/** Tiling noise on a square image. All functions take u, v in 0..1 and repeat at the edges. */
export function hash(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2147483647 ^ 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const wrap = (i, n) => ((i % n) + n) % n;
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/** Gradient noise, about -1..1. fx and fy are whole numbers of cells across the tile. */
export function perlin(u, v, fx, fy = fx, seed = 0) {
  const x = u * fx,
    y = v * fy,
    xi = Math.floor(x),
    yi = Math.floor(y),
    xf = x - xi,
    yf = y - yi;
  const g = (ix, iy, dx, dy) => {
    const a = hash(wrap(ix, fx), wrap(iy, fy), seed) * 6.2831853;
    return Math.cos(a) * dx + Math.sin(a) * dy;
  };
  const s = fade(xf),
    t = fade(yf);
  const a = g(xi, yi, xf, yf),
    b = g(xi + 1, yi, xf - 1, yf),
    c = g(xi, yi + 1, xf, yf - 1),
    d = g(xi + 1, yi + 1, xf - 1, yf - 1);
  return (a + (b - a) * s + (c + (d - c) * s - a - (b - a) * s) * t) * 1.5;
}
export function fbm(u, v, fx, fy = fx, octaves = 4, seed = 0) {
  let sum = 0,
    amp = 0.5;
  for (let o = 0; o < octaves; o++) {
    sum += perlin(u, v, fx << o, fy << o, seed + o * 17) * amp;
    amp *= 0.5;
  }
  return sum;
}
/** Cells: distance to nearest and second nearest point, and a random number for the cell. */
export function cells(u, v, fx, fy = fx, seed = 0, jitter = 0.85) {
  const x = u * fx,
    y = v * fy,
    xi = Math.floor(x),
    yi = Math.floor(y);
  let d1 = 9,
    d2 = 9,
    id = 0,
    px = 0,
    py = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const cx = wrap(xi + i, fx),
        cy = wrap(yi + j, fy);
      const dx = xi + i + 0.5 + (hash(cx, cy, seed) - 0.5) * jitter - x,
        dy = yi + j + 0.5 + (hash(cx, cy, seed + 1) - 0.5) * jitter - y;
      const d = Math.hypot(dx, dy);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = hash(cx, cy, seed + 2);
        px = dx;
        py = dy;
      } else if (d < d2) d2 = d;
    }
  return { d1, d2, id, px, py };
}
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const step = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mix = (a, b, t) => a + (b - a) * t;
export const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
