/**
 * Bannai: patterns made by laying glazed brick ends among plain buff bricks. Every pattern here is a grid of
 * square modules one course high (6 cm). Runs of plain modules are then laid as real long bricks.
 */
import { Slab, C, polygon, rect } from './kit.js';
import { spandrel } from './floral.js';

const MODULE = 0.06;
const BUFFS = ['#cfac7f', '#c9a272', '#d6b68b', '#c2976a', '#d2ab79', '#cba67c'];
const GLAZE = { t: C.turquoise, n: C.navy, p: C.plum, w: C.white, s: C.sky };
const mod = (a, n) => ((a % n) + n) % n;

/** `at(x, y)` gives the module's letter: b buff, t turquoise, n navy, p plum, w white. */
export function layBricks(slab, cols, rows, at, { x0 = 0, y0 = 0, w = slab.metres[0], h = slab.metres[1], seed = 11 } = {}) {
  const cw = w / cols,
    ch = h / rows,
    gap = 0.0042;
  slab.layer(seed, (s, rnd) => {
    for (let y = 0; y < rows; y++) {
      const phase = (y % 2) * 2 + Math.floor(rnd() * 2);
      const cell = (x) => at(slab.wrap ? mod(x, cols) : x, y);
      const breaks = (x) => cell(x) !== cell(x - 1) || (cell(x) === 'b' && mod(mod(x, cols) + phase, 4) === 0);
      // a repeating wall starts each course at a real joint, so that bricks bond across the edge of the repeat
      let first = 0;
      if (slab.wrap) while (first < cols && !breaks(first)) first++;
      for (let x = first; x < first + cols;) {
        const kind = cell(x),
          most = kind === 'b' ? 4 : 2;
        let end = x + 1;
        while (end < first + cols && !breaks(end) && end - x < most) end++;
        const jog = () => (rnd() - 0.5) * 0.0016;
        const l = x0 + x * cw + gap + jog(),
          r = x0 + end * cw - gap + jog(),
          t = y0 + y * ch + gap + jog(),
          b = y0 + (y + 1) * ch - gap + jog();
        const chip = rnd() < 0.025 ? 0.007 + rnd() * 0.006 : 0;
        const path = polygon(
          chip
            ? [
                [l + chip, t],
                [r, t],
                [r, b],
                [l, b],
                [l, t + chip * 0.8],
              ]
            : [
                [l, t],
                [r, t],
                [r, b],
                [l, b],
              ],
        );
        if (kind === 'b')
          s.piece(path, { color: rnd.pick(BUFFS), glaze: 0, rough: 0.86, joint: 0, vary: 0.2, lean: 0.2, h: 0.85 + rnd() * 0.15 });
        else
          s.piece(path, {
            color: kind === 'n' && rnd() < 0.16 ? C.plum : kind === 't' && rnd() < 0.07 ? C.sky : GLAZE[kind],
            joint: 0,
            vary: 0.17,
            lean: 0.5,
            rough: 0.17,
          });
        x = end;
      }
    }
  });
}

/** Distance from a module to the nearest pattern line. Slanted lines are shifted so that they lay as an even stair. */
function toLines(segments, period, stair = 0.35) {
  const prepared = segments.map(([ax, ay, bx, by]) => {
    const dx = bx - ax,
      dy = by - ay,
      len = Math.hypot(dx, dy);
    return { ax, ay, ux: dx / len, uy: dy / len, len, slant: dx && dy ? stair : 0 };
  });
  const shifts = period ? [-1, 0, 1] : [0];
  return (x, y) => {
    let best = 99;
    for (const i of shifts)
      for (const j of shifts)
        for (const s of prepared) {
          const px = x + (period ? i * period[0] : 0) - s.ax,
            py = y + (period ? j * period[1] : 0) - s.ay;
          const along = px * s.ux + py * s.uy,
            off = px * s.uy - py * s.ux,
            over = Math.max(0, -along - 0.3, along - s.len - 0.3);
          const d = Math.hypot(off * (s.uy * s.ux < 0 ? -1 : 1) - s.slant, over);
          if (d < best) best = d;
        }
    return best;
  };
}

/** Turquoise lines running round each field at even spacing, with buff gates cut through them like a maze. */
const mazeFill = (d, x, y, { from = 1.2, step = 2.83, on = 1.45, gate = 17 } = {}) => {
  const k = (d - from) / step,
    ring = Math.floor(k);
  if (k < 0 || (k - ring) * step >= on) return 'b';
  const along = ring % 2 ? x + y : x - y;
  return mod(along + ring * 5, gate) < 2 ? 'b' : 't';
};

