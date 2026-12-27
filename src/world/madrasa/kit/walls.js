import * as THREE from 'three/webgpu';
import { tileOf } from './tiles.js';
import { box2, offsetPath, pathLengths } from './arch.js';

const CREASE = 0.88; // cosine: sharper corners than this get a hard edge

/** Flat piece of wall of any outline, with holes. uv(u, v) gives texture coordinates. */
export function wall(b, material, f, outline, holes = [], { n = 0, uv = (x, y) => [x, y], ao = 1 } = {}) {
  const s = b.sheet(material),
    toV = (p) => new THREE.Vector2(p[0], p[1]);
  let outer = outline.map(toV),
    inner = holes.map((h) => h.map(toV));
  if (THREE.ShapeUtils.isClockWise(outer)) outer = outer.reverse();
  inner = inner.map((h) => (THREE.ShapeUtils.isClockWise(h) ? h : h.reverse()));
  const tris = THREE.ShapeUtils.triangulateShape(outer, inner),
    all = [...outer, ...inner.flat()];
  const ids = all.map((p) => {
    const [tu, tv] = uv(p.x, p.y);
    return s.add(f.at(p.x, p.y, n), f.n, tu, tv, ao);
  });
  for (const [a, c, d] of tris) s.tri(ids[a], ids[c], ids[d]);
}

/** Rectangle, optionally cut into a grid so that baked shade can vary across it. */
export function rect(b, material, f, x0, y0, x1, y1, { n = 0, uv = (x, y) => [x, y], ao = 1, cell = 0 } = {}) {
  const s = b.sheet(material),
    nx = cell ? Math.ceil((x1 - x0) / cell) : 1,
    ny = cell ? Math.ceil((y1 - y0) / cell) : 1;
  const ids = [];
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = x0 + ((x1 - x0) * i) / nx,
        y = y0 + ((y1 - y0) * j) / ny,
        [tu, tv] = uv(x, y);
      ids.push(s.add(f.at(x, y, n), f.n, tu, tv, ao));
    }
  }
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      s.quad(ids[a], ids[a + 1], ids[a + nx + 2], ids[a + nx + 1]);
    }
  }
}

/** Texture coordinates 0..1 over a rectangle, for panel materials. */
export const panelUV = (x0, y0, x1, y1) => (x, y) => [(x - x0) / (x1 - x0), (y - y0) / (y1 - y0)];

/** A surface running back from an outline into the wall: arch soffits, jambs, edges. */
export function reveal(
  b,
  material,
  f,
  path,
  n0,
  n1,
  { closed = false, outward = false, ao0 = 1, ao1 = 0.7, steps = 1, u0 = 0, scale = 1, uv } = {},
) {
  if (closed && !clockwise(path)) path = path.slice().reverse();
  const s = b.sheet(material),
    pts = closed ? [...path, path[0]] : path,
    len = pathLengths(pts),
    m = pts.length - 1;
  const side = outward ? -1 : 1,
    normals = [];
  for (let i = 0; i < m; i++) {
    const [ax, ay] = pts[i],
      [bx, by] = pts[i + 1],
      l = Math.hypot(bx - ax, by - ay) || 1;
    normals.push([(side * (by - ay)) / l, (-side * (bx - ax)) / l]);
  }
  const joined = (i, j) => {
    const a = normals[i],
      c = normals[j];
    if (!c || a[0] * c[0] + a[1] * c[1] < CREASE) return a;
    const x = a[0] + c[0],
      y = a[1] + c[1],
      l = Math.hypot(x, y);
    return [x / l, y / l];
  };
  for (let i = 0; i < m; i++) {
    const na = joined(i, closed && i === 0 ? m - 1 : i - 1),
      nb = joined(i, closed && i === m - 1 ? 0 : i + 1);
    let prev = null;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps,
        n = n0 + (n1 - n0) * t,
        ao = ao0 + (ao1 - ao0) * t,
        d = u0 + Math.abs(n1 - n0) * t;
      const ta = uv ? uv(d, len[i], pts[i]) : [d / scale, len[i] / scale],
        tb = uv ? uv(d, len[i + 1], pts[i + 1]) : [d / scale, len[i + 1] / scale];
      const row = [
        s.add(f.at(pts[i][0], pts[i][1], n), f.dir(na[0], na[1], 0), ta[0], ta[1], ao),
        s.add(f.at(pts[i + 1][0], pts[i + 1][1], n), f.dir(nb[0], nb[1], 0), tb[0], tb[1], ao),
      ];
      if (prev) s.quad(prev[0], prev[1], row[1], row[0]);
      prev = row;
    }
  }
}

