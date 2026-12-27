/**
 * Geometry of a ten-pointed star pattern, the way the tile cutters built it:
 * decagons and "bow ties" laid edge to edge, with a strap crossing the middle of every edge at 54 degrees.
 * Everything is in units of one edge.
 */
const TAU = Math.PI * 2;
export const APOTHEM = 0.5 / Math.tan(Math.PI / 10);
const CROSSING = (54 * Math.PI) / 180;

const middle = (i) => {
  const a = (i * TAU) / 10;
  return [Math.cos(a) * APOTHEM, Math.sin(a) * APOTHEM];
};

/** Where the lines p + s·u and q + t·v meet. */
function meet(p, u, q, v) {
  const d = u[0] * v[1] - u[1] * v[0];
  if (Math.abs(d) < 1e-9) return null;
  const s = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / d;
  const t = ((q[0] - p[0]) * u[1] - (q[1] - p[1]) * u[0]) / d;
  return s > 1e-6 && t > 1e-6 ? { point: [p[0] + u[0] * s, p[1] + u[1] * s], s, t } : null;
}

/** The two straps that enter a tile through the middle of an edge whose inward normal points along `inward`. */
const straps = (inward) =>
  [1, -1].map((side) => {
    const a = inward + side * (Math.PI / 2 - CROSSING);
    return [Math.cos(a), Math.sin(a)];
  });

/** Outline of the star inside one decagon: 20 points, tips first. */
export const STAR = (() => {
  const points = [];
  for (let i = 0; i < 10; i++) {
    const p = middle(i),
      q = middle(i + 1);
    const a = (i * TAU) / 10 + Math.PI,
      b = ((i + 1) * TAU) / 10 + Math.PI;
    const hit = straps(a)
      .flatMap((u) => straps(b).map((v) => meet(p, u, q, v)))
      .filter(Boolean)
      .sort((m, n) => m.s + m.t - n.s - n.t)[0];
    points.push(p, hit.point);
  }
  return points;
})();

export const DECAGON = Array.from({ length: 10 }, (_, i) => {
  const a = ((i + 0.5) * TAU) / 10,
    r = 0.5 / Math.sin(Math.PI / 10);
  return [Math.cos(a) * r, Math.sin(a) * r];
});

const D = APOTHEM * 2;
const V1 = [D, 0],
  V2 = [Math.cos(TAU / 5) * D, Math.sin(TAU / 5) * D];

/**
 * The gap between four decagons is a "bow tie". A strap crossing the end edge runs straight to the middle of both side
 * edges, and the side straps meet near the waist, so each half holds one kite. Relative to a decagon centre.
 */
export const KITES = (() => {
  const centre = [(V1[0] + V2[0]) / 2, (V1[1] + V2[1]) / 2];
  const end = middle(1),
    left = middle(8).map((v, i) => v + V2[i]),
    right = middle(4).map((v, i) => v + V1[i]);
  const crossings = straps((8 * TAU) / 10).flatMap((u) => straps((4 * TAU) / 10).map((v) => meet(left, u, right, v)));
  const waist = crossings.filter(Boolean).sort((m, n) => m.s - n.s)[0].point;
  const kite = [end, right, waist, left];
  return [kite, kite.map(([x, y]) => [centre[0] * 2 - x, centre[1] * 2 - y])];
})();

/** Outline of that bow tie itself. */
export const BOWTIE = (() => {
  const near = (o, k) => DECAGON[k].map((v, i) => v + o[i]);
  const far = [V1[0] + V2[0], V1[1] + V2[1]];
  return [near([0, 0], 0), near([0, 0], 1), near(V2, 8), near(far, 5), near(far, 6), near(V1, 3)];
})();

/** Every tile within `reach` edges of the middle star, nearest first. */
export function patch(reach) {
  const cells = [],
    n = Math.ceil(reach / D) + 3;
  for (let i = -n * 2; i <= n * 2; i++)
    for (let j = -n * 2; j <= n * 2; j++) {
      const x = V1[0] * i + V2[0] * j,
        y = V1[1] * i + V2[1] * j,
        d = Math.hypot(x, y);
      if (d <= reach) cells.push({ x, y, d });
    }
  return cells.sort((a, b) => a.d - b.d);
}
