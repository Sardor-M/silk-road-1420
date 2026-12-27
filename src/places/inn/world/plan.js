import { BACK, COURT, HEIGHT, INN, RAMP, ROOF } from '../layout.js';

/** The stairs behind the west side: a slot inside the wing, climbing toward -x and out through the roof. */
export const STAIRS = {
  x: 15.85,
  foot: 15.15,
  tread: 0.36,
  rise: 0.2722,
  count: 18,
  z0: -234.15,
  z1: -232.95,
  open: 11.7,
  end: 16.6,
};
STAIRS.top = STAIRS.foot - STAIRS.tread * STAIRS.count;
const inStairs = (x, z) => x > STAIRS.top && x < STAIRS.end && z > STAIRS.z0 && z < STAIRS.z1;

const clamp01 = (t) => Math.min(1, Math.max(0, t));

/** Height of the built floors one can ride on, or null where the ground itself is the floor. */
export function floorAt(x, z) {
  if (x > INN.north || z < INN.west || x < ROOF.south || z > RAMP.from) return null;
  const onRamp = x > (COURT.north + RAMP.x0) / 2,
    inWest = z < ROOF.east;
  if ((!onRamp && !inWest) || inStairs(x, z)) return null;
  if (inWest) return HEIGHT.roof;
  return HEIGHT.roof * clamp01((RAMP.from - z) / (RAMP.from - RAMP.to));
}

/** Doors of the rooms around the court. at: middle of the bay along its wall; what: how the niche is used. */
const row = (from, to, kinds) =>
  kinds.map((what, i) => ({
    at: from + ((to - from) * (i + 0.5)) / kinds.length,
    width: Math.abs(to - from) / kinds.length,
    what,
  }));
export const IWAN = { x: 5.7, half: 4 };
export const BAYS = {
  // along x, facing west
  east: [
    ...row(-COURT.north, -4.6, ['goods', 'window', 'door', 'window']),
    ...row(4.6, COURT.north, ['merchant', 'oven', 'window', 'door']),
  ],
  // along z, facing north
  south: row(COURT.east, COURT.west, ['door', 'window', 'goods', 'dormitory', 'window', 'door', 'goods', 'window', 'door']),
  // along x, facing east
  west: [
    ...row(BACK.x + BACK.half, IWAN.x - IWAN.half, ['window', 'door', 'goods']),
    ...row(IWAN.x + IWAN.half, COURT.north, ['goods', 'stairs', 'window']),
  ],
  // along z, facing south: the one bay before the foot of the ramp
  north: row(COURT.east, RAMP.door[0], ['door']),
};
export const SUFA = 0.5; // height of the platforms in the niches
export const NICHE = { aw: 3.2, spring: 2.45, rise: 1.6, depth: 1.6 };

/** Things standing in the court, used by the builder, the people and the camels. */
export const WELL = { x: 9.4, z: -206.5 };
export const RUGS = [
  { x: 14.5, z: -224.5, turn: 0.5, seats: [0.2, 1.9, 3.6, 5.1] },
  { x: -16.8, z: -220.5, turn: 1.4, seats: [0.6, 2.4, 4.4] },
];
export const STORY = {
  x: IWAN.x,
  z: -231.75,
  listeners: [
    [-2.9, 3.9],
    [-1.5, 4.5],
    [0.1, 4.2],
    [1.6, 4.7],
    [3.0, 4.0],
    [-2.3, 5.9],
    [1.0, 6.2],
    [2.6, 5.8],
  ],
  /** The one mat still free in the circle. */
  free: [-0.7, 6.1],
};
export const OVEN = BAYS.east.find((b) => b.what === 'oven');
export const KITCHEN = { x: 7.7, z: -194.9 };
export const MUSIC = { x: -9.8, z: -216, seats: [0.4, 1.7, 2.9, 4.1, 5.3] };
export const CHESS = { x: 6.6, z: -216.6, turn: 0.35 };
export const CARPETS = { x: -7.2, z: -198 };
export const STANDS = [
  [4.4, -212.6],
  [-12.4, -213.2],
  [13.2, -201.2],
  [-4.6, -194.6],
];
/** On the roof: quilts to lie on, and the little chest with the star globe. */
export const STAR_BED = { x: 6.2, z: -237.6, globe: { x: 4.35, z: -236.75 } };