const clockwise = (p) =>
  p.reduce((sum, [x, y], i) => {
    const [q, r] = p[(i + 1) % p.length];
    return sum + (q - x) * (r + y);
  }, 0) > 0;

/** Raised slab with a small bevel, sides included. */
export function slab(b, material, f, x0, y0, x1, y1, n0, n1, { uv, bevel = 0.015, edge = material } = {}) {
  const e = Math.min(bevel, Math.abs(n1 - n0) * 0.6);
  rect(b, material, f, x0 + e, y0 + e, x1 - e, y1 - e, { n: n1, uv });
  const outer = box2(x0, y0, x1, y1),
    inner = box2(x0 + e, y0 + e, x1 - e, y1 - e);
  const map = uv ?? ((x, y) => [x, y]);
  if (n1 - n0 > e) reveal(b, edge, f, outer, n1 - e, n0, { closed: true, outward: true });
  bevelRing(b, edge, f, outer, inner, n1 - e, n1, map);
}

function bevelRing(b, material, f, outer, inner, n0, n1, map) {
  const s = b.sheet(material),
    m = outer.length;
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m,
      a = outer[i],
      c = outer[j],
      d = inner[j],
      e = inner[i];
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1,
      q = Math.SQRT1_2;
    const normal = f.dir(((c[1] - a[1]) / l) * q, (-(c[0] - a[0]) / l) * q, q);
    const put = (p, n) => s.add(f.at(p[0], p[1], n), normal, ...map(p[0], p[1]));
    s.quad(put(a, n0), put(c, n0), put(d, n1), put(e, n1));
  }
}

/**
 * A raised ornamental strip that follows a line, from offset w0 to w1 on its outer side.
 * The pattern runs along the line in whole repeats and turns corners on a mitre.
 */
export function strip(b, material, f, path, w0, w1, n0, n1, { closed = false, bevel = 0.02, turn = 0.5, uvScale } = {}) {
  const tile = tileOf(material),
    width = Math.abs(w1 - w0),
    scale = uvScale ?? (tile.w <= 1 ? width / tile.w : 1);
  const s = b.sheet(material),
    pts = closed ? [...path, path[0]] : path,
    casting = b.casting;
  b.casting = false;
  const off = (d) => (closed ? offsetClosed(path, d) : offsetPath(pts, d));
  const e = Math.min(bevel, Math.abs(n1 - n0) * 0.6);
  const deep = tile.w > 1 ? Math.abs(n1 - n0) : 0; // plain stone wraps round the edge; patterns end at it
  const lines = [
    [w0, n0, -deep],
    [w0 + e, n1, 0],
    [w1 - e, n1, 0],
    [w1, n0, deep],
  ].map(([w, n, wrap]) => ({
    w: w + wrap,
    n,
    line: off(w),
  }));
  // runs between corners each hold a whole number of repeats
  const mid = off((w0 + w1) / 2),
    len = pathLengths(mid),
    breaks = [0];
  for (let i = 1; i < pts.length - 1; i++) if (sharp(pts, i, turn)) breaks.push(i);
  breaks.push(pts.length - 1);
  const starts = [];
  for (let k = 0; k + 1 < breaks.length; k++) {
    const a = breaks[k],
      c = breaks[k + 1],
      real = (len[c] - len[a]) / scale,
      want = Math.max(1, Math.round(real / tile.h)) * tile.h;
    for (let i = a; i < c; i++) starts[i] = { base: len[a], k: want / (real * scale) };
  }
  for (let i = 0; i + 1 < pts.length; i++) {
    const { base, k } = starts[i];
    for (let q = 0; q < 3; q++) {
      const A = lines[q],
        B = lines[q + 1],
        a = A.line[i],
        c = A.line[i + 1],
        d = B.line[i + 1],
        g = B.line[i];
      const dx = c[0] - a[0],
        dy = c[1] - a[1],
        l = Math.hypot(dx, dy) || 1,
        px = -dy / l,
        py = dx / l;
      const flat = q === 1 ? [0, 0, 1] : q === 0 ? [-px * 0.8, -py * 0.8, 0.6] : [px * 0.8, py * 0.8, 0.6];
      const normal = f.dir(...flat);
      const m0 = mid[i],
        put = (p, n, w) => {
          const t = ((p[0] - m0[0]) * dx + (p[1] - m0[1]) * dy) / l; // true distance along the run, so mitres do not skew
          return s.add(f.at(p[0], p[1], n), normal, (w1 - w) / scale, (len[i] - base + t) * k);
        };
      s.quad(put(a, A.n, A.w), put(c, A.n, A.w), put(d, B.n, B.w), put(g, B.n, B.w));
    }
  }
  b.casting = casting;
}
function sharp(p, i, limit) {
  const a = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]),
    c = Math.atan2(p[i + 1][1] - p[i][1], p[i + 1][0] - p[i][0]);
  return Math.abs(Math.atan2(Math.sin(c - a), Math.cos(c - a))) > limit;
}
function offsetClosed(path, d) {
  const m = path.length,
    ext = [path[m - 1], ...path, path[0], path[1]],
    o = offsetPath(ext, d);
  return o.slice(1, m + 2);
}