export function lozenge({ metres, px }) {
  const slab = new Slab({ px, metres, wrap: true, look: { relief: 0.007, quality: 78 } });
  const W = 54,
    H = 108,
    J = 6; // one stepped lozenge, repeated half a turn lower
  const quarter = [
    [27, 0],
    [14 - 1, 14],
    [13 + J / 2, 14 + J / 2],
    [0, 27 + J],
  ];
  const segments = [];
  for (const [cx, cy] of [
    [0, 27],
    [27, 81],
  ])
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        quarter.slice(1).forEach((b, i) => {
          const a = quarter[i];
          segments.push([cx + sx * a[0], cy + sy * a[1], cx + sx * b[0], cy + sy * b[1]]);
        });
        // the small diamond on the tip
        const tip = 27 + J;
        segments.push([cx, cy + sy * (tip + 6), cx + sx * 3, cy + sy * (tip + 3)], [cx + sx * 3, cy + sy * (tip + 3), cx, cy + sy * tip]);
      }
  const dist = toLines(segments, [W, H]);
  layBricks(slab, W, H, (x, y) => {
    const d = dist(x, y);
    if (d < 0.5) return 'b';
    if (d < 1.95) return 'n';
    return mazeFill(d, x, y, { from: 3.1, step: 3.55, on: 2.05, gate: 18 });
  });
  return slab;
}

/**
 * Woven bands on the slant, with a small square left in every gap. Coordinates run along the two diagonals;
 * bands cross over and under in turn, and each visible stretch of band is one field with its own key pattern.
 */
const BAND = 19,
  GAP = 9,
  STEP = BAND + GAP;
function weave(x, y) {
  const p = x + y,
    q = x - y,
    i = Math.floor(p / STEP),
    j = Math.floor(q / STEP),
    fp = mod(p, STEP),
    fq = mod(q, STEP);
  const inV = fp >= GAP,
    inH = fq >= GAP,
    even = mod(i + j, 2) === 0;
  if (!inV && !inH) return { id: `s${i},${j}`, square: [fp, fq] };
  if (inV && (!inH || even)) {
    const c = even ? j : j - 1;
    return { id: `v${i},${c}`, across: fp - GAP, along: q - c * STEP };
  }
  const c = even ? i - 1 : i;
  return { id: `h${c},${j}`, across: fq - GAP, along: p - c * STEP };
}
function weaveAt(x, y) {
  const here = weave(x, y);
  if (weave(x + 1, y).id !== here.id || weave(x, y + 1).id !== here.id) return 'n';
  if (here.square) return here.square.every((v) => v >= 3 && v <= 5) ? 't' : 'b';
  const { across: a, along: l } = here,
    end = STEP + GAP - 1;
  if (l < 4 || l > end - 4) return 'b';
  const bar = mod(a - 3, 5) < 3 && a >= 3 && a <= 15;
  const link = (a > 5 && a < 8 && l > end - 7) || (a > 10 && a < 13 && l < 7);
  return bar || link ? 't' : 'b';
}

export function diagonal({ metres, px }) {
  const slab = new Slab({ px, metres, wrap: true, look: { relief: 0.007, quality: 78 } });
  layBricks(slab, 56, 56, weaveAt);
  return slab;
}

/** Straight lines that turn on the slant, cross, and run on: the great net on the iwan's back wall. */
export function net({ metres, px }) {
  const slab = new Slab({ px, metres, wrap: true, look: { relief: 0.007, quality: 76 } });
  const T = 72,
    S = 36,
    L = 9,
    segments = [];
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      const x = 18 + i * S,
        y = 18 + j * S;
      segments.push([x - L, y - L, x + L, y + L], [x - L, y + L, x + L, y - L]);
      // fields alternate: one is closed by two level lines, the next by two upright ones
      if ((i + j) % 2 === 0) segments.push([x + L, y + L, x + S - L, y + L], [x + L, y + S - L, x + S - L, y + S - L]);
      else segments.push([x + L, y + L, x + L, y + S - L], [x + S - L, y + L, x + S - L, y + S - L]);
    }
  const dist = toLines(segments, [T, T]);
  layBricks(slab, T, T, (x, y) => {
    const d = dist(x, y);
    if (d < 0.75) return 'n';
    return mazeFill(d, x, y, { from: 2.1, step: 3.55, on: 2.05, gate: 16 });
  });
  return slab;
}

/** Outline of the tall pointed niche inside a flank panel. */
function niche(w, h, inset, top) {
  const l = inset,
    r = w - inset,
    spring = 1.62,
    p = new Path2D(),
    t = top;
  p.moveTo(l, h - inset);
  p.lineTo(l, spring);
  p.bezierCurveTo(l, spring - 0.62, l + 0.34, t + 0.52, w / 2, t);
  p.bezierCurveTo(r - 0.34, t + 0.52, r, spring - 0.62, r, spring);
  p.lineTo(r, h - inset);
  p.closePath();
  return p;
}

