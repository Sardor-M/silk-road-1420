/** What people and weather leave on walls, as shapes in white on black: one row of cells per four kinds. */
import { cells, clamp, fbm, hash, perlin, step } from './noise.mjs';

export const CELL = 512,
  ACROSS = 4;
const TAU = Math.PI * 2;

/** Distance from (x, y) to the line from a to b. */
function toLine(x, y, [ax, ay], [bx, by]) {
  const dx = bx - ax,
    dy = by - ay,
    t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
}
const speckle = (u, v, seed) => 0.5 + fbm(u, v, 40, 40, 3, seed) * 0.9;
/** Chalk only catches the high points of a rough wall. */
const chalk = (distance, width, u, v, seed) => step(width, width * 0.45, distance) * step(0.28, 0.62, speckle(u, v, seed));

/** Smoke from a lamp: black above the flame, thinning upward. v runs down. */
function soot(u, v) {
  const up = 0.93 - v,
    wave = perlin(u, v, 3, 3, 301) * 0.06,
    width = 0.05 + up * 0.3;
  const plume = Math.exp(-(((u - 0.5 + wave * up * 2) / width) ** 2) * 1.6);
  return plume * step(0, 0.09, up) * step(0.9, 0.12, up) * (0.86 + fbm(u, v, 9, 5, 4, 302) * 0.5);
}

/** Something thrown or spilled that ran down. */
function stain(u, v) {
  const r = Math.hypot(u - 0.5, (v - 0.32) * 1.15) + fbm(u, v, 5, 5, 4, 311) * 0.12;
  const pool = step(0.27, 0.2, r) * (0.55 + 0.45 * step(0.13, 0.235, r));
  let runs = 0;
  for (let n = 0; n < 9; n++) {
    const x = 0.3 + 0.4 * hash(n, 1, 312),
      long = 0.45 + 0.42 * hash(n, 2, 312),
      wide = 0.006 + 0.012 * hash(n, 3, 312);
    const off = Math.abs(u - x - perlin(u, v, 2, 6, 313 + n) * 0.012);
    runs = Math.max(runs, step(wide, wide * 0.4, off) * step(0.3, 0.36, v) * step(long, long - 0.05, v) * 0.75);
  }
  return Math.max(pool, runs) * (0.8 + fbm(u, v, 22, 22, 3, 314) * 0.5);
}

/** Cushions of moss that keep to the damp foot of a wall. */
function moss(u, v) {
  const patch = step(0.02, 0.34, fbm(u, v, 5, 5, 4, 321) + 0.34 - Math.hypot((u - 0.5) * 1.1, (v - 0.62) * 1.5) * 0.98);
  const tuft = cells(u, v, 46, 46, 322, 1);
  return patch * step(0.75, 0.2, tuft.d1) * (0.55 + 0.45 * tuft.id);
}

/** Loads and cart hubs rub along a wall at one height. */
function scrape(u, v) {
  let most = 0;
  for (let n = 0; n < 26; n++) {
    const y = 0.32 + 0.36 * hash(n, 1, 331) + (u - 0.5) * (hash(n, 2, 331) - 0.5) * 0.1 + perlin(u, v, 4, 2, 332) * 0.012;
    const from = 0.04 + 0.45 * hash(n, 3, 331),
      to = from + 0.15 + 0.4 * hash(n, 4, 331),
      wide = 0.0025 + 0.008 * hash(n, 5, 331) ** 2;
    most = Math.max(most, step(wide, 0, Math.abs(v - y)) * step(from, from + 0.05, u) * step(to, to - 0.09, u) * step(0.96, 0.85, u));
  }
  return most * step(0.2, 0.55, speckle(u, v, 333));
}

