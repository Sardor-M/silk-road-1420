import { noise3 } from './random.js';

/**
 * Small geometry makers. Each returns { p, n, uv, i }: plain arrays of positions,
 * normals, texture coordinates (in metres unless noted) and triangle indices. Boxes add `rim`, see batch.js.
 */
const empty = () => ({ p: [], n: [], uv: [], i: [] });
const TAU = Math.PI * 2;

/** 1 = as modelled, 0.5 = far away. Everything round gets fewer sides. */
let fineness = 1;
export const setFineness = (f) => {
  fineness = f;
};
export const isFine = () => fineness === 1;
const sides = (n) => (fineness === 1 ? n : Math.max(4, Math.round(n * fineness)));

function quad(g, a, b, c, d, uv) {
  // counter-clockwise seen from the front
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2],
    vx = d[0] - a[0],
    vy = d[1] - a[1],
    vz = d[2] - a[2];
  let nx = uy * vz - uz * vy,
    ny = uz * vx - ux * vz,
    nz = ux * vy - uy * vx;
  const l = Math.hypot(nx, ny, nz) || 1;
  nx /= l;
  ny /= l;
  nz /= l;
  const k = g.p.length / 3;
  g.p.push(...a, ...b, ...c, ...d);
  for (let q = 0; q < 4; q++) g.n.push(nx, ny, nz);
  g.uv.push(...uv);
  g.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
}

export function moved(s, x, y, z) {
  const p = s.p.slice();
  for (let i = 0; i < p.length; i += 3) {
    p[i] += x;
    p[i + 1] += y;
    p[i + 2] += z;
  }
  return { ...s, p };
}

/**
 * Box centred on x and z, standing on y = 0. Edges are chamfered so they catch light.
 * grain: 'u' or 'v' turns the texture so that its u or v runs along the longest side, measured from the middle.
 * part: 'sides' leaves out the two faces across the longest side, 'ends' makes only those.
 */
