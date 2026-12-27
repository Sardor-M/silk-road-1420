/** Repeatable random numbers and smooth noise, so that the city is the same on every visit. */
export function random(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.pick = (list) => list[Math.floor(next() * list.length)];
  return next;
}

const hash = (x, z, seed) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Smooth value noise, -1..1, one bump per unit. */
export function noise2(x, z, seed = 1) {
  const x0 = Math.floor(x),
    z0 = Math.floor(z);
  const u = x - x0,
    v = z - z0;
  const a = u * u * u * (u * (u * 6 - 15) + 10),
    b = v * v * v * (v * (v * 6 - 15) + 10);
  const top = hash(x0, z0, seed) * (1 - a) + hash(x0 + 1, z0, seed) * a;
  const low = hash(x0, z0 + 1, seed) * (1 - a) + hash(x0 + 1, z0 + 1, seed) * a;
  return (top * (1 - b) + low * b) * 2 - 1;
}

export function fbm(x, z, octaves = 4, seed = 1) {
  let sum = 0,
    amp = 0.5;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2(x, z, seed + i * 17);
    x = x * 2.03 + 11.3;
    z = z * 2.03 - 7.1;
    amp *= 0.5;
  }
  return sum;
}

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const lerp = (a, b, t) => a + (b - a) * t;
