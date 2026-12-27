/**
 * What five metres of old mud wall have been through, as four smooth fields. The site cuts them at a level, so
 * edges stay sharp however close the eye comes.
 *   flakes   plaster falls off where this is high
 *   cracks   1 on the line of a crack, 0 a few centimetres away
 *   repairs  0.5 on the edge of a patch of newer plaster
 *   rain     dark runs below roofs and spouts
 */
import { hash, perlin, fbm, cells, clamp, step } from './noise.mjs';
import { field, blur, grit, crackle } from './field.mjs';

function flakes() {
  const chip = grit(3, 201),
    bite = grit(9, 202);
  const f = field((u, v, i) => {
    const a = u + bite[i] * 0.002,
      b = v + bite[i] * 0.002;
    const c = cells(a, b, 15, 15, 203, 1); // plaster breaks along lines, in plates
    return 0.5 + fbm(a, b, 4, 4, 4, 204) * 1.15 + (c.id - 0.5) * 0.16 + step(0.02, 0.16, c.d2 - c.d1) * 0.03 + chip[i] * 0.005;
  });
  return blur(f, 1).map((x) => clamp(x));
}

function cracks() {
  const main = crackle(cells, { n: 4, reach: 10, seed: 211, warp: 0.055, broken: -0.02, jag: 0.16 });
  const branch = crackle(cells, { n: 9, reach: 8, seed: 212, warp: 0.035, broken: 0.14, jag: 0.12 });
  const fine = crackle(cells, { n: 26, reach: 5.5, seed: 213, warp: 0.014, broken: 0.24 });
  return field((_u, _v, i) => Math.max(main[i], branch[i] * 0.95, fine[i] * 0.88));
}

function repairs() {
  const edge = grit(12, 221),
    rough = grit(3, 222);
  const patches = Array.from({ length: 9 }, (_, n) => ({
    x: hash(n, 1, 223),
    y: hash(n, 2, 223),
    w: 0.035 + 0.075 * hash(n, 3, 223),
    h: 0.03 + 0.06 * hash(n, 4, 223),
    turn: (hash(n, 5, 223) - 0.5) * 1.2,
  }));
  const near = (d) => d - Math.round(d);
  return field((u, v, i) => {
    let best = 1;
    for (const { x, y, w, h, turn } of patches) {
      const dx = near(u - x),
        dy = near(v - y),
        a = dx * Math.cos(turn) + dy * Math.sin(turn),
        b = dy * Math.cos(turn) - dx * Math.sin(turn);
      best = Math.min(
        best,
        (Math.hypot(a / w, b / h) ** 1.6 + Math.max(Math.abs(a) / w, Math.abs(b) / h)) * 0.5 * Math.min(w, h) - Math.min(w, h),
      );
    }
    return clamp(0.5 - best * 8 + edge[i] * 0.03 + rough[i] * 0.008);
  });
}

function rain() {
  const thin = grit(2.2, 231, 90),
    wide = grit(9, 232, 150);
  return field((u, v, i) => clamp(0.32 + thin[i] * 0.13 + wide[i] * 0.2 + perlin(u, v, 6, 3, 233) * 0.25));
}

export const PAINT_WEAR = { flakes, cracks, repairs, rain };
