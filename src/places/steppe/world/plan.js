import * as THREE from 'three/webgpu';
import { LAYOUT } from '../layout.js';
import { clamp01 } from '../../../world/landscape/noise.js';

/** The road as a smooth curve, one point every 2 m. It runs on past both ends, so that nobody sees it stop. */
const first = LAYOUT.road[0],
  last = LAYOUT.road.at(-1);
const curve = new THREE.CatmullRomCurve3(
  [[first[0], first[1] + 60], ...LAYOUT.road, [last[0], last[1] - 110]].map(([x, z]) => new THREE.Vector3(x, 0, z)),
  false,
  'centripetal',
);
const POINTS = curve.getSpacedPoints(Math.round(curve.getLength() / 2)),
  STEP = curve.getLength() / (POINTS.length - 1);

const near = { side: 0, along: 0 };
function measure(x, z) {
  let best = Infinity,
    side = 0,
    along = 0;
  for (let i = 0; i < POINTS.length - 1; i++) {
    const a = POINTS[i],
      b = POINTS[i + 1],
      dx = b.x - a.x,
      dz = b.z - a.z;
    const t = clamp01(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)),
      ox = x - a.x - dx * t,
      oz = z - a.z - dz * t,
      d = ox * ox + oz * oz;
    if (d < best) {
      best = d;
      side = Math.sign(ox * dz - oz * dx) * Math.sqrt(d);
      along = (i + t) * STEP;
    }
  }
  near.side = side;
  near.along = along;
  return near;
}
const START = measure(LAYOUT.start.x, LAYOUT.start.z).along;

/**
 * { side, along } of a place: metres beside the road (plus is left of the rider) and metres ridden since the start.
 * The object is reused.
 */
export function onRoad(x, z) {
  measure(x, z);
  near.along -= START;
  return near;
}

/** The place `along` metres from the start and `side` metres beside the road. */
export function roadPoint(along, side = 0, out = {}) {
  const k = Math.max(0, Math.min(POINTS.length - 1.001, (along + START) / STEP)),
    i = Math.floor(k),
    t = k - i,
    a = POINTS[i],
    b = POINTS[i + 1];
  const dx = (b.x - a.x) / STEP,
    dz = (b.z - a.z) / STEP;
  out.x = a.x + (b.x - a.x) * t + dz * side;
  out.z = a.z + (b.z - a.z) * t - dx * side;
  out.heading = Math.atan2(dx, dz);
  return out;
}
export const ROAD_LENGTH = onRoad(LAYOUT.exit.x, LAYOUT.exit.z).along;
