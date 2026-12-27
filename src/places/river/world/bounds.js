import { LAYOUT } from '../layout.js';
import { closedToCamels, closedToPeople } from './plan.js';

/**
 * What keeps the camel out of reeds and deep water has a negative radius on purpose. The camel (0.85 m) is stopped
 * 0.6 m from the line, while the camera behind the rider (0.25 m) passes, so that the view does not close up beside open water.
 */
const FOR_CAMELS = { closed: closedToCamels, cell: 1.5, radius: -0.25, step: 0.72, stops: 'camel' };
const FOR_PEOPLE = { closed: closedToPeople, cell: 0.9, radius: 0.12, step: 0.45, stops: 'foot' };

/** Invisible walls where reeds or deep water begin. */
export const createBounds = () => [FOR_CAMELS, FOR_PEOPLE].flatMap(enclose);

/** Wall circles at even distances along a line of points. */
export function fence(points, { radius = FOR_CAMELS.radius, step = FOR_CAMELS.step, stops } = {}) {
  const out = [],
    put = (x, z) => out.push({ type: 'circle', x, z, r: radius, ...(stops && { stops }) });
  let owed = 0;
  put(points[0].x, points[0].z);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      length = Math.hypot(b.x - a.x, b.z - a.z);
    for (owed += length; owed >= step; owed -= step) {
      const t = 1 - (owed - step) / length;
      put(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
    }
  }
  return out;
}

/** Fences along the lines where closed(x, z) = 0, around the ground that can be reached from the start. */
function enclose({ closed, cell, ...fencing }) {
  const { minX, maxX, minZ, maxZ } = LAYOUT.playable,
    { start } = LAYOUT,
    x0 = minX - cell,
    z0 = minZ - cell;
  const nx = Math.ceil((maxX - minX) / cell) + 3,
    nz = Math.ceil((maxZ - minZ) / cell) + 3;
  const xOf = (n) => x0 + (n % nx) * cell,
    zOf = (n) => z0 + Math.floor(n / nx) * cell;
  // most of the map is never asked about
  const known = new Float32Array(nx * nz).fill(NaN);
  const f = (n) => (Number.isNaN(known[n]) ? (known[n] = closed(xOf(n), zOf(n))) : known[n]);

  const reached = new Uint8Array(nx * nz),
    queue = [Math.round((start.z - z0) / cell) * nx + Math.round((start.x - x0) / cell)];
  reached[queue[0]] = 1;
  for (let q = 0; q < queue.length; q++) {
    for (const d of [1, -1, nx, -nx]) {
      const n = queue[q] + d;
      if (n < 0 || n >= known.length || reached[n] || f(n) > 0) continue;
      reached[n] = 1;
      queue.push(n);
    }
  }
  const lines = trace({ f, reached, nx, nz, xOf, zOf });
  return lines.flatMap((points) => fence(points, fencing));
}

/** Marching squares: each cut lies on a grid edge, and cuts that share an edge join into lines. */
function trace({ f, reached, nx, nz, xOf, zOf }) {
  const cuts = new Map(),
    links = new Map();
  function cut(a, b) {
    const key = Math.min(a, b) * 2 + (Math.abs(a - b) === 1 ? 0 : 1);
    if (cuts.has(key)) return key;
    const t = f(a) / (f(a) - f(b));
    cuts.set(key, { x: xOf(a) + (xOf(b) - xOf(a)) * t, z: zOf(a) + (zOf(b) - zOf(a)) * t });
    links.set(key, []);
    return key;
  }
  for (let j = 0; j < nz - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const k = j * nx + i,
        corners = [k, k + 1, k + nx + 1, k + nx],
        found = [];
      if (!corners.some((n) => reached[n])) continue;
      corners.forEach((a, e) => {
        const b = corners[(e + 1) % 4];
        if (f(a) > 0 !== f(b) > 0) found.push(cut(a, b));
      });
      for (let e = 0; e + 1 < found.length; e += 2) {
        links.get(found[e]).push(found[e + 1]);
        links.get(found[e + 1]).push(found[e]);
      }
    }
  }
  return join(cuts, links);
}

/** Strings linked points together, open lines first. */
function join(cuts, links) {
  const used = new Set(),
    lines = [];
  function follow(from) {
    const points = [cuts.get(from)];
    used.add(from);
    for (let at = from; ;) {
      const next = links.get(at).find((n) => !used.has(n));
      if (next === undefined) {
        if (links.get(at).includes(from) && points.length > 2) points.push(points[0]);
        break;
      }
      used.add(next);
      points.push(cuts.get(next));
      at = next;
    }
    lines.push(points);
  }
  for (const [key, near] of links) if (near.length === 1 && !used.has(key)) follow(key);
  for (const key of links.keys()) if (!used.has(key)) follow(key);
  return lines;
}
