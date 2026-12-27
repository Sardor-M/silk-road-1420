import { clamp01, noise2, smoothstep } from '../../../world/landscape/noise.js';

/** Ways through the reeds that only people know. The first starts at the track, one pace behind the reeds. */
export const HIDDEN_PATH = [
  [23.6, -100.5],
  [17.5, -103.2],
  [9, -101.4],
  [2.5, -96.2],
  [-6, -94.8],
  [-13, -97.5],
];
/** Onward from the hide, along the reeds to the shallows. */
const WAY_OUT = [
  [-13, -97.5],
  [-22, -94.5],
  [-31, -96.5],
  [-42, -95],
];
/** Ways that bare feet, buckets and dragged boats have worn between the huts and the water. */
const TRAILS = [
  [
    [-149, -96],
    [-158, -95.6],
    [-167, -96.5],
  ],
  [
    [-131, -99],
    [-128.5, -112],
    [-132, -126],
  ],
  [
    [-124, -84],
    [-119, -74],
    [-121, -65],
  ],
  [
    [-161.5, -91.5],
    [-166, -90.6],
    [-170, -92],
  ],
  [
    [-141, -96],
    [-146, -112],
    [-151, -124],
  ],
  [
    [-128.5, -112],
    [-112, -116],
    [-106, -126],
  ],
  [
    [-262, -108],
    [-250, -122],
    [-239, -133],
    [-231, -134],
  ],
  [
    [-240, -132],
    [-236, -145],
  ],
];
/** The trails with the box, a little wider than they are, outside which they need no measuring. */
const BOXED = TRAILS.map((points) => {
  const xs = points.map(([x]) => x),
    zs = points.map(([, z]) => z),
    edge = 1.5;
  return { points, x0: Math.min(...xs) - edge, x1: Math.max(...xs) + edge, z0: Math.min(...zs) - edge, z1: Math.max(...zs) + edge };
});
/** 0..1: how worn the ground is by them. */
export function worn(x, z) {
  let near = 1e9;
  for (const { points, x0, x1, z0, z1 } of BOXED) if (x > x0 && x < x1 && z > z0 && z < z1) near = Math.min(near, toLine(points, x, z));
  return 0.95 * smoothstep(1.5, 0.5, near);
}

/** Round clearings: x, z, radius. The hunter's hide, the pool before it, and the reed cutter's patch beside the track. */
export const HIDE = { x: -13.6, z: -98.2, r: 2.1 };
export const POOL = { x: -19.6, z: -103.4, r: 5.4 };
export const CUT = { x: 0.6, z: -15.8, r: 3.4 };

/** Metres from a point to a line of points. */
export function toLine(points, x, z) {
  let best = 1e9;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1],
      dx = points[i][0] - ax,
      dz = points[i][1] - az;
    const t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)),
      ox = x - ax - dx * t,
      oz = z - az - dz * t;
    best = Math.min(best, ox * ox + oz * oz);
  }
  return Math.sqrt(best);
}

const inside = ({ x, z, r }, px, pz, soft = 0.8) => smoothstep(r + soft, r, Math.hypot(px - x, pz - z));

/** 1 where people have trodden or cut the reeds down. */
export function trodden(x, z) {
  // most of the map is far from all of this
  if (x < -48 || x > 26 || z < -112 || z > -8 || (z < -22 && z > -88)) return 0;
  const wide = 0.72 + 0.14 * noise2(x / 2.2, z / 2.2, 31),
    way = Math.min(toLine(HIDDEN_PATH, x, z), toLine(WAY_OUT, x, z));
  return Math.max(smoothstep(wide + 0.45, wide, way), inside(HIDE, x, z), inside(POOL, x, z), inside(CUT, x, z, 0.5));
}
