/** Small building blocks for making sound sample by sample. No browser features, so it also runs in Node and in a worker. */
export const RATE = 32000;
export const TAU = Math.PI * 2;

export function random(seed) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (a, b) => a + (b - a) * next();
  next.noise = () => next() * 2 - 1;
  next.pick = (list) => list[Math.floor(next() * list.length)];
  return next;
}

export const buffer = (seconds) => new Float32Array(Math.round(seconds * RATE));

/** Replaces every sample by fn(seconds, index). */
export function each(x, fn) {
  for (let i = 0; i < x.length; i++) x[i] = fn(i / RATE, i);
  return x;
}

/** Calls fn(seconds since `at`, share 0..1, index) for `length` seconds and adds what it returns. */
export function add(out, at, length, fn) {
  const first = Math.round(at * RATE),
    count = Math.min(Math.round(length * RATE), out.length - first);
  const all = length * RATE;
  for (let i = Math.max(0, -first); i < count; i++) out[first + i] += fn(i / RATE, i / all, first + i);
}

/** Two-pole filter whose frequency may change while running (state variable, stable at any speed). */
export function svf() {
  let a = 0,
    b = 0,
    k = 1,
    g = 0,
    h = 0,
    tunedTo = -1,
    tunedQ = -1;
  function tune(freq, q) {
    g = Math.tan((Math.PI * Math.min(freq, RATE * 0.45)) / RATE);
    k = 1 / q;
    h = 1 / (1 + g * (g + k));
    tunedTo = freq;
    tunedQ = q;
  }
  const out = {
    low: 0,
    band: 0,
    high: 0,
    run(x, freq, q = 0.7) {
      if (freq !== tunedTo || q !== tunedQ) tune(freq, q);
      const v3 = x - b,
        v1 = h * (a + g * v3),
        v2 = b + g * v1;
      a = 2 * v1 - a;
      b = 2 * v2 - b;
      out.low = v2;
      out.band = v1 * k;
      out.high = x - k * v1 - v2;
      return out;
    },
  };
  return out;
}

/** Noise that falls 3 dB per octave (Paul Kellet's filter). */
export function pink(rnd) {
  let b0 = 0,
    b1 = 0,
    b2 = 0;
  return () => {
    const w = rnd.noise();
    b0 = 0.99765 * b0 + w * 0.099046;
    b1 = 0.963 * b1 + w * 0.2965164;
    b2 = 0.57 * b2 + w * 1.0526913;
    return (b0 + b1 + b2 + w * 0.1848) * 0.22;
  };
}

/** A slowly wandering value between 0 and 1 that ends where it began, for loops. */
export function wander(rnd, seconds, parts = 5) {
  const waves = Array.from({ length: parts }, (_, i) => ({
    turns: i + 1 + Math.floor(rnd() * 2),
    phase: rnd() * TAU,
    size: 1 / (i + 1.5),
  }));
  const sum = waves.reduce((s, w) => s + w.size, 0);
  return (t) => {
    let v = 0;
    for (const w of waves) v += w.size * Math.sin((t / seconds) * TAU * w.turns + w.phase);
    return 0.5 + (0.5 * v) / sum;
  };
}

/** Adds struck or plucked resonances: modes are [frequency, level, seconds to fall by 60 dB]. */
export function ring(out, at, modes, attack = 0.001) {
  for (const [f, level, decay] of modes) {
    if (f > RATE * 0.45) continue;
    const w = TAU * f,
      fall = -6.91 / decay;
    add(out, at, decay * 1.15, (t) => Math.sin(w * t) * level * Math.exp(fall * t) * Math.min(1, t / attack));
  }
}

/** Adds a burst of filtered noise that starts at once and dies away; `fall` is the time to lose about two thirds. */
export function puff(out, rnd, at, { freq, q = 0.7, level = 1, fall = 0.01, kind = 'band', attack = 0.0005 }) {
  const filter = svf();
  add(out, at, fall * 7, (t) => filter.run(rnd.noise(), freq, q)[kind] * level * Math.exp(-t / fall) * Math.min(1, t / attack));
}

/** Makes the end run into the start without a click. The result is `overlap` seconds shorter. */
export function loop(x, overlap = 1) {
  const n = Math.round(overlap * RATE),
    out = x.slice(0, x.length - n);
  for (let i = 0; i < n; i++) out[i] = x[i] * Math.sqrt(i / n) + x[x.length - n + i] * Math.sqrt(1 - i / n);
  return out;
}

export function fade(x, seconds = 0.01, tail = seconds) {
  const head = Math.round(seconds * RATE),
    end = Math.round(tail * RATE);
  for (let i = 0; i < head; i++) x[i] *= i / head;
  for (let i = 0; i < end; i++) x[x.length - 1 - i] *= i / end;
  return x;
}

const peak = (x) => x.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
export function normal(x, to = 0.7) {
  const k = to / (peak(x) || 1);
  for (let i = 0; i < x.length; i++) x[i] *= k;
  return x;
}

/** Smooth pulse: 0 to 1 to 0 over the length, quick at the front when skew < 0.5. */
export function hump(k, skew = 0.5) {
  if (k <= 0 || k >= 1) return 0;
  const u = k < skew ? k / skew : (1 - k) / (1 - skew);
  return u * u * (3 - 2 * u);
}

/** Variations of one recipe, each made on demand. */
export const many = (count, make, seed) => Array.from({ length: count }, (_, i) => () => make(seed + i * 17));
