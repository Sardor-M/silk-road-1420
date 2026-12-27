import { LAYOUT } from '../layout.js';
import { clamp01 } from './noise.js';

/** Where the landscape's own things stand. Positions shared with other modules come from LAYOUT. */
const { madrasa, khanaqah, caravanserai, street, square } = LAYOUT;

/** The water channel. Its body, kerbs included, fills x0..x1 exactly, so the ground grid can leave it out. */
export const CHANNEL = {
  x0: 59,
  x1: 61,
  z0: -3,
  z1: 106,
  kerb: 0.36,
  kerbTop: 0.07,
  water: -0.22,
  bed: -0.52,
  bridges: [
    { z: 27, width: 3.2 },
    { z: 53, width: 4.4 },
  ],
  bridgeTop: 0.13,
};

/** Cart tracks, as points for a smooth curve. They run on past the walls so that their ends are never seen. */
export const TRACKS = [
  [
    [-42.6, 262],
    [-42.4, 190],
    [-42.2, 120],
    [-41, 101],
    [-33, 84],
    [-14, 68],
    [12, 57.5],
    [38, 53.6],
    [60, 53],
    [84, 53],
  ],
  [
    [-41.4, 262],
    [-41.6, 170],
    [-41.8, 112],
    [-43.5, 90],
    [-47, 64],
    [-49, 38],
    [-51, 18],
    [-60, 2],
    [-76, -14],
  ],
  [
    [90, 27],
    [60, 27],
    [46, 23],
    [38, 12],
    [40, -4],
    [48, -24],
  ],
];

/** Old trees at the edges of the square: x, z, height, kind. */
export const TREES = [
  { x: -67.5, z: 98, height: 13.5, kind: 'elm' },
  { x: -68.5, z: 85.5, height: 9.5, kind: 'mulberry' },
  { x: -69, z: 73, height: 12.5, kind: 'elm' },
  { x: -68.5, z: 39, height: 14.5, kind: 'elm' },
  { x: -66.5, z: 20.5, height: 10, kind: 'mulberry' },
  { x: -62.5, z: 6.5, height: 13, kind: 'elm' },
  { x: 64.2, z: 8.5, height: 12.5, kind: 'elm' },
  { x: 55.8, z: 16, height: 9, kind: 'mulberry' },
  { x: 64.4, z: 95, height: 13.5, kind: 'elm' },
  { x: 55.2, z: 97.5, height: 9.5, kind: 'mulberry' },
  // round the pool
  { x: 29.2, z: 34, height: 10.5, kind: 'elm' },
  { x: 42.6, z: 35, height: 9, kind: 'mulberry' },
  { x: 42.4, z: 23.4, height: 11, kind: 'elm' },
  { x: 30, z: 23.4, height: 8.5, kind: 'mulberry' },
];

/** The pool on the square, as a rectangle. */
export const POOLSIDE = { x0: 32, x1: 40, z0: 25, z1: 33 };

/** Garden walls that close the square where no building stands: x, z of both ends. */
export const WALLS = [
  { a: [-71.6, -4], b: [-71.6, 107], height: 2.7 },
  { a: [-72, -3.2], b: [-31.2, -3.2], height: 3.1 },
  { a: [31.2, -3.2], b: [72, -3.2], height: 3.1 },
  { a: [71.6, -4], b: [71.6, 16.6], height: 2.8 },
  { a: [71.6, 87.4], b: [71.6, 107], height: 2.8 },
  { a: [34.4, 106.4], b: [72, 106.4], height: 2.6 },
  { a: [-33, 106.8], b: [-18.4, 106.8], height: 3.0 },
  { a: [-72, 106.4], b: [-51, 106.4], height: 3.0 },
];

/** Lines of sight kept open from the square to the great domes: no tall tree or house may stand in them. */
const VIEWS = [
  [[-42, 104], LAYOUT.skyline.gurEmir],
  [[-10, 60], LAYOUT.skyline.gurEmir],
  [[20, 30], LAYOUT.skyline.gurEmir],
  [[-42, 60], LAYOUT.skyline.bibiKhanym],
  [[0, 50], LAYOUT.skyline.bibiKhanym],
  [[40, 60], LAYOUT.skyline.bibiKhanym],
  [[-42, 104], LAYOUT.skyline.citadel],
  [[50, 30], LAYOUT.skyline.citadel],
];
export const inView = (x, z) =>
  VIEWS.some(([[ax, az], to]) => {
    const dx = to.x - ax,
      dz = to.z - az,
      t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz);
    return t > 0 && t < 0.92 && Math.hypot(x - ax - dx * t, z - az - dz * t) < 9 + 26 * t;
  });

/** Distance from a point to a rectangle seen from above, 0 inside. */
export function toRect(x, z, r) {
  const dx = Math.max(r.x0 - x, 0, x - r.x1),
    dz = Math.max(r.z0 - z, 0, z - r.z1);
  return Math.hypot(dx, dz);
}

const around = (b) => ({ x0: b.x - b.width / 2, x1: b.x + b.width / 2, z0: b.z - b.depth / 2, z1: b.z + b.depth / 2 });
export const FOOTPRINTS = {
  madrasa: { x0: -madrasa.width / 2 - 3, x1: madrasa.width / 2 + 3, z0: -madrasa.depth, z1: 1 },
  khanaqah: around(khanaqah),
  caravanserai: around(caravanserai),
  street: { x0: street.x - street.width / 2, x1: street.x + street.width / 2, z0: street.endZ, z1: street.startZ + 12 },
  channel: { x0: CHANNEL.x0, x1: CHANNEL.x1, z0: CHANNEL.z0, z1: CHANNEL.z1 },
};

/** Distance to the edge of the square's own ground, 0 outside. */
export const toSquareEdge = (x, z) => Math.max(0, Math.min(x - square.minX, square.maxX - x, square.maxZ - z));
export const inStreet = (x, z) => clamp01(1 - toRect(x, z, FOOTPRINTS.street) / 6);