export function box(w, h, d, { bevel = 0.012, grain = null, skipBottom = false, part = null } = {}) {
  const g = empty(),
    b = fineness < 1 ? 0 : Math.min(bevel, w * 0.3, h * 0.3, d * 0.3),
    X = w / 2,
    Z = d / 2;
  const long = w >= h && w >= d ? 0 : h >= d ? 1 : 2;
  const face = (axis, sign) => {
    const [ua, va] = [
      [2, 1],
      [0, 2],
      [0, 1],
    ][axis];
    const half = [X, h / 2, Z],
      inner = half.map((q) => q - b),
      mk = (su, sv) => {
        const q = [0, 0, 0];
        q[axis] = sign * half[axis];
        q[ua] = su * inner[ua];
        q[va] = sv * inner[va];
        q[1] += h / 2;
        return q;
      };
    const flip = (axis === 0 ? -1 : axis === 1 ? -1 : 1) * sign > 0 ? 1 : -1;
    const c = [mk(-flip, -1), mk(flip, -1), mk(flip, 1), mk(-flip, 1)];
    const turn = grain && (grain === 'v') !== (va === long) && (ua === long || va === long);
    const place = (q, along) => q[along] - (along === 1 && (grain || part) ? h / 2 : 0);
    const uv = c.flatMap((q) => (turn ? [place(q, va), place(q, ua)] : [place(q, ua), place(q, va)]));
    quad(g, ...c, uv);
    const halfU = turn ? inner[va] : inner[ua],
      halfV = turn ? inner[ua] : inner[va],
      midU = (uv[0] + uv[4]) / 2,
      midV = (uv[1] + uv[5]) / 2;
    for (let q = 0; q < 8; q += 2) g.rim.push(uv[q] - midU, uv[q + 1] - midV, halfU, halfV);
  };
  g.rim = [];
  for (const axis of [0, 1, 2]) {
    if (part && (part === 'ends') !== (axis === long)) continue;
    for (const sign of [1, -1]) if (!(skipBottom && axis === 1 && sign < 0)) face(axis, sign);
  }
  if (b > 0.001 && fineness === 1 && part !== 'ends') {
    const y0 = 0,
      y1 = h,
      xi = X - b,
      zi = Z - b;
    const flat = (len) => (grain === 'v' ? [0, 0, 0, len, b, len, b, 0] : [0, 0, len, 0, len, b, 0, b]);
    const tall = grain === 'u' ? [0, 0, 0, b, h, b, h, 0] : [0, 0, b, 0, b, h, 0, h];
    const strip = (a0, a1, b0, b1, len) => quad(g, a0, a1, b1, b0, len ? flat(len) : tall);
    for (const s of [1, -1]) {
      // four upright edges
      for (const t of [1, -1]) {
        const p0 = [s * X, b, t * zi],
          p1 = [s * xi, b, t * Z],
          q0 = [s * X, h - b, t * zi],
          q1 = [s * xi, h - b, t * Z];
        if (s * t > 0) strip(p1, p0, q1, q0);
        else strip(p0, p1, q0, q1);
      }
      // top and bottom edges along z, then along x
      const a = [s * X, y1 - b, -zi],
        c = [s * X, y1 - b, zi],
        a2 = [s * xi, y1, -zi],
        c2 = [s * xi, y1, zi];
      if (s > 0) strip(c, a, c2, a2, d);
      else strip(a, c, a2, c2, d);
      const e = [-xi, y1 - b, s * Z],
        f = [xi, y1 - b, s * Z],
        e2 = [-xi, y1, s * zi],
        f2 = [xi, y1, s * zi];
      if (s > 0) strip(e, f, e2, f2, w);
      else strip(f, e, f2, e2, w);
      if (!skipBottom) {
        const k = [s * X, y0 + b, -zi],
          m = [s * X, y0 + b, zi],
          k2 = [s * xi, y0, -zi],
          m2 = [s * xi, y0, zi];
        if (s > 0) strip(k, m, k2, m2, d);
        else strip(m, k, m2, k2, d);
        const o = [-xi, y0 + b, s * Z],
          r = [xi, y0 + b, s * Z],
          o2 = [-xi, y0, s * zi],
          r2 = [xi, y0, s * zi];
        if (s > 0) strip(r, o, r2, o2, w);
        else strip(o, r, o2, r2, w);
      }
    }
  }
  while (g.rim.length < (g.p.length / 3) * 4) g.rim.push(0);
  return outward(g, h / 2);
}

/** Flips every quad that looks toward the middle of a convex shape. */
function outward(g, midY) {
  const { p, n, i } = g;
  for (let q = 0; q < p.length / 12; q++) {
    const o = q * 12;
    let cx = 0,
      cy = 0,
      cz = 0;
    for (let k = 0; k < 4; k++) {
      cx += p[o + k * 3];
      cy += p[o + k * 3 + 1] - midY;
      cz += p[o + k * 3 + 2];
    }
    if (cx * n[o] + cy * n[o + 1] + cz * n[o + 2] >= 0) continue;
    for (let k = 0; k < 12; k++) n[o + k] *= -1;
    const t = q * 6;
    for (const a of [t, t + 3]) {
      const x = i[a + 1];
      i[a + 1] = i[a + 2];
      i[a + 2] = x;
    }
  }
  return g;
}

