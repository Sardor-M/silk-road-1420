/** Cut-tile flowers, buds, leaves and scrolling stems. */
import { C, TAU, polar, line, disc, rect } from './kit.js';

/** Pointed petal from the origin side to the tip, as a closed curve. */
export function petal(x, y, a, length, width) {
  const p = new Path2D(),
    ux = Math.cos(a),
    uy = Math.sin(a),
    at = (l, s) => [x + ux * l - uy * s, y + uy * l + ux * s];
  p.moveTo(x, y);
  p.bezierCurveTo(...at(length * 0.25, width * 0.75), ...at(length * 0.72, width * 0.62), ...at(length, 0));
  p.bezierCurveTo(...at(length * 0.72, -width * 0.62), ...at(length * 0.25, -width * 0.75), x, y);
  p.closePath();
  return p;
}

export function flower(
  slab,
  x,
  y,
  r,
  n,
  { petal: color = C.white, inner = C.turquoise, heart = C.ochre, turn = -Math.PI / 2, joint = 0.0025 } = {},
) {
  const width = r * Math.min(1.1, 4.4 / n);
  for (let i = 0; i < n; i++) slab.piece(petal(x, y, turn + (i * TAU) / n, r, width), { color, joint, vary: 0.05 });
  if (inner)
    for (let i = 0; i < n; i++)
      slab.piece(petal(x, y, turn + (i * TAU) / n, r * 0.62, width * 0.5), { color: inner, joint: 0, vary: 0.05 });
  slab.piece(disc(x, y, r * 0.24), { color: heart, joint, vary: 0.05 });
}

export function bud(slab, x, y, r, a, { petal: color = C.white, heart = C.ochre, leaf = C.turquoise } = {}) {
  const [bx, by] = polar(-r * 0.9, a, x, y);
  for (const s of [-1, 1]) slab.piece(petal(bx, by, a + s * 0.95, r * 1.35, r * 0.6), { color: leaf, joint: 0.002 });
  slab.piece(petal(bx, by, a, r * 2, r * 1.15), { color, joint: 0.002 });
  slab.piece(petal(...polar(r * 0.35, a, bx, by), a, r, r * 0.5), { color: heart, joint: 0 });
}

/** Curved split leaf, the workhorse of the arabesque. */
export function leaf(slab, x, y, a, length, side, color) {
  const p = new Path2D(),
    ux = Math.cos(a),
    uy = Math.sin(a),
    at = (l, s) => [x + (ux * l - uy * s * side) * length, y + (uy * l + ux * s * side) * length];
  p.moveTo(x, y);
  p.bezierCurveTo(...at(0.15, 0.5), ...at(0.75, 0.62), ...at(1, 0.1));
  p.bezierCurveTo(...at(0.84, 0.2), ...at(0.7, 0.12), ...at(0.6, 0.0));
  p.bezierCurveTo(...at(0.45, 0.12), ...at(0.2, 0.04), x, y);
  p.closePath();
  slab.piece(p, { color, joint: 0.002, vary: 0.06 });
}

/** Points of a stem that winds in from radius r to its flower. */
export function spiral(cx, cy, r, start, turns, dir) {
  const n = Math.ceil(turns * 40),
    pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push(polar(r * (1 - t * 0.86), start + dir * t * turns * TAU, cx, cy));
  }
  return pts;
}

/** Stem with leaves on alternate sides; returns the points where it began and ended. */
export function vine(
  slab,
  pts,
  {
    width = 0.012,
    stem = C.turquoise,
    leaves = [C.turquoise, C.sky, C.ochre],
    every = 0.12,
    size = 0.09,
    flowers = 0,
    joint = 0.0025,
  } = {},
) {
  slab.ribbon(line(pts), width, { color: stem, joint, cap: 'round' });
  let run = every * 0.6,
    side = 1,
    count = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1],
      [bx, by] = pts[i],
      d = Math.hypot(bx - ax, by - ay);
    run -= d;
    if (run > 0) continue;
    run = every;
    side = -side;
    count++;
    const a = Math.atan2(by - ay, bx - ax);
    if (flowers && count % flowers === 0) {
      const at = polar(size * 0.55, a + side * 1.35, bx, by);
      flower(slab, ...at, size * 0.46, 5, { petal: C.white, inner: null, heart: C.ochre, turn: a });
    } else leaf(slab, bx, by, a + side * 0.45, size, side, leaves[count % leaves.length]);
  }
}

