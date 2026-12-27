import { archHeight, archPath, box2, offsetPath } from './arch.js';
import { panelUV, rect, reveal, strip, wall, writing } from './walls.js';

/** The niche line drawn in the panel tiles (3 x 7 m, see tools/tiles/draw/bannai.js), so relief and pattern meet exactly. */
const NICHE = (() => {
  const curve = (a, b, c, d, n = 9) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n,
        m = 1 - t;
      return [0, 1].map((k) => m * m * m * a[k] + 3 * m * m * t * b[k] + 3 * m * t * t * c[k] + t * t * t * d[k]);
    });
  const left = curve([0.17, 5.38], [0.17, 6.0], [0.51, 6.18], [1.5, 6.7]);
  const right = left
    .slice(0, -1)
    .reverse()
    .map(([x, y]) => [3 - x, y]);
  return offsetPath([[0.17, 0.17], ...left, ...right, [2.83, 0.17]], -0.03);
})();

/**
 * One tall tiled bay: a sunk rectangle with a pointed niche cut deeper into it.
 * The caller leaves a hole box2(x0, y0, x1, y1) in the wall. Height left over above the
 * panel is filled with a line of writing.
 */
export function panelBay(b, f, x0, y0, x1, y1, { panel, n = 0, sink = 0.07, depth = 0.34 } = {}) {
  const w = x1 - x0,
    full = (w * 7) / 3,
    h = y1 - y0 - full > 0.5 ? full : y1 - y0;
  const at = n - sink,
    back = n - depth,
    top = y0 + h,
    uv = panelUV(x0, y0, x1, top);
  const path = NICHE.map(([x, y]) => [x0 + (x * w) / 3, y0 + (y * h) / 7]),
    sill = [path.at(-1), path[0]];
  reveal(b, 'brick_plain', f, box2(x0, y0, x1, y1), n, at, { closed: true, ao1: 0.9 });
  wall(b, panel, f, box2(x0, y0, x1, top), [path], { n: at, ao: 0.93, uv });
  wall(b, panel, f, path, [], { n: back, ao: 0.84, uv });
  reveal(b, 'brick_plain', f, path, at, back, { ao1: 0.62 });
  reveal(b, 'marble', f, sill, at, back, { ao1: 0.7 });
  b.flat(() => strip(b, 'brick_plain', f, path, -0.035, 0.035, at, at + 0.035, { uvScale: 1, bevel: 0.03 }));
  if (y1 - top < 0.5) return;
  // a square kufic label, 2 : 1, centred in what is left
  const room = y1 - top,
    wide = Math.min(w - 0.5, (room - 0.42) * 2),
    cx = (x0 + x1) / 2,
    cy = (top + y1) / 2 - 0.02,
    a = wide / 2,
    c = wide / 4;
  rect(b, 'brick_plain', f, x0, top, x1, y1, { n: at });
  strip(
    b,
    'mosaic_border',
    f,
    [
      [cx - a, cy - c],
      [cx - a, cy + c],
      [cx + a, cy + c],
      [cx + a, cy - c],
    ],
    0,
    0.15,
    at,
    at + 0.05,
    {
      closed: true,
    },
  );
  writing(b, 'kufic_band', f, cx - a, cy - c, cx + a, cy + c, at + 0.02);
}

/** A deep arched recess: side walls, vault, floor, and whatever `back` puts at the end of it. */
export function room(
  b,
  f,
  { x: cx = 0, ...rest },
  depth,
  { n = 0, lining = 'brick_plain', floor = 'paving', ao1 = 0.35, back, steps = 3, backMaterial = 'plaster', holes = [] } = {},
) {
  const arch = { x: cx, ...rest },
    path = archPath(arch);
  reveal(b, lining, f, path, n, n - depth, { steps, ao1 });
  if (floor) {
    const g = f.moved(0, arch.base, n),
      s = b.sheet(floor),
      p = (x, d, ao) => s.add(g.at(x, 0, -d), [0, 1, 0], x, -d, ao);
    s.quad(p(arch.x - arch.half, 0, 1), p(arch.x + arch.half, 0, 1), p(arch.x + arch.half, depth, ao1), p(arch.x - arch.half, depth, ao1));
  }
  if (backMaterial) wall(b, backMaterial, f, path, holes, { n: n - depth, ao: ao1 * 1.05 });
  back?.(n - depth);
}

