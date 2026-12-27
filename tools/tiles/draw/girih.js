/**
 * The star field above the great arch, built the way Timurid masters built it: lay an invisible net of
 * polygons, then send two lines through the middle of every edge at one fixed angle. Where the lines meet
 * they make the stars, and the pieces left between them are the ivory kites.
 *
 * The photograph shows 16-pointed rosettes on a square net 4.1 m apart, an 8-pointed star in the middle of
 * every four, and five-pointed stars between. The net is therefore 16-gons, octagons and pentagons.
 */
import { Slab, C, TAU, polar, polygon, line, disc, random } from './kit.js';
import { flower, bud, leaf } from './floral.js';

const RHO = 0.41,
  OCT = 0.165,
  TOP = 0.21; // corner radii of the 16-gon and octagon, and the pentagon tip
const ANGLE = (61 * Math.PI) / 180; // the angle of the lines against each edge
const STRAP = 0.025;

const add = (a, b) => [a[0] + b[0], a[1] + b[1]],
  sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const scale = (a, k) => [a[0] * k, a[1] * k],
  half = (a, b) => scale(add(a, b), 0.5);
const turn = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const unit = (a) => scale(a, 1 / Math.hypot(...a));

function meet(p, d, q, e) {
  const k = d[0] * e[1] - d[1] * e[0],
    r = sub(q, p);
  return add(p, scale(d, (r[0] * e[1] - r[1] * e[0]) / k));
}

/** One net cell: 16-gon on the corner, octagon in the middle, pentagons around it. Side length 1. */
function net() {
  const cells = [{ kind: 16, at: [0, 0], points: Array.from({ length: 16 }, (_, i) => polar(RHO, (i * TAU) / 16)) }];
  const mid = [0.5, 0.5];
  cells.push({ kind: 8, at: mid, points: Array.from({ length: 8 }, (_, i) => polar(OCT, (i * TAU) / 8, ...mid)) });
  const v1 = polar(RHO, TAU / 16),
    v2 = polar(RHO, TAU / 8);
  const low = [[RHO, 0], [1 - RHO, 0], [1 - v1[0], v1[1]], [0.5, TOP], v1];
  const side = [v1, [0.5, TOP], [0.5, 0.5 - OCT], polar(OCT, (TAU * 5) / 8, ...mid), v2];
  const flip = (pts) => pts.map(([x, y]) => [1 - x, y]).reverse();
  for (let q = 0; q < 4; q++)
    for (const pts of [low, side, flip(side)]) {
      const points = pts.map((p) => add(mid, turn(sub(p, mid), (q * TAU) / 4)));
      cells.push({ kind: 5, at: scale(points.reduce(add), 1 / 5), points });
    }
  return cells;
}

/** The star inside one polygon: tips on the edge middles, notches where neighbouring lines meet. */
function star({ points }) {
  const n = points.length,
    edges = points.map((p, i) => {
      const next = points[(i + 1) % n],
        along = unit(sub(next, p));
      return { m: half(p, next), forward: turn(along, ANGLE), back: turn(along, Math.PI - ANGLE) };
    });
  const tips = edges.map((e) => e.m);
  const notches = edges.map((e, i) => {
    const f = edges[(i + 1) % n];
    return meet(e.m, e.forward, f.m, f.back);
  });
  return { edges, tips, notches, outline: tips.flatMap((t, i) => [t, notches[i]]) };
}

/** Ivory kites: one around every corner of the net. */
function kites(cells, origins) {
  const key = ([x, y]) => `${Math.round(x * 2000)},${Math.round(y * 2000)}`,
    corners = new Map();
  for (const o of origins)
    for (const cell of cells) {
      const { tips, notches } = cell.star,
        n = cell.points.length;
      cell.points.forEach((p, i) => {
        const c = add(p, o),
          k = key(c);
        if (!corners.has(k)) corners.set(k, { c, around: new Map(), cells: new Set() });
        const entry = corners.get(k);
        entry.cells.add(`${key(add(cell.at, o))}`);
        for (const q of [tips[(i + n - 1) % n], notches[(i + n - 1) % n], tips[i]]) {
          const w = add(q, o);
          entry.around.set(key(w), w);
        }
      });
    }
  return [...corners.values()]
    .filter((e) => e.cells.size === 3)
    .map(({ c, around }) => ({
      c,
      points: [...around.values()].sort((a, b) => Math.atan2(a[1] - c[1], a[0] - c[0]) - Math.atan2(b[1] - c[1], b[0] - c[0])),
    }));
}

