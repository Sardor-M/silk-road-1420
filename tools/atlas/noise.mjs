/** A steady random number 0..1 for a cell of an endless grid. */
export function hash(x, y, seed = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const soft = (t) => t * t * (3 - 2 * t);

function value(x, y, seed) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    u = soft(x - ix),
    v = soft(y - iy);
  const top = hash(ix, iy, seed) * (1 - u) + hash(ix + 1, iy, seed) * u;
  const low = hash(ix, iy + 1, seed) * (1 - u) + hash(ix + 1, iy + 1, seed) * u;
  return top * (1 - v) + low * v;
}

/** Layered noise, 0..1 with a middle of 0.5. x and y are in units of the largest patches. */
export function fractal(x, y, seed, octaves = 5) {
  let sum = 0,
    size = 0.5,
    norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += value(x, y, seed + i) * size;
    norm += size;
    size *= 0.5;
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 9.7;
  }
  return sum / norm;
}

/** The nearest two of one jittered point per cell: { near, gap, id }. `gap` is 0 on the line between two cells. */
export function cells(x, y, seed) {
  const ix = Math.floor(x),
    iy = Math.floor(y);
  let first = 9,
    second = 9,
    id = 0;
  for (let b = -1; b <= 1; b++) {
    for (let a = -1; a <= 1; a++) {
      const cx = ix + a,
        cy = iy + b;
      const d = Math.hypot(cx + 0.15 + hash(cx, cy, seed) * 0.7 - x, cy + 0.15 + hash(cx, cy, seed + 1) * 0.7 - y);
      if (d < first) {
        second = first;
        first = d;
        id = hash(cx, cy, seed + 2);
      } else if (d < second) second = d;
    }
  }
  return { near: first, gap: second - first, id };
}