/** A box whose faces are cut into a grid, so that Batch can bend it like hand-laid mud. */
export function mudBox(w, h, d, cell = 1, bottom = true) {
  const g = { ...empty(), rim: [] },
    X = w / 2,
    Z = d / 2,
    parts = (length) => Math.max(1, Math.round(length / cell));
  const nx = parts(w),
    ny = parts(h),
    nz = parts(d);
  const grid = (o, u, v, nu, nv, n, lu, lv) => {
    const k = g.p.length / 3;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        g.p.push(
          o[0] + (u[0] * i) / nu + (v[0] * j) / nv,
          o[1] + (u[1] * i) / nu + (v[1] * j) / nv,
          o[2] + (u[2] * i) / nu + (v[2] * j) / nv,
        );
        g.n.push(...n);
        g.uv.push((lu * i) / nu, (lv * j) / nv);
        g.rim.push(lu * (i / nu - 0.5), lv * (j / nv - 0.5), lu / 2, lv / 2);
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = k + j * (nu + 1) + i;
        g.i.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1);
      }
    }
  };
  grid([-X, 0, Z], [w, 0, 0], [0, h, 0], nx, ny, [0, 0, 1], w, h);
  grid([X, 0, -Z], [-w, 0, 0], [0, h, 0], nx, ny, [0, 0, -1], w, h);
  grid([X, 0, Z], [0, 0, -d], [0, h, 0], nz, ny, [1, 0, 0], d, h);
  grid([-X, 0, -Z], [0, 0, d], [0, h, 0], nz, ny, [-1, 0, 0], d, h);
  grid([-X, h, Z], [w, 0, 0], [0, 0, -d], nx, nz, [0, 1, 0], w, d);
  if (bottom) grid([-X, 0, -Z], [w, 0, 0], [0, 0, d], nx, nz, [0, -1, 0], w, d);
  return g;
}

/** A smooth line through the points, each stretch cut into `parts`. Far away the points themselves are enough. */
export function curve(points, parts = 3) {
  if (fineness < 1) return points;
  const out = [points[0]],
    size = points[0].length,
    axes = [...Array(size).keys()];
  const gap = (a, b) => Math.max(1e-5, Math.sqrt(Math.hypot(...axes.map((q) => a[q] - b[q]))));
  for (let i = 0; i < points.length - 1; i++) {
    const [b, c] = [points[i], points[i + 1]];
    const a = points[i - 1] ?? b.map((x, q) => 2 * x - c[q]),
      d = points[i + 2] ?? c.map((x, q) => 2 * x - b[q]);
    // spacing by the root of the distance keeps the line from overshooting at tight bends
    const [ab, bc, cd] = [gap(a, b), gap(b, c), gap(c, d)];
    for (let j = 1; j <= parts; j++) {
      const t = j / parts,
        t2 = t * t,
        t3 = t2 * t;
      out.push(
        axes.map((q) => {
          const m1 = bc * ((b[q] - a[q]) / ab - (c[q] - a[q]) / (ab + bc)) + c[q] - b[q];
          const m2 = bc * ((d[q] - c[q]) / cd - (d[q] - b[q]) / (bc + cd)) + c[q] - b[q];
          return (2 * t3 - 3 * t2 + 1) * b[q] + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * c[q] + (t3 - t2) * m2;
        }),
      );
    }
  }
  return out;
}

/** Leaves out the points of an outline that lie within eps of the line between their neighbours. */
function simpler(points, eps) {
  const [a, b] = [points[0], points[points.length - 1]],
    dx = b[0] - a[0],
    dy = b[1] - a[1],
    l = Math.hypot(dx, dy);
  let far = 0,
    at = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d =
      l > 1e-6
        ? Math.abs((points[i][0] - a[0]) * dy - (points[i][1] - a[1]) * dx) / l
        : Math.hypot(points[i][0] - a[0], points[i][1] - a[1]);
    if (d > far) {
      far = d;
      at = i;
    }
  }
  return far > eps ? [...simpler(points.slice(0, at + 1), eps).slice(0, -1), ...simpler(points.slice(at), eps)] : [a, b];
}

/**
 * Turns a profile [[radius, y], ...] (bottom to top) around the y axis.
 * uv 'unit' gives 0..1 around and along; otherwise metres. wobble makes it hand-made.
 */