function rosette(slab, at, A) {
  const g = (r) => r * A;
  const ring = (n, r, off, fn) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + off) * TAU) / n;
      fn(...polar(g(r), a, ...at), a);
    }
  };
  ring(16, 0.312, 0.5, (x, y, a) => {
    slab.ribbon(line([polar(g(0.24), a, ...at), polar(g(0.35), a, ...at)]), 0.012, { color: C.turquoise, joint: 0.002 });
    for (const s of [-1, 1]) {
      leaf(slab, ...polar(g(0.246), a, ...at), a + s * 0.5, g(0.046), s, '#2a6d99');
      leaf(slab, ...polar(g(0.336), a, ...at), a + s * 0.25, g(0.034), s, '#2a6d99');
    }
    bud(slab, x, y, g(0.026), a, { petal: C.white, heart: C.ochre, leaf: C.turquoise });
  });
  ring(16, 0.268, 0, (x, y, a) => flower(slab, x, y, g(0.0135), 5, { petal: C.white, inner: null, heart: C.ochre, turn: a }));
  slab.piece(disc(...at, g(0.238)), { color: C.turquoise, joint: 0.006, lean: 0 });
  slab.piece(disc(...at, g(0.228)), { color: C.deep, joint: 0.004, lean: 0 });
  ring(32, 0.2145, 0.5, (x, y) => slab.piece(disc(x, y, g(0.0075)), { color: C.white, joint: 0.002 }));
  slab.piece(disc(...at, g(0.2)), { color: C.white, joint: 0.003, lean: 0 });
  ring(16, 0, 0, (x, y, a) => {
    const wedge = [
      ...[-2, -1, 0, 1, 2].map((k) => polar(g(0.194), a + (k * TAU) / 64, ...at)),
      polar(g(0.09), a + TAU / 32, ...at),
      polar(g(0.09), a - TAU / 32, ...at),
    ];
    slab.piece(polygon(wedge), { color: C.plum, joint: 0.005, jointColor: C.sky, vary: 0.12 });
  });
  ring(16, 0.158, 0, (x, y, a) => bud(slab, x, y, g(0.022), a, { petal: C.white, heart: C.ochre, leaf: C.turquoise }));
  ring(16, 0.108, 0.5, (x, y) => slab.piece(disc(x, y, g(0.0065)), { color: C.turquoise, joint: 0.002 }));
  slab.piece(disc(...at, g(0.092)), { color: C.white, joint: 0.004, lean: 0 });
  slab.piece(disc(...at, g(0.08)), { color: C.navy, joint: 0.003, lean: 0 });
  flower(slab, ...at, g(0.066), 8, { petal: C.turquoise, inner: C.white, heart: C.ochre });
}

