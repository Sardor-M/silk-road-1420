import * as THREE from 'three/webgpu';
import { fbm, noise2, smoothstep, clamp01 } from '../../../world/landscape/noise.js';
import { INN, LAYOUT } from '../layout.js';
import { CAMPS, TOWER } from './camps.js';

export const outside = (x, z, r) => Math.hypot(Math.max(r.south - x, x - r.north, 0), Math.max(r.west - z, z - r.east, 0));

/** Every so many points of a dense line are tried first, then the stretch around the nearest of them. */
const STRIDE = 7;

/** A way across the land as a dense line: how far a point is from it, on which side, and how far along. */
function line(points, count) {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'centripetal',
  );
  const dense = curve.getSpacedPoints(count),
    step = dense[0].distanceTo(dense[1]);
  return (x, z) => {
    let close = 0,
      least = Infinity;
    for (let i = 0; i < dense.length; i += STRIDE) {
      const d = (dense[i].x - x) ** 2 + (dense[i].z - z) ** 2;
      if (d < least) [least, close] = [d, i];
    }
    let best = Infinity,
      side = 0,
      along = 0;
    for (let i = Math.max(0, close - STRIDE); i < Math.min(dense.length - 1, close + STRIDE); i++) {
      const a = dense[i],
        dx = dense[i + 1].x - a.x,
        dz = dense[i + 1].z - a.z,
        l = Math.hypot(dx, dz);
      const t = clamp01(((x - a.x) * dx + (z - a.z) * dz) / (l * l)),
        ox = x - a.x - dx * t,
        oz = z - a.z - dz * t,
        d = Math.hypot(ox, oz);
      if (d >= best) continue;
      best = d;
      side = (ox * dz - oz * dx) / l;
      along = (i + t) * step;
    }
    return { distance: best, side, along };
  };
}

export const besideRoad = line([[2, 60], ...LAYOUT.road, [4, -330], [26, -420]], 280);
/** Carts have left the road for the camps and come back to it, so both ends lie in the ruts of the road. */
export const besideDetour = line(
  [
    [-11, -44],
    [-17.4, -58],
    [-16.8, -71],
    [-10, -92],
    [-7.3, -104],
    [0.5, -109],
    [3.6, -117],
    [-2.6, -138],
  ],
  90,
);

/** Beds of winter streams, dry in August. */
export const STREAMS = [
  [
    [-250, 190],
    [-150, 70],
    [-78, 4],
    [-62, -44],
    [-70, -92],
    [-86, -130],
    [-82, -190],
    [-66, -250],
    [-96, -330],
    [-190, -430],
  ],
  [
    [230, 120],
    [120, 40],
    [58, -6],
    [47, -42],
    [74, -84],
    [84, -140],
    [60, -200],
    [66, -262],
    [130, -350],
    [260, -420],
  ],
];
const beside = STREAMS.map((points) => line(points, 420));
const toStream = (x, z) => Math.min(...beside.map((from) => from(x, z).distance));

export const toCamp = (x, z) => Math.min(...CAMPS.map((c) => Math.hypot(x - c.x, z - c.z) - c.r));

/** Wind-blown ridges with a long back and a short steep face, in loose groups that never line up. */
function dunes(x, z) {
  const wx = x + 9 * noise2(x / 37, z / 37, 71),
    wz = z + 9 * noise2(x / 41, z / 41, 72);
  const along = (wx * 0.5 - wz * 0.86) / 74,
    across = (wx * 0.86 + wz * 0.5) / 31;
  const crest = (1 - Math.abs(noise2(across, along, 73))) ** 2.4;
  return crest * smoothstep(-0.12, 0.34, fbm(x / 120, z / 120, 2, 74));
}

const LAND = 420;

/** Flat under the inn and the camps; around them low dunes, stream beds and a softly rolling plain. */
export function relief(x, z) {
  const inn = outside(x, z, INN),
    far = Math.hypot(x, z + 170),
    road = Math.abs(x) < 130 ? besideRoad(x, z).distance : 120,
    camp = smoothstep(0, 16, toCamp(x, z));
  const open = smoothstep(12, 60, inn) * camp;
  const swell = 1.7 * fbm(x / 70, z / 70, 3, 5) * (0.4 + 0.6 * smoothstep(3, 30, road)) * open;
  const small = 0.1 * fbm(x / 6, z / 6, 2, 9) * smoothstep(9, 22, inn) * smoothstep(1.5, 5, road) * camp;
  const sand = far < 2 * LAND ? 2.3 * dunes(x, z) * smoothstep(9, 30, road) * open * smoothstep(2 * LAND, LAND, far) : 0;
  const stream = far < LAND ? toStream(x, z) : 99,
    cut = 1.25 * smoothstep(7.5, 2.2, stream) * smoothstep(LAND, LAND - 90, far) * camp;
  const mound = TOWER.high * smoothstep(TOWER.mound, 5.5, Math.hypot(x - TOWER.x, z - TOWER.z));
  const rise = smoothstep(350, 1500, far) * (10 + 34 * Math.max(0, fbm(x / 620, z / 620, 3, 17) + 0.1));
  const level = swell + small + sand * smoothstep(3, 12, stream);
  return {
    height: level - cut + mound + rise + 0.004 * noise2(x / 3, z / 3, 4),
    bed: smoothstep(4.6, 1.8, stream + 1.1 * noise2(x / 5, z / 5, 75)) * smoothstep(LAND, LAND - 150, far) * camp,
    // mist gathers where the land lies low
    hollow: clamp01(0.75 * smoothstep(12, 2, stream) + 0.55 * smoothstep(0.1, -0.85, level)) * smoothstep(6, 26, road) * open,
    crest: smoothstep(0.7, 2, sand),
  };
}
