import { hash, hex, clamp } from './noise.mjs';

/**
 * Carpets drawn knot by knot, after the small-pattern carpets in Timurid miniatures:
 * a repeating star field and a border of interlaced, letter-like bands.
 */
export function carpet({ field, motif, second, border, bright, dark, variant, seed }) {
  const W = 168,
    H = 268; // knots, for a carpet of about 1.5 x 2.4 m
  const px = new Array(W * H);
  const C = Object.fromEntries(Object.entries({ field, motif, second, border, bright, dark }).map(([k, v]) => [k, hex(v)]));
  const fieldAt = (x, y) => {
    if (variant === 0) {
      // eight-pointed stars and crosses
      const n = 24,
        a = (((x % n) + n) % n) - n / 2 + 0.5,
        b = (((y % n) + n) % n) - n / 2 + 0.5;
      const ax = Math.abs(a),
        ay = Math.abs(b),
        star = Math.min(Math.max(ax, ay), (ax + ay) * 0.7071);
      const odd = (Math.floor(x / n) + Math.floor(y / n)) & 1;
      if (star < 1.6) return C.bright;
      if (star < 3.6) return odd ? C.motif : C.second;
      if (star < 4.6) return C.dark;
      if (star < 7.4) return odd ? C.second : C.motif;
      if (star < 8.4) return C.bright;
      const cross = Math.min(Math.abs(12 - ax), Math.abs(12 - ay));
      if (ax + ay > 19 && ax + ay < 21) return C.motif;
      if (ax + ay >= 22) return C.bright;
      return cross < 1 && (x + y) % 4 < 2 ? C.motif : C.field;
    }
    const n = 30,
      row = Math.floor(y / 15),
      a = ((((x + (row & 1) * 15) % n) + n) % n) - 14.5,
      b = (((y % 15) + 15) % 15) - 7;
    const d = Math.abs(a) * 0.56 + Math.abs(b); // staggered lozenges with hooked edges
    const hook = Math.abs(a) > 6 && Math.abs(b) < 2.2 && Math.abs(a) % 4 < 2;
    if (d < 1.5) return C.bright;
    if (d < 3.2) return row % 3 ? C.motif : C.second;
    if (d < 4.2) return C.dark;
    if (d < 6.2) return row % 3 ? C.second : C.motif;
    if (hook) return C.bright;
    return d > 8.4 && d < 9.2 ? C.motif : C.field;
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const e = Math.min(x, y, W - 1 - x, H - 1 - y);
      const along = Math.min(x, W - 1 - x) < Math.min(y, H - 1 - y) ? y : x;
      let c;
      if (e < 2) c = C.dark;
      else if (e < 4) c = C.bright;
      else if (e < 8) c = ((along + e) >> 1) % 4 < 2 ? C.motif : C.second;
      else if (e < 9) c = C.dark;
      else if (e < 24) {
        // interlaced "kufic" band
        const k = e - 9,
          m = along % 20;
        const stem = (m > 1 && m < 4 && k > 1 && k < 13) || (m > 11 && m < 14 && k > 1 && k < 13);
        const tie = (k > 1 && k < 4 && m < 14) || (k > 6 && k < 9 && m > 11) || (k > 10 && k < 13 && (m > 11 || m < 4));
        const dot = Math.abs(m - 8) + Math.abs(k - 9) < 2.5;
        c = stem || tie ? C.bright : dot ? C.motif : C.border;
      } else if (e < 25) c = C.dark;
      else if (e < 28) c = along % 6 < 3 ? C.bright : C.motif;
      else if (e < 29) c = C.dark;
      else c = fieldAt(x - W / 2 + 600, y - H / 2 + 600);
      const band = 1 + (hash(0, y >> 2, seed) - 0.5) * 0.16; // dye lots change along the length
      const knot = 1 + (hash(x, y, seed) - 0.5) * 0.22;
      px[y * W + x] = c.map((q) => q * band * knot * 0.94);
    }
  return (u, v) => {
    const x = Math.floor(clamp(u, 0, 0.9999) * W),
      y = Math.floor(clamp(v, 0, 0.9999) * H);
    const fx = u * W - x - 0.5,
      fy = v * H - y - 0.5,
      root = clamp(0.5 - fy + (hash(x, y, 6) - 0.5) * 0.3);
    return { rgb: px[y * W + x], h: 0.72 - (fx * fx + fy * fy) * 0.9 + hash(x, y, 5) * 0.14, root };
  };
}