export function girihStars({ metres, px }) {
  const slab = new Slab({ px, metres, wrap: true, ground: C.grout, look: { relief: 0.006, jointH: 0.72, mottle: 0.1, quality: 84 } });
  const A = metres[0] / Math.SQRT2; // the net stands on its corner inside the square repeat
  const place = (p) => {
    const [x, y] = turn(scale(p, A), TAU / 8);
    return [x, y];
  };
  const cells = net().map((c) => ({ ...c, star: star(c) }));
  const origins = [];
  for (let i = -1; i <= 3; i++) for (let j = -3; j <= 2; j++) origins.push([i, j]);
  const inView = ([x, y]) => x > -1 && y > -1 && x < metres[0] + 1 && y < metres[1] + 1;
  const all = (fn) => {
    for (const o of origins)
      for (const c of cells) {
        const at = place(add(c.at, o));
        if (inView(at) || c.kind === 16) fn(c, (p) => place(add(p, o)), at);
      }
  };

  // everything is computed for the plane, so one pass is enough: the pattern repeats by construction.
  // tone comes from position modulo the repeat, so both sides of a seam match
  const seedAt = ([x, y]) => {
    const f = (v, m) => Math.round(((((v / m) % 1) + 1.0001) % 1) * 512) % 512;
    return f(x, metres[0]) * 517 + f(y, metres[1]) * 31 + 7;
  };
  const lay = (at, fn) => {
    slab.rnd = random(seedAt(at));
    fn();
  };

  for (const { c, points } of kites(cells, origins)) {
    const at = place(c);
    if (!inView(at)) continue;
    const pts = points.map(place);
    lay(at, () => {
      slab.piece(polygon(pts), { color: C.ivory, glaze: 0.45, rough: 0.42, joint: 0.004, vary: 0.13 });
      const inner = pts.map((p) => add(at, scale(sub(p, at), 0.62)));
      slab.each((g) => {
        g.lineCap = 'round';
      });
      slab.paint(
        (g) => {
          g.lineWidth = 0.007;
          g.stroke(polygon(inner));
        },
        { color: '#c9b083', h: 0.55, glaze: 0.2, rough: 0.6 },
        [128, 128],
      );
      flower(slab, ...at, 0.034, 6, { petal: '#d8c08f', inner: null, heart: C.turquoise, joint: 0.002 });
    });
  }
  all((cell, map, at) =>
    lay(at, () => {
      const outline = cell.star.outline.map(map),
        reach = Math.max(...outline.map((p) => Math.hypot(...sub(p, at))));
      slab.mosaic(polygon(outline), [at[0] - reach, at[1] - reach, reach * 2, reach * 2], {
        color: cell.kind !== 5 || slab.rnd() < 0.7 ? C.navy : C.plum,
        size: cell.kind === 16 ? 0.13 : 0.085,
        vary: 0.2,
      });
      if (cell.kind === 5)
        for (const t of cell.star.tips) {
          const v = sub(map(t), at),
            a = Math.atan2(v[1], v[0]);
          slab.piece(disc(...add(at, scale(v, 0.66)), 0.0085), { color: C.turquoise, joint: 0.002 });
          for (const s of [-1, 1]) leaf(slab, ...polar(0.05, a + 0.62, ...at), a + 0.62 + s * 0.5, 0.042, s, C.turquoise);
        }
      if (cell.kind === 5)
        flower(slab, ...at, 0.06, 5, {
          petal: C.white,
          inner: C.turquoise,
          heart: C.ochre,
          turn: Math.atan2(...sub(map(cell.star.tips[0]), at).reverse()),
        });
      if (cell.kind === 8) {
        flower(slab, ...at, 0.15, 8, { petal: C.turquoise, inner: C.white, heart: C.ochre });
        for (const t of cell.star.tips) {
          const [x, y] = add(at, scale(sub(map(t), at), 0.72));
          slab.piece(disc(x, y, 0.016), { color: C.white, joint: 0.002 });
        }
      }
      if (cell.kind === 16) rosette(slab, at, A);
    }),
  );

  // strapwork, then the crossings again so that each strap goes over, under, over
  const strap = (path) => {
    slab.ribbon(path, STRAP, { color: C.turquoise, joint: 0.006, jointColor: C.white });
  };
  const parts = [];
  all((cell, map) => cell.star.tips.forEach((t, i, tips) => parts.push([t, cell.star.notches[i], tips[(i + 1) % tips.length]].map(map))));
  slab.each((g) => {
    g.lineCap = 'round';
  });
  for (const p of parts) slab.ribbon(line(p), STRAP, { color: C.turquoise, joint: 0.006, jointColor: C.white, cap: 'round' });
  for (const p of parts)
    slab.paint(
      (g) => {
        g.lineWidth = STRAP;
        g.stroke(line(p));
      },
      { color: C.turquoise, h: 1, glaze: 1, rough: 0.2 },
      [128, 128],
    );
  all((cell, map) =>
    cell.star.edges.forEach(({ m, forward }) => strap(line([add(m, scale(forward, 0.021)), sub(m, scale(forward, 0.021))].map(map)))),
  );
  return slab;
}