export function lathe(profile, seg = 16, { uv = 'metres', wobble = 0, seed = 0, around = 1 } = {}) {
  seg = sides(seg);
  if (fineness < 1) profile = simpler(profile, 0.035 * Math.max(...profile.map((q) => q[0])));
  const g = empty(),
    rows = profile.length;
  const len = [0];
  for (let j = 1; j < rows; j++) len.push(len[j - 1] + Math.hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]));
  const total = len[rows - 1] || 1,
    big = Math.max(...profile.map((q) => q[0]));
  const lapsU = uv === 'unit' ? around : TAU * big;
  for (let j = 0; j < rows; j++) {
    const a = profile[Math.max(0, j - 1)],
      b = profile[Math.min(rows - 1, j + 1)];
    let nr = b[1] - a[1],
      ny = -(b[0] - a[0]);
    const l = Math.hypot(nr, ny) || 1;
    nr /= l;
    ny /= l;
    for (let i = 0; i <= seg; i++) {
      const t = ((i % seg) / seg) * TAU,
        c = Math.sin(t),
        s = Math.cos(t);
      const k = wobble ? 1 + wobble * noise3(c * 1.6 + seed, (profile[j][1] * 5) / (big + 0.1) + seed, s * 1.6) : 1;
      g.p.push(c * profile[j][0] * k, profile[j][1], s * profile[j][0] * k);
      g.n.push(c * nr, ny, s * nr);
      g.uv.push((i / seg) * lapsU, uv === 'unit' ? len[j] / total : len[j]);
    }
  }
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i,
        b = a + 1,
        c = a + seg + 1,
        d = c + 1;
      if (profile[j][0] > 1e-5) g.i.push(a, b, d);
      if (profile[j + 1][0] > 1e-5) g.i.push(a, d, c);
    }
  }
  return g;
}

export const pole = (r0, r1, h, seg = 7, wobble = 0.06, seed = 0) =>
  lathe(
    [
      [0, 0],
      [r0, 0.001],
      [(r0 * 2 + r1) / 3, h / 3],
      [(r0 + r1 * 2) / 3, (h * 2) / 3],
      [r1, h - 0.001],
      [0, h],
    ],
    seg,
    { wobble, seed },
  );

/** Pole between two points in the local frame. */
export function rod(a, b, r = 0.03, seg = 5) {
  return tube([a, b], r, seg);
}

/** Tube along a line of points. r may be a number or a function of 0..1. */
export function tube(pts, r = 0.01, seg = 5) {
  if (fineness < 1) {
    seg = 3;
    if (pts.length > 4) pts = pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1);
  }
  const g = empty(),
    n = pts.length,
    R = typeof r === 'function' ? r : () => r;
  let ox = 0.31,
    oy = 0.22,
    oz = 0.92,
    run = 0;
  for (let j = 0; j < n; j++) {
    const a = pts[Math.max(0, j - 1)],
      b = pts[Math.min(n - 1, j + 1)];
    let tx = b[0] - a[0],
      ty = b[1] - a[1],
      tz = b[2] - a[2];
    const l = Math.hypot(tx, ty, tz) || 1;
    tx /= l;
    ty /= l;
    tz /= l;
    let bx = ty * oz - tz * oy,
      by = tz * ox - tx * oz,
      bz = tx * oy - ty * ox;
    let m = Math.hypot(bx, by, bz);
    if (m < 0.1) {
      bx = -tz;
      by = 0.01;
      bz = tx;
      m = Math.hypot(bx, by, bz) || 1;
    }
    bx /= m;
    by /= m;
    bz /= m;
    ox = by * tz - bz * ty;
    oy = bz * tx - bx * tz;
    oz = bx * ty - by * tx;
    if (j) run += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1], pts[j][2] - pts[j - 1][2]);
    const rad = R(n > 1 ? j / (n - 1) : 0);
    for (let i = 0; i <= seg; i++) {
      const t = (i / seg) * TAU,
        c = Math.cos(t),
        s = Math.sin(t),
        nx = bx * c + ox * s,
        ny = by * c + oy * s,
        nz = bz * c + oz * s;
      g.p.push(pts[j][0] + nx * rad, pts[j][1] + ny * rad, pts[j][2] + nz * rad);
      g.n.push(nx, ny, nz);
      g.uv.push((i / seg) * TAU * rad, run);
    }
  }
  const caps = [
    [0, -1],
    [n - 1, 1],
  ];
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i,
        c = a + seg + 1;
      g.i.push(a, c + 1, a + 1, a, c, c + 1);
    }
  }
  for (const [j, sign] of caps) {
    if (R(j ? 1 : 0) < 0.012) continue;
    const a = pts[j],
      q = pts[j ? j - 1 : 1],
      k = g.p.length / 3,
      l = Math.hypot(a[0] - q[0], a[1] - q[1], a[2] - q[2]) || 1,
      nn = [(a[0] - q[0]) / l, (a[1] - q[1]) / l, (a[2] - q[2]) / l];
    g.p.push(...a);
    g.n.push(...nn);
    g.uv.push(0.05, 0.05);
    for (let i = 0; i <= seg; i++) {
      const s = (j * (seg + 1) + i) * 3;
      g.p.push(g.p[s], g.p[s + 1], g.p[s + 2]);
      g.n.push(...nn);
      g.uv.push(0.05 + g.n[s] * 0.04, 0.05 + g.n[s + 1] * 0.04);
    }
    for (let i = 0; i < seg; i++) {
      if (sign > 0) g.i.push(k, k + 2 + i, k + 1 + i);
      else g.i.push(k, k + 1 + i, k + 2 + i);
    }
  }
  return fixWinding(g);
}

