/** Small drawing helpers of the opening. */
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const smooth = (x) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

const parts = new Map();
const rgb = (c) => {
  let v = parts.get(c);
  if (!v) {
    v =
      c[0] === '#'
        ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
        : c
            .match(/[\d.]+/g)
            .slice(0, 3)
            .map(Number);
    if (c[0] === '#') parts.set(c, v);
  }
  return v;
};
/** A colour between two others, k from 0 to 1. */
export const mix = (a, b, k) => {
  const p = rgb(a),
    q = rgb(b),
    s = clamp(k, 0, 1);
  return `rgb(${p.map((v, i) => (v + (q[i] - v) * s).toFixed(1)).join(',')})`;
};
export const tint = (c, alpha) => `rgba(${rgb(c).join(',')},${clamp(alpha, 0, 1).toFixed(4)})`;

/** Small repeatable random source. */
export function random(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
const spot = (i, seed) => {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** A soft line of hills between 0 and 1. */
export function noise(x, seed, octaves) {
  let sum = 0,
    size = 0.5,
    all = 0;
  for (let o = 0; o < octaves; o++) {
    const i = Math.floor(x),
      f = x - i,
      k = f * f * (3 - 2 * f),
      a = spot(i, seed + o),
      b = spot(i + 1, seed + o);
    sum += (a + (b - a) * k) * size;
    all += size;
    size *= 0.42;
    x = x * 2.3 + 7.7;
  }
  return sum / all;
}

/** A canvas that is never shown itself. */
export function layer(w, h, draw) {
  const c = typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), {}) : new OffscreenCanvas(1, 1);
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  draw?.(c.getContext('2d'));
  return c;
}

export const trace = (g, points) => {
  g.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) g.lineTo(...points[i]);
  g.closePath();
};
/** Strokes the first `amount` (0..1) of a closed outline and returns where it stops. */
export function partial(g, points, amount) {
  const n = points.length,
    end = clamp(amount, 0, 1) * n;
  let head = points[0];
  g.beginPath();
  g.moveTo(...head);
  for (let i = 0; i < end; i++) {
    const a = points[i],
      b = points[(i + 1) % n],
      k = Math.min(1, end - i);
    head = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    g.lineTo(...head);
  }
  if (amount >= 1) g.closePath();
  if (end > 0) g.stroke();
  return head;
}
