/** Repeatable random numbers: the same bazaar every time. */
export function rng(seed) {
  let a = 0;
  for (const ch of String(seed)) a = Math.imul(a ^ ch.charCodeAt(0), 2654435761) >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next();
  next();
  return {
    next,
    range: (lo, hi) => lo + (hi - lo) * next(),
    around: (mid, spread) => mid + (next() * 2 - 1) * spread,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (p) => next() < p,
  };
}

const h3 = (x, y, z) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Smooth value noise in space, -1..1. */
export function noise3(x, y, z) {
  const X = Math.floor(x),
    Y = Math.floor(y),
    Z = Math.floor(z);
  const f = (t) => t * t * (3 - 2 * t),
    u = f(x - X),
    v = f(y - Y),
    w = f(z - Z);
  const m = (a, b, t) => a + (b - a) * t;
  return (
    m(
      m(m(h3(X, Y, Z), h3(X + 1, Y, Z), u), m(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v),
      m(m(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), m(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v),
      w,
    ) *
      2 -
    1
  );
}