/** Turns any triangle that faces away from its own normals. */
function fixWinding(g) {
  const { p, n, i } = g;
  for (let k = 0; k < i.length; k += 3) {
    const [a, b, c] = [i[k] * 3, i[k + 1] * 3, i[k + 2] * 3];
    const ux = p[b] - p[a],
      uy = p[b + 1] - p[a + 1],
      uz = p[b + 2] - p[a + 2],
      vx = p[c] - p[a],
      vy = p[c + 1] - p[a + 1],
      vz = p[c + 2] - p[a + 2];
    const d =
      (uy * vz - uz * vy) * (n[a] + n[b] + n[c]) +
      (uz * vx - ux * vz) * (n[a + 1] + n[b + 1] + n[c + 1]) +
      (ux * vy - uy * vx) * (n[a + 2] + n[b + 2] + n[c + 2]);
    if (d < 0) {
      const t = i[k + 1];
      i[k + 1] = i[k + 2];
      i[k + 2] = t;
    }
  }
  return g;
}

/** Any surface: fn(u, v) gives a point. Normals come from the surface itself. */
export function sheet(fn, nu, nv, lu = 1, lv = 1) {
  const g = empty(),
    e = 1e-3;
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const u = i / nu,
        v = j / nv,
        a = fn(u, v),
        b = fn(u + e, v),
        c = fn(u, v + e);
      const ux = b[0] - a[0],
        uy = b[1] - a[1],
        uz = b[2] - a[2],
        vx = c[0] - a[0],
        vy = c[1] - a[1],
        vz = c[2] - a[2];
      const nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      g.p.push(a[0], a[1], a[2]);
      g.n.push(nx / l, ny / l, nz / l);
      g.uv.push(u * lu, v * lv);
    }
  }
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i,
        c = a + nu + 1;
      g.i.push(a, a + 1, c + 1, a, c + 1, c);
    }
  }
  return g;
}

/** Ball or egg standing on its lowest point. */
export function ball(rx, ry = rx, seg = 10, rows = 7, opt = {}) {
  rows = sides(rows);
  const prof = [];
  for (let j = 0; j <= rows; j++) {
    const a = -Math.PI / 2 + (Math.PI * j) / rows;
    prof.push([Math.max(0, Math.cos(a)) * rx, ry + Math.sin(a) * ry]);
  }
  prof[0][0] = prof[rows][0] = 0;
  return lathe(prof, seg, opt);
}

/** Heap of spice or grain: steep sides, rounded tip. */
export function heap(r, h, seg = 16, rows = 6, seed = 0) {
  const prof = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    prof.push([r * (1 - t) ** 0.92, h * (t < 0.92 ? t * 1.03 : 0.948 + (t - 0.92) * 0.65)]);
  }
  return lathe(prof, seg, { wobble: 0.07, seed });
}

/** The Timurid pointed arch: height above the springing at t = -1..1 across the opening. */
export const archCurve = (t) => {
  const a = Math.min(1, Math.abs(t));
  return (1 - 0.3 * a) * Math.sqrt(Math.max(0, 1 - a ** 2.7));
};

/**
 * Wall with one arched opening. Stands on y = 0, front at z = 0, thickness goes to -z.
 * w, h: wall. aw: opening width. sill, spring, rise: heights of the opening.
 */