function panel({ metres: [w, h], px }, at) {
  const slab = new Slab({ px, metres: [w, h], wrap: false, look: { relief: 0.008, quality: 80 } });
  const cols = Math.round(w / MODULE),
    rows = Math.round(h / MODULE);
  const open = niche(w, h, 0.17, 0.3);
  slab.clip(rect(0, 0, w, 1.75), () => spandrel(slab, w, 1.75));
  slab.clip(rect(0, 1.75, w, h), () => layBricks(slab, cols, rows, () => 'b', { seed: 3 }));
  slab.piece(open, { color: C.mortar, h: 0, glaze: 0, rough: 0.92, vary: 0, lean: 0, joint: 0 });
  slab.clip(open, () => layBricks(slab, cols, rows, (x, y) => at(x - cols / 2 + 0.5, y)));
  slab.ribbon(open, 0.13, { color: C.buff, glaze: 0, rough: 0.86, joint: 0.006 });
  slab.ribbon(open, 0.052, { color: C.navy, joint: 0.005 });
  const frame = rect(0.035, 0.035, w - 0.07, h - 0.07);
  slab.ribbon(frame, 0.07, { color: C.buff, glaze: 0, rough: 0.86, joint: 0.005 });
  slab.ribbon(rect(0.085, 0.085, w - 0.17, h - 0.17), 0.026, { color: C.navy, joint: 0.004 });
  return slab;
}

/**
 * A chain of eight-pointed stars, measured from the photograph: each strap runs level or upright past a star,
 * turns on the slant, and crosses its partner three times before the next star.
 */
export function panelStar(opts) {
  const D = 11,
    X = 15,
    EDGE = 22,
    P = 42,
    first = 24.5,
    segments = [];
  for (let k = -1; k < 4; k++)
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const cy = first + k * P,
          seg = (a, b, c, d) => segments.push([sx * a, cy + sy * b, sx * c, cy + sy * d]);
        seg(X - D, D, 2 * X - D - 2, D); // level strap beside the star
        seg(D, X + 1 - D, D, P - X - D); // upright strap
        seg(X - D, D, -D, X + D); // slants that cross between two stars
        seg(D, X + 1 - D, EDGE, X + 1 - EDGE); // slants that cross at the side
        seg(EDGE, EDGE - X - 1, 2 * X - D - 2, D);
      }
  const dist = toLines(segments, null, 0);
  return panel(opts, (x, y) => {
    const d = dist(x, y);
    if (d < 0.8) return 'n';
    const cy = first + Math.round((y - first) / P) * P,
      dy = y - cy,
      l1 = Math.abs(x) + Math.abs(dy);
    if (l1 < 13) {
      const k = Math.floor((12.5 - l1) / 2);
      return k % 2 || k < 0 ? 'b' : mod(k % 4 ? x + dy : x - dy, 13) < 2 && k < 4 ? 'b' : 't';
    }
    const half = Math.abs(Math.abs(dy) - P / 2);
    if (Math.abs(x) > D && half < 9) {
      const m = Math.floor((d - 2.2) / 1.45);
      return m >= 0 && m % 2 === 0 ? 't' : 'b';
    }
    return d > 2.9 ? 't' : 'b'; // a small glazed stud in each of the little fields
  });
}

/** Tall lozenges touching point to point, each filled with nested turquoise lozenges. */
export function panelLozenge(opts) {
  const P = 46,
    first = 25;
  return panel(opts, (x, y) => {
    const cy = first + Math.round((y - first) / P) * P,
      dy = y - cy,
      l1 = Math.abs(x) + Math.abs(dy),
      edge = P / 2;
    if (l1 >= edge - 1.5 && l1 < edge + 1) return 'n';
    if (l1 < edge) {
      const k = Math.floor((edge - l1 - 3) / 2);
      if (k < 0 || k % 2) return l1 < 2 ? 'n' : 'b';
      return mod(k % 4 ? x + dy : x - dy, 15) < 2 && l1 > 5 ? 'b' : 't';
    }
    const k = Math.floor((l1 - edge - 3) / 2);
    return k >= 0 && k % 2 === 0 && mod(x * Math.sign(x) - dy * Math.sign(dy), 10) > 1 ? 't' : 'b';
  });
}

export function panelMaze(opts) {
  return panel(opts, (x, y) => weaveAt(Math.round(x + 40), Math.round(y + 33)));
}

/** Slanting bands of glazed brick between dark lines, for the twisted corner columns. */
export function rope({ metres, px }) {
  const slab = new Slab({ px, metres, wrap: true, look: { relief: 0.007, quality: 80 } });
  layBricks(slab, 18, 18, (x, y) => {
    const p = mod(x + y, 18);
    return p < 2 ? 'n' : p === 2 || p === 3 || p >= 16 ? 'b' : mod(p - 4, 4) < 2 ? 't' : mod(x - y, 6) < 2 ? 't' : 'b';
  });
  return slab;
}