/** Rectangular ornamental frame; `width` grows inward from the outer edge. */
export function frame(b, material, f, x0, y0, x1, y1, width, n0, n1, options) {
  // clockwise, so that positive offsets point outward
  strip(
    b,
    material,
    f,
    [
      [x0, y0],
      [x0, y1],
      [x1, y1],
      [x1, y0],
    ],
    -width,
    0,
    n0,
    n1,
    { closed: true, ...options },
  );
}

/** Straight ornamental strip between two points (centre line). */
export function band(b, material, f, a, c, width, n0, n1, options) {
  strip(b, material, f, [a, c], -width / 2, width / 2, n0, n1, options);
}

/**
 * Writing, always in whole phrases. dir 'h' reads along the wall; 'up' and 'down' are the two sides
 * of a portal, with the letters' heads turned outward. Room that is left over at the ends of a line
 * is filled with star tiles rather than with half a word.
 */
export function writing(b, material, f, x0, y0, x1, y1, n, { dir = 'h', ao = 1, back = null } = {}) {
  const tile = tileOf(material),
    level = dir === 'h',
    high = level ? y1 - y0 : x1 - x0,
    long = level ? x1 - x0 : y1 - y0;
  const natural = (high * tile.w) / tile.h,
    fit = Math.max(1, Math.round(long / natural)),
    stretch = long / (fit * natural);
  const count = stretch > 0.86 && stretch < 1.13 ? fit : Math.max(1, Math.floor(long / natural)),
    run = count === fit && stretch > 0.86 && stretch < 1.13 ? long : count * natural;
  const gap = (long - run) / 2,
    k = (count * tile.w) / run,
    across = tile.h / high;
  const uv = {
    h: (x, y) => [(x - x0 - gap) * k, (y - y0) * across],
    up: (x, y) => [-(y - y0) * k, (x - x0) * across],
    down: (x, y) => [(y - y0) * k, (x1 - x) * across],
  }[dir];
  b.flat(() => {
    if (level && gap > 0.02) {
      rect(b, material, f, x0 + gap, y0, x1 - gap, y1, { n, uv, ao, cell: 2 });
      const m = 1.2 / high; // one and a half stars high
      for (const [a, c] of [
        [x0, x0 + gap],
        [x1 - gap, x1],
      ]) {
        rect(b, 'muqarnas', f, a, y0, c, y1, { n, ao, uv: (x, y) => [(x - (a + c) / 2) * m + 0.2, (y - y0) * m] });
      }
      for (const x of [x0 + gap, x1 - gap]) band(b, 'marble', f, [x, y0], [x, y1], 0.06, n - 0.01, n + 0.03, { uvScale: 1 });
    } else rect(b, material, f, x0, y0, x1, y1, { n, uv, ao, cell: 2 });
    if (back !== null) reveal(b, 'brick_plain', f, box2(x0, y0, x1, y1), n, back, { closed: true, outward: true });
  });
}