export function archWall({ w, h, aw, sill = 0, spring, rise, depth = 0.4, n = 14, back = true, sides = true }) {
  const g = empty(),
    W = w / 2,
    A = aw / 2,
    D = -depth;
  const face = (z, s) => {
    const q = (x0, y00, x1, y10, y11, y01) => {
      const a = [x0, y00, z],
        b = [x1, y10, z],
        c = [x1, y11, z],
        d = [x0, y01, z];
      const uv = [x0, y00, x1, y10, x1, y11, x0, y01];
      if (s > 0) quad(g, a, b, c, d, uv);
      else quad(g, b, a, d, c, [x1, y10, x0, y00, x0, y01, x1, y11]);
    };
    if (W > A) {
      q(-W, 0, -A, 0, h, h);
      q(A, 0, W, 0, h, h);
    }
    if (sill > 0) q(-A, 0, A, 0, sill, sill);
    for (let i = 0; i < n; i++) {
      const t0 = Math.sin((i / n - 0.5) * Math.PI),
        t1 = Math.sin(((i + 1) / n - 0.5) * Math.PI);
      q(t0 * A, spring + rise * archCurve(t0), t1 * A, spring + rise * archCurve(t1), h, h);
    }
  };
  face(0, 1);
  if (back) face(D, -1);
  const line = [
    [-A, sill],
    [-A, spring],
  ];
  for (let i = 1; i < n; i++) {
    const t = Math.sin((i / n - 0.5) * Math.PI);
    line.push([t * A, spring + rise * archCurve(t)]);
  }
  line.push([A, spring], [A, sill]);
  let run = 0;
  for (let i = 0; i < line.length - 1; i++) {
    // inside of the arch
    const [x0, y0] = line[i],
      [x1, y1] = line[i + 1],
      l = Math.hypot(x1 - x0, y1 - y0);
    quad(g, [x0, y0, 0], [x0, y0, D], [x1, y1, D], [x1, y1, 0], [depth, run, 0, run, 0, run + l, depth, run + l]);
    run += l;
  }
  if (sill > 0) quad(g, [-A, sill, 0], [A, sill, 0], [A, sill, D], [-A, sill, D], [0, 0, aw, 0, aw, depth, 0, depth]);
  if (sides) {
    quad(g, [W, 0, 0], [W, 0, D], [W, h, D], [W, h, 0], [0, 0, depth, 0, depth, h, 0, h]);
    quad(g, [-W, 0, D], [-W, 0, 0], [-W, h, 0], [-W, h, D], [0, 0, depth, 0, depth, h, 0, h]);
  }
  quad(g, [-W, h, 0], [W, h, 0], [W, h, D], [-W, h, D], [0, 0, w, 0, w, depth, 0, depth]);
  return g;
}

/** Filled arch shape, facing +z: a blind window, a door leaf, a tile panel. */
export function archFill({ aw, sill = 0, spring, rise, n = 14 }) {
  const g = empty(),
    A = aw / 2;
  for (let i = 0; i < n; i++) {
    const t0 = Math.sin((i / n - 0.5) * Math.PI),
      t1 = Math.sin(((i + 1) / n - 0.5) * Math.PI),
      y0 = spring + rise * archCurve(t0),
      y1 = spring + rise * archCurve(t1);
    quad(g, [t0 * A, sill, 0], [t1 * A, sill, 0], [t1 * A, y1, 0], [t0 * A, y0, 0], [t0 * A, sill, t1 * A, sill, t1 * A, y1, t0 * A, y0]);
  }
  return g;
}

/** Flat panel facing +z, standing on y = 0. unit: UVs 0..1 instead of metres. */
export function panel(w, h, unit = false) {
  const g = empty(),
    W = w / 2;
  quad(g, [-W, 0, 0], [W, 0, 0], [W, h, 0], [-W, h, 0], unit ? [0, 0, 1, 0, 1, 1, 0, 1] : [0, 0, w, 0, w, h, 0, h]);
  return g;
}
export { empty, quad };
