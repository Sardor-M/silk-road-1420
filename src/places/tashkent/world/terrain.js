import * as THREE from 'three/webgpu';
import { fbm, noise2, smoothstep as ease, clamp01 } from '../../../world/landscape/noise.js';
import { LANE, MARKET, SQUARE, COUNTRY, DITCHES, beside, toLine } from '../layout.js';

/** The near ground: a grid of COLS by NZ + 1 corners, CELL metres apart. */
const X0 = -270,
  Z0 = -84,
  CELL = 1.5,
  NX = 330,
  NZ = 128,
  COLS = NX + 1;
const toRect = (x, z, r) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));

/** The town is trodden flat. Outside the walls the land rolls a little, less on the road. */
function relief(x, z) {
  const out = ease(-26, -60, x),
    road = toLine(x, z, COUNTRY.points);
  const swell = Math.max(0, 0.45 + 0.8 * fbm(x / 38, z / 38, 3, 5));
  const room = ease(4, 14, Math.min(x - SQUARE.x0, SQUARE.x1 - x, z - SQUARE.z0, SQUARE.z1 - z));
  return swell * (0.55 * out * ease(7, 26, road) + 0.09 * room) + 0.1 * out;
}

export const curve = (points) => {
  const c = new THREE.CatmullRomCurve3(
    points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'centripetal',
  );
  return c.getSpacedPoints(Math.round(c.getLength() / 2));
};
export const TRACKS = [
  [...beside(LANE.points, -0.5), [100, 0.3], [44, 0.2], [14, -2.6], ...COUNTRY.points.map(([x, z]) => [x, z + 0.2])],
  [
    [60, -0.9],
    [40, -1],
    [22, 9],
    [4, 14],
    [-6, 24],
    [-10, 40],
  ],
];

/** Signed distance to a curve, and the distance travelled along it. */
export function alongTrack(points, x, z) {
  let best = Infinity,
    side = 99,
    along = 0;
  for (let i = 0, run = 0; i < points.length - 1; i++) {
    const a = points[i],
      b = points[i + 1],
      dx = b.x - a.x,
      dz = b.z - a.z,
      len = Math.hypot(dx, dz);
    const t = clamp01(((x - a.x) * dx + (z - a.z) * dz) / (len * len)),
      ox = x - a.x - dx * t,
      oz = z - a.z - dz * t,
      d = ox * ox + oz * oz;
    if (d < best) {
      best = d;
      side = Math.sign(ox * dz - oz * dx) * Math.sqrt(d);
      along = run + t * len;
    }
    run += len;
  }
  return [side, along];
}

/** zone: drifted sand, footprints, paving, damp. */
export function zoneAt(x, z, near) {
  const inTown = Math.min(
    toLine(x, z, LANE.points) - 3,
    toRect(x, z, { x0: MARKET.x0, x1: MARKET.x1, z0: -4, z1: 4 }),
    toRect(x, z, SQUARE),
  );
  const busy = clamp01(1 - inTown / 4),
    water = Math.min(...DITCHES.map((d) => toLine(x, z, d)));
  const covered = x > MARKET.x0 && x < MARKET.x1 && Math.abs(z) < 13 ? 1 : 0;
  const traffic = clamp01(0.5 * ease(9, 1, near) + 0.6 * busy + 0.15 + 0.5 * fbm(x / 13, z / 13, 2, 21));
  const drift = clamp01(0.46 + fbm(x / 17, z / 11, 3, 33) - 0.25 * ease(5, 0, near) - 0.25 * covered);
  const damp = ease(1.7, 0.3, water + 0.5 * noise2(x / 1.7, z / 1.7, 51));
  return [drift, traffic, 0, damp];
}

export function createTerrain() {
  const height = new Float32Array(COLS * (NZ + 1));
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) height[j * COLS + i] = relief(X0 + i * CELL, Z0 + j * CELL);
  function heightAt(x, z) {
    const gx = (x - X0) / CELL,
      gz = (z - Z0) / CELL,
      i = Math.floor(gx),
      j = Math.floor(gz);
    if (i < 0 || j < 0 || i >= NX || j >= NZ) return 0;
    const u = gx - i,
      v = gz - j,
      k = j * COLS + i,
      a = height[k],
      b = height[k + 1],
      c = height[k + COLS],
      d = height[k + COLS + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  return { heightAt, height };
}

/** The outline of the near ground, a corner every 7.5 m, clockwise seen from above. */
export function groundOutline() {
  const step = 5 * CELL,
    x1 = X0 + NX * CELL,
    z1 = Z0 + NZ * CELL,
    out = [];
  for (let x = X0; x < x1; x += step) out.push([x, Z0]);
  for (let z = Z0; z < z1; z += step) out.push([x1, z]);
  for (let x = x1; x > X0; x -= step) out.push([x, z1]);
  for (let z = z1; z > Z0; z -= step) out.push([X0, z]);
  return out;
}
/** Middle and half sizes of the near ground. */
export const BORDER = { x: X0 + (NX * CELL) / 2, z: Z0 + (NZ * CELL) / 2, w: (NX * CELL) / 2, d: (NZ * CELL) / 2 };

/** Far from any track. The material divides by how fast this changes, so it must not stay the same everywhere. */
export const noTrack = (x, z) => [900 + x + 0.5 * z, green(x, z)];
/** How much grass grows at a point, 0..1. Kept in the unused half of the last track. */
function green(x, z) {
  const water = Math.min(...DITCHES.map((d) => toLine(x, z, d))),
    field = ease(-24, -30, x) * ease(6.8, 9.5, toLine(x, z, COUNTRY.points));
  return clamp01(0.75 * ease(1.3, 0.4, water) + field * (0.55 + 0.9 * fbm(x / 14, z / 14, 3, 77)));
}

export const empty = () => ({ position: [], normal: [], zone: [], trackA: [], trackB: [] });
export function geometryOf(data, index) {
  const g = new THREE.BufferGeometry();
  for (const [name, size] of [
    ['position', 3],
    ['normal', 3],
    ['zone', 4],
    ['trackA', 4],
    ['trackB', 2],
  ])
    g.setAttribute(name, new THREE.Float32BufferAttribute(data[name], size));
  g.setIndex(index);
  return g;
}

export function gridGeometry(height) {
  const tracks = TRACKS.map(curve),
    data = empty(),
    n = new THREE.Vector3(),
    index = [];
  const h = (i, j) => height[Math.min(NZ, Math.max(0, j)) * COLS + Math.min(NX, Math.max(0, i))];
  for (let j = 0; j <= NZ; j++)
    for (let i = 0; i <= NX; i++) {
      const x = X0 + i * CELL,
        z = Z0 + j * CELL,
        [a, b] = tracks.map((t) => alongTrack(t, x, z));
      data.position.push(x, h(i, j), z);
      data.normal.push(...n.set(h(i - 1, j) - h(i + 1, j), 2 * CELL, h(i, j - 1) - h(i, j + 1)).normalize());
      data.zone.push(...zoneAt(x, z, Math.min(Math.abs(a[0]), Math.abs(b[0]))));
      data.trackA.push(...a, ...b);
      data.trackB.push(...noTrack(x, z));
    }
  for (let j = 0; j < NZ; j++)
    for (let i = 0; i < NX; i++) {
      const a = j * COLS + i,
        c = a + COLS;
      index.push(a, c, a + 1, a + 1, c, c + 1);
    }
  return geometryOf(data, index);
}