/** Flat back-to-front half vault over a rectangular iwan, covered with one net of pattern. */
export function halfVault(
  b,
  material,
  f,
  { x = 0, half, spring, apex },
  n0,
  n1,
  { columns = 40, rows = 18, scale = 1, ao = () => 1 } = {},
) {
  const s = b.sheet(material),
    H = archHeight(half, apex - spring),
    depth = n0 - n1,
    ids = [];
  // t runs from the back wall (0) to the front edge (1) along a quarter curve
  const curve = (t) => {
    const a = (t * Math.PI) / 2;
    return [1 - Math.cos(a), Math.sin(a) ** 0.86];
  };
  const point = (u, t) => {
    const [d, h] = curve(t),
      px = u * half;
    return [px, spring + H(px) * h, n1 + depth * d];
  };
  const across = (i) => -Math.cos((i / columns) * Math.PI);
  // true width of the curved surface from the centre line outward, so the net is not squeezed at the sides
  const spread = Array.from({ length: rows + 1 }, (_, j) => {
    const line = Array.from({ length: columns + 1 }, (_, i) => point(across(i), j / rows)),
      out = [0];
    for (let i = 1; i <= columns; i++) out.push(out[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    return out.map((l) => l - out[columns] / 2);
  });
  for (let i = 0; i <= columns; i++) {
    const u = across(i),
      col = [];
    let v = 0,
      last = null;
    for (let j = 0; j <= rows; j++) {
      const t = j / rows,
        p = point(u, t);
      if (last) v += Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]);
      last = p;
      const e = 0.012,
        a = point(Math.max(-1, u - e), t),
        c = point(Math.min(1, u + e), t),
        d = point(u, Math.max(0, t - e)),
        g = point(u, Math.min(1, t + e));
      const q = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
        r = [g[0] - d[0], g[1] - d[1], g[2] - d[2]];
      let m = [q[1] * r[2] - q[2] * r[1], q[2] * r[0] - q[0] * r[2], q[0] * r[1] - q[1] * r[0]];
      const l = Math.hypot(...m);
      m = l > 1e-9 ? m.map((k) => k / l) : [0, -1, 0];
      if (m[2] < 0 || (Math.abs(m[2]) < 1e-6 && m[1] > 0)) m = m.map((k) => -k);
      col.push(s.add(f.at(x + p[0], p[1], p[2]), f.dir(...m), (x + spread[j][i]) / scale, (spring + v) / scale, ao(t)));
    }
    ids.push(col);
  }
  for (let i = 0; i < columns; i++) for (let j = 0; j < rows; j++) s.quad(ids[i][j], ids[i + 1][j], ids[i + 1][j + 1], ids[i][j + 1]);
}

/** Double door in a frame, optionally ajar, with a lattice light above it. */
export function doorway(b, f, x, y0, width, height, n, { lattice = 0, ao = 0.6 } = {}) {
  const h = width / 2,
    jamb = 0.13;
  strip(
    b,
    'wood_carved',
    f,
    [
      [x - h, y0],
      [x - h, y0 + height],
      [x + h, y0 + height],
      [x + h, y0],
    ],
    0,
    jamb,
    n,
    n + 0.1,
    { uvScale: 1 },
  );
  rect(b, 'door', f, x - h, y0, x + h, y0 + height, { n: n + 0.03, ao, uv: panelUV(x - h, y0, x + h, y0 + height) });
  if (lattice) {
    const base = y0 + height + jamb + 0.25,
      path = archPath({ x, base, half: h, spring: base + lattice - h * 1.1, apex: base + lattice, steps: 8 });
    archedWindow(b, f, path, n, ao);
  }
}

/** Arched window: dark recess with a pierced screen and a warm room behind it. */
export function archedWindow(b, f, path, n, ao = 0.7) {
  wall(b, 'glow', f, path, [], { n: n + 0.012, ao: 1 });
  wall(b, 'lattice', f, path, [], { n: n + 0.07, ao });
  strip(b, 'brick_plain', f, path, 0, 0.09, n, n + 0.12, { uvScale: 1 });
}
