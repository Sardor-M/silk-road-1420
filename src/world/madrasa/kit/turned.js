import { tileOf } from './tiles.js';
import { pathLengths } from './arch.js';

/**
 * A turned (lathe) surface round a vertical axis. The pattern holds a whole number of
 * repeats round the axis and shrinks evenly as the shaft narrows, so it is never stretched.
 */
export function turned(
  b,
  material,
  x,
  z,
  profile,
  { segments = 64, repeats, v0 = 0, lobes = 0, lobeDepth = 0, ao = 1, bandHeight, stretch = 1 } = {},
) {
  const s = b.sheet(material),
    tile = tileOf(material),
    mean = profile.reduce((a, p) => a + p[0], 0) / profile.length;
  const round = repeats ?? Math.max(1, Math.round((2 * Math.PI * mean) / tile.w));
  const len = pathLengths(profile),
    rows = [];
  let v = v0;
  const vs = profile.map((p, i) => {
    if (i) {
      const r = Math.max(0.05, (p[0] + profile[i - 1][0]) / 2);
      v += (((len[i] - len[i - 1]) * round * tile.w) / (2 * Math.PI * r)) * stretch;
    }
    return v;
  });
  if (bandHeight) {
    const k = tile.h / (vs.at(-1) - v0);
    for (let i = 0; i < vs.length; i++) vs[i] = v0 + (vs[i] - v0) * k;
  } // writing fills its band exactly
  const slope = (i) => {
    const a = profile[Math.max(0, i - 1)],
      c = profile[Math.min(profile.length - 1, i + 1)],
      l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    return [(c[1] - a[1]) / l, -(c[0] - a[0]) / l];
  };
  const lobe = (a) => (lobes ? Math.abs(Math.cos((a * lobes) / 2)) : 1);
  for (let i = 0; i < profile.length; i++) {
    const [r, y] = profile[i],
      [nr, ny] = slope(i),
      row = [];
    for (let j = 0; j <= segments; j++) {
      const a = (j / segments) * Math.PI * 2,
        bulge = r * (1 - lobeDepth * (1 - lobe(a) ** 0.7));
      // tilt of the normal across a lobe
      const da = 1e-3,
        slopeA = lobes ? (r * lobeDepth * (lobe(a + da) ** 0.7 - lobe(a - da) ** 0.7)) / (2 * da * Math.max(r, 0.05)) : 0,
        t = Math.max(-1.6, Math.min(1.6, -slopeA));
      const c = Math.cos(a),
        q = Math.sin(a);
      const nx = nr * c - t * q * nr,
        nz = nr * q + t * c * nr,
        l = Math.hypot(nx, ny, nz) || 1;
      row.push(
        s.add(
          [x + bulge * c, y, z + bulge * q],
          [nx / l, ny / l, nz / l],
          (1 - j / segments) * round * tile.w,
          vs[i],
          ao * (lobes ? 0.72 + 0.28 * lobe(a) : 1),
        ),
      );
    }
    rows.push(row);
  }
  for (let i = 0; i + 1 < rows.length; i++) {
    for (let j = 0; j < segments; j++) s.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]);
  }
  return vs.at(-1);
}

/** Flat ring or disc facing up or down. */
export function ring(b, material, x, z, r0, r1, y, up = true, { segments = 64, ao = 1 } = {}) {
  const s = b.sheet(material),
    n = [0, up ? 1 : -1, 0];
  let prev = null;
  for (let j = 0; j <= segments; j++) {
    const a = (j / segments) * Math.PI * 2,
      c = Math.cos(a),
      q = Math.sin(a);
    const row = [r0, r1].map((r) => s.add([x + r * c, y, z + r * q], n, r * c, r * q * (up ? -1 : 1), ao));
    if (prev) s.quad(prev[0], prev[1], row[1], row[0]);
    prev = row;
  }
}

/**
 * Twisted rope along a line in a wall's plane. The mesh follows the strands,
 * so the grooves stay crisp at any distance.
 *   strands, turn: number of strands and metres per full turn (sign sets the hand)
 *   periods: how many times the slanting stripe of the tile goes round; stripes follow the strands
 */
