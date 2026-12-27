/** Small natural movements that the finds of every place are made of. Times in seconds, angles in radians. */
const { sin, max, min, floor, PI } = Math;
const clamp01 = (v) => max(0, min(1, v));
export const ease = (v) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};
export const hash = (n) => {
  const s = sin(n * 127.1 + 311.7) * 43758.5453;
  return s - floor(s);
};

/** 0..1..0, once in a while: `every` seconds on average, `long` seconds each. */
export function sometimes(t, every, long, seed = 0) {
  const n = floor(t / every),
    start = hash(n + seed) * (every - long),
    k = (t - n * every - start) / long;
  return k > 0 && k < 1 ? sin(k * PI) : 0;
}
/** Looks somewhere, stays, looks somewhere else, like a bird. */
export function glance(t, every, seed = 0, quick = 0.12) {
  const n = floor(t / every),
    k = ease((t - n * every) / quick);
  return (hash(n - 1 + seed) * (1 - k) + hash(n + seed) * k) * 2 - 1;
}
/** Short bursts of quick nods. */
export const peck = (t, seed = 0, every = 3.4) => {
  const p = (t + seed) % every;
  return p < 1.1 ? max(0, sin(p * 17)) : 0;
};
export const breathe = (part, t, rate, amount) => {
  const swell = amount * sin(t * rate);
  part.scale.set(1 + 0.4 * swell, 1 + swell, 1 + 0.4 * swell);
};