/** A palm pressed on the wall while the plaster was wet, or with flour on it. */
function hand(u, v) {
  const fingers = [
    [[0.38, 0.6], [0.27, 0.25], 0.036],
    [[0.45, 0.56], [0.42, 0.13], 0.039],
    [[0.54, 0.56], [0.57, 0.15], 0.038],
    [[0.62, 0.6], [0.71, 0.28], 0.031],
    [[0.4, 0.78], [0.15, 0.56], 0.042],
  ];
  const wobble = perlin(u, v, 9, 9, 341) * 0.007,
    blend = 0.012;
  let sum = Math.exp((0.125 - Math.hypot((u - 0.5) * 0.98, (v - 0.71) * 0.82)) / blend);
  for (const [a, b, r] of fingers) sum += Math.exp((r - toLine(u, v, a, b)) / blend);
  const inside = Math.log(sum) * blend - 0.008 + wobble;
  const press = 0.5 + 0.5 * step(0.1, 0.0, inside) + fbm(u, v, 8, 8, 3, 342) * 0.45;
  return step(-0.004, 0.01, inside) * press * step(0.2, 0.5, speckle(u, v, 343));
}

/** A shopkeeper's count: strokes in fives, the fifth one longer. */
function tally(u, v) {
  let most = 0;
  for (let n = 0; n < 17; n++) {
    const row = n < 10 ? 0 : 1,
      fifth = n % 5 === 4,
      lean = (hash(n, 1, 351) - 0.45) * 0.04;
    const x = 0.12 + Math.floor((n % 10) / 5) * 0.42 + (n % 5) * 0.066,
      y = 0.12 + row * 0.42 + hash(n, 2, 351) * 0.03;
    most = Math.max(most, chalk(toLine(u, v, [x + lean, y], [x - lean, y + (fifth ? 0.34 : 0.25)]), 0.012, u, v, 352));
  }
  return most;
}

/** A mason's construction of an eight-pointed star, with the compass circle left standing. */
function star(u, v) {
  const x = u - 0.5,
    y = v - 0.5,
    r = Math.hypot(x, y);
  let near = Math.abs(r - 0.4);
  for (const shift of [0, TAU / 8]) {
    const corner = (n) => [Math.cos(shift + (n * TAU) / 4) * 0.4, Math.sin(shift + (n * TAU) / 4) * 0.4];
    for (let n = 0; n < 4; n++) near = Math.min(near, toLine(x, y, corner(n), corner(n + 1)));
  }
  for (let n = 0; n < 4; n++) {
    const a = (n * TAU) / 8,
      tip = [Math.cos(a) * 0.46, Math.sin(a) * 0.46];
    near = Math.min(
      near,
      toLine(
        x,
        y,
        tip,
        tip.map((c) => -c),
      ) + 0.0035,
    );
  }
  return chalk(near, 0.0075, u, v, 361);
}

/** A settling crack that runs from top to bottom and forks. */
function crack(u, v) {
  const line = (seed) =>
    perlin(0.5, v, 3, 3, seed) * 0.1 + perlin(0.5, v, 13, 13, seed + 1) * 0.035 + perlin(0.5, v, 41, 41, seed + 2) * 0.012;
  const main = Math.abs(u - 0.5 - line(371)) / (0.0045 + 0.006 * (1 - v));
  const fork = v < 0.4 ? 9 : Math.abs(u - 0.5 - line(371) - (v - 0.4) * 0.42 - line(381) * (v - 0.4)) / (0.004 * (1.25 - v));
  return step(1.1, 0.5, Math.min(main, fork)) * step(0.02, 0.1, v) * step(0.98, 0.86, v);
}

/** In the order of MARKS in src/surfaces/decals.js. */
const KINDS = [soot, stain, moss, scrape, hand, tally, star, crack];

/** All kinds side by side. Every cell fades to nothing at its border, so that small mip levels do not leak. */
export function paintMarks() {
  const width = CELL * ACROSS,
    height = CELL * Math.ceil(KINDS.length / ACROSS),
    out = new Float32Array(width * height);
  KINDS.forEach((paint, n) => {
    const left = (n % ACROSS) * CELL,
      top = Math.floor(n / ACROSS) * CELL;
    for (let y = 0; y < CELL; y++)
      for (let x = 0; x < CELL; x++) {
        const u = (x + 0.5) / CELL,
          v = (y + 0.5) / CELL,
          border = Math.min(u, v, 1 - u, 1 - v);
        out[(top + y) * width + left + x] = clamp(paint(u, v)) * step(0.004, 0.03, border);
      }
  });
  return { width, height, out };
}