export function rope(
  b,
  material,
  f,
  path,
  radius,
  { n = 0, strands = 6, turn = 2.2, periods = 3, step = 0.11, detail = 5, mirrorAt = null, hide = -0.75 } = {},
) {
  const s = b.sheet(material),
    tile = tileOf(material),
    len = pathLengths(path),
    total = len.at(-1),
    rows = [];
  const count = Math.ceil(total / step),
    around = strands * detail,
    wrap = (periods * tile.w) / (2 * Math.PI);
  let k = 0;
  for (let i = 0; i <= count; i++) {
    const d = (total * i) / count;
    while (k < len.length - 2 && len[k + 1] < d) k++;
    const [ax, ay] = path[k],
      [bx, by] = path[k + 1],
      l = len[k + 1] - len[k] || 1,
      t = (d - len[k]) / l;
    const x = ax + (bx - ax) * t,
      y = ay + (by - ay) * t;
    // average the direction over a short distance so that the tube bends smoothly
    const [tx, ty] = tangent(path, len, d, radius * 0.6),
      px = -ty,
      py = tx;
    const spin = (mirrorAt === null || d < mirrorAt ? d : 2 * mirrorAt - d) * ((2 * Math.PI) / turn),
      row = [];
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * 2 * Math.PI,
        g = Math.abs(Math.sin((a * strands) / 2)),
        r = radius * (0.8 + 0.2 * g ** 0.62);
      const th = a + spin,
        c = Math.cos(th),
        q = Math.sin(th);
      const lean = (Math.cos((a * strands) / 2) * Math.sign(Math.sin((a * strands) / 2)) || 0) * -0.75; // strands are round, not flat
      const cn = Math.cos(th + lean),
        sn = Math.sin(th + lean);
      row.push({
        id: s.add(
          f.at(x + px * r * c, y + py * r * c, n + r * q),
          f.dir(px * cn, py * cn, sn),
          (a + spin) * wrap,
          spin * wrap,
          0.5 + 0.5 * g ** 0.5,
        ),
        q,
      });
    }
    rows.push(row);
  }
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < around; j++) {
      const a = rows[i][j],
        c = rows[i][j + 1],
        d = rows[i + 1][j + 1],
        e = rows[i + 1][j];
      if (Math.max(a.q, c.q, d.q, e.q) > hide) s.quad(a.id, c.id, d.id, e.id);
    }
  }
}
function tangent(path, len, d, reach) {
  const at = (q) => {
    q = Math.max(0, Math.min(len.at(-1), q));
    let i = 0;
    while (i < len.length - 2 && len[i + 1] < q) i++;
    const t = (q - len[i]) / (len[i + 1] - len[i] || 1);
    return [path[i][0] + (path[i + 1][0] - path[i][0]) * t, path[i][1] + (path[i + 1][1] - path[i][1]) * t];
  };
  const a = at(d - reach),
    c = at(d + reach),
    l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
  return [(c[0] - a[0]) / l, (c[1] - a[1]) / l];
}

/**
 * One tier of muqarnas: a ring of small pointed half-domes that carries the stone outward
 * from radius r0 to r1. Tiers are stacked with half a cell of offset. `hollow` is how deep each is scooped, in metres.
 * `plain` is the place in the tile for unpatterned stone, which is then laid in true metres.
 */
export function muqarnasTier(b, material, x, z, r0, r1, y0, y1, cells, half, { across = 8, up = 6, hollow = 0.05, plain = null } = {}) {
  const s = b.sheet(material),
    H = y1 - y0,
    width = (2 * Math.PI) / cells,
    tile = tileOf(material);
  // each cell shows whole repeats
  const [u0, v0] = plain ?? [0, 0],
    scale = plain ? width * r1 : Math.max(1, Math.round((width * r1) / tile.w)) * tile.w;
  const mouth = (q) => 0.1 + 0.8 * (1 - Math.abs(q) ** 1.7) ** 0.8; // pointed outline of the niche
  for (let c = 0; c < cells; c++) {
    const mid = (c + (half ? 0.5 : 0)) * width,
      grid = [];
    const point = (q, t) => {
      const a = mid + (q * width) / 2,
        m = mouth(q),
        k = Math.min(1, t);
      const r = t <= 1 ? r0 + (r1 - r0) * (1 - Math.sqrt(Math.max(0, 1 - k * k))) - hollow * (1 - q * q) * Math.sin(Math.PI * k) : r1;
      return [x + r * Math.cos(a), y0 + H * (t <= 1 ? m * k : m + (1 - m) * (t - 1)), z + r * Math.sin(a)];
    };
    const normal = (q, t) => {
      const e = 0.02,
        A = point(q - e, t),
        B = point(q + e, t),
        C = point(q, Math.max(0, t - e)),
        D = point(q, Math.min(2, t + e));
      const u = B.map((v, i) => v - A[i]),
        w = D.map((v, i) => v - C[i]);
      let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const l = Math.hypot(...n) || 1,
        a = mid + (q * width) / 2;
      n = n.map((v) => v / l);
      return n[0] * Math.cos(a) + n[2] * Math.sin(a) - n[1] * 0.6 < 0 ? n.map((v) => -v) : n;
    };
    for (let i = 0; i <= across; i++) {
      const q = -1 + (2 * i) / across,
        col = [];
      let v = 0,
        last = point(q, 0);
      const climb = (p) => {
        v += Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]);
        last = p;
        return v0 + v * (scale / (width * r1));
      };
      for (let j = 0; j <= up; j++) {
        const t = Math.sin(((j / up) * Math.PI) / 2),
          p = point(q, t);
        col.push(
          s.add(
            p,
            normal(Math.max(-0.97, Math.min(0.97, q)), Math.min(t, 0.985)),
            u0 + (0.5 - q / 2) * scale,
            climb(p),
            0.35 + 0.6 * t * (0.5 + 0.5 * q * q),
          ),
        );
      }
      const a = mid + (q * width) / 2,
        out = [Math.cos(a), 0, Math.sin(a)];
      for (const t of [1, 2]) {
        const p = point(q, t);
        col.push(s.add(p, out, u0 + (0.5 - q / 2) * scale, climb(p), 1));
      }
      grid.push(col);
    }
    for (let i = 0; i < across; i++) {
      for (let j = 0; j <= up + 1; j++) if (j !== up) s.quad(grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]);
    }
  }
}