/** Round boss of rings and petals, as in the corners of the great spandrels. */
export function roundel(slab, x, y, r) {
  slab.piece(disc(x, y, r), { color: C.white, joint: 0.005, lean: 0 });
  slab.piece(disc(x, y, r * 0.93), { color: C.deep, joint: 0.003, lean: 0 });
  for (let i = 0; i < 24; i++)
    slab.piece(disc(...polar(r * 0.83, (i / 24) * TAU, x, y), r * 0.055), { color: i % 2 ? C.white : C.ochre, joint: 0.002 });
  slab.piece(disc(x, y, r * 0.73), { color: C.turquoise, joint: 0.004, lean: 0 });
  slab.piece(disc(x, y, r * 0.66), { color: C.navy, joint: 0.003, lean: 0 });
  flower(slab, x, y, r * 0.62, 12, { petal: C.turquoise, inner: C.deep, heart: C.white });
  flower(slab, x, y, r * 0.36, 8, { petal: C.white, inner: C.ochre, heart: C.navy });
}

/** One scroll: a stem from the main line that winds in to a flower. */
export function scroll(
  slab,
  cx,
  cy,
  r,
  start,
  dir,
  i,
  { tint = [C.turquoise, C.sky, C.ochre], stem = C.turquoise, petal = C.white, heart } = {},
) {
  const pts = spiral(cx, cy, r, start, 1.35, dir);
  vine(slab, pts, { width: Math.max(0.007, r * 0.045), every: r * 0.36, size: r * 0.42, leaves: tint, stem });
  flower(slab, ...pts[pts.length - 1], r * 0.27, i % 2 ? 8 : 6, {
    petal,
    inner: heart ? null : i % 3 ? C.ochre : C.turquoise,
    heart: heart ?? (i % 3 ? C.navy : C.ochre),
    turn: i,
  });
}

/** Large arabesque arm: a bold stem that winds in, with long split leaves and a full flower at its heart. */
function greatScroll(slab, cx, cy, r, start, dir, stem, tint) {
  const pts = spiral(cx, cy, r, start, 1.2, dir);
  vine(slab, pts, { width: r * 0.05, stem, leaves: tint, every: r * 0.5, size: r * 0.5, joint: 0.004 });
  const end = pts[pts.length - 1];
  flower(slab, ...end, r * 0.32, 8, { petal: C.white, inner: C.turquoise, heart: C.ochre });
}

/**
 * Navy ground covered by two nets of scrolls, as in Timurid mosaic: a fine turquoise one all over and, when
 * `great` is set, a bold ochre and white one laid across it. Everything mirrors about the middle.
 */
export function spandrel(slab, w, h, { boss = 0, r = 0.2, cut = 0.09, great = false } = {}) {
  slab.mosaic(rect(0, 0, w, h), [0, 0, w, h], { color: C.navy, size: cut, vary: 0.2 });
  const mid = w / 2,
    sx = r * 1.9,
    sy = r * 1.72,
    ny = Math.ceil(h / sy),
    nx = Math.ceil(mid / sx);
  const clear = (x, y, k) => !boss || Math.hypot(x - boss.x, y - boss.y) > boss.r + r * k;
  const fine = great ? { tint: ['#2b9497', '#3a86a4', '#2b9497'], stem: '#2b9497', petal: C.sky, heart: C.white } : {};
  for (const side of [-1, 1])
    for (let j = 0; j < ny; j++)
      for (let i = 0; i <= nx; i++) {
        const x = (i + (j % 2 ? 0 : 0.5)) * sx,
          y = (j + 0.5) * sy,
          dir = (i + j) % 2 ? 1 : -1;
        if (!clear(x, y, 0.6) || (x === 0 && side < 0)) continue;
        const start = dir > 0 ? 2.5 : 0.6;
        scroll(slab, mid + side * x, y, r, side > 0 ? start : Math.PI - start, dir * side, i + j * 2, fine);
      }
  if (great) {
    const R = r * 2.55,
      arms = [];
    for (let j = 0; j * R * 1.75 < h + R; j++)
      for (let i = 0; i * R * 2 < mid + R; i++)
        arms.push([(i + (j % 2 ? 0.95 : 0.45)) * R * 2, (j + 0.5) * R * 1.75, (i + j) % 2 ? 1 : -1]);
    for (const side of [-1, 1])
      for (const [x, y, dir] of arms) {
        if (!clear(x, y, 2.2)) continue;
        const start = dir > 0 ? 2.4 : 0.7;
        greatScroll(slab, mid + side * x, y, R, side > 0 ? start : Math.PI - start, dir * side, C.sky, [C.white, C.sky, C.ochre]);
      }
  }
  if (boss) for (const side of [-1, 1]) roundel(slab, mid + side * boss.x, boss.y, boss.r);
}
