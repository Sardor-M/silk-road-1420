/**
 * The map of this place. Every module places things from here.
 * Metres. +X north, +Y up, +Z east. Heading 0 looks toward +Z, PI toward -Z, -PI/2 toward -X.
 * The ride goes west through a lane, south through the market into the morning sun, over an open
 * space and out by the south gate.
 */
export const LANE = {
  points: [
    [206, 88],
    [206, 42],
    [190, 14],
    [171, 0],
    [158.4, 0],
  ],
  half: 3.5,
  ditch: 2.75, // the water runs this far right of the middle
};
/** The covered street runs along z = 0. A bay is one shop front. The yard is a recess on the west side. */
export const MARKET = {
  x0: 44,
  x1: 158.4,
  bay: 4.4,
  bays: 26,
  wall: 4,
  floor: 0.62,
  roof: 4.7,
  yard: { x0: 92.4, x1: 110, z: -12.5, first: 11, count: 4 },
};
export const SQUARE = { x0: -14, x1: 44, z0: -27, z1: 32 };
export const GATE = { x: -14, z: -4, deep: 8.4, wide: 5.6 };
/** The other gates of the town: where they stand, how wide and high they are. */
export const GATES = {
  east: { at: [217, 171], wide: 4.6, high: 8.2 },
  north: { at: [311, -22], wide: 4.2, high: 8.6 },
  west: { at: [54, -131], wide: 4.8, high: 9 },
  small: { at: [113, 148], wide: 2.8, high: 7.6 },
};
/** The town wall goes round the houses as the town grew, from the end of the south wall to its other end. */
export const TOWN_WALL = [
  [-14, 102],
  [-10, 124],
  [14, 146],
  [50, 157],
  [84, 149],
  GATES.small.at,
  [146, 151],
  [180, 167],
  GATES.east.at,
  [252, 162],
  [276, 134],
  [288, 100],
  [314, 66],
  [321, 24],
  GATES.north.at,
  [300, -62],
  [276, -98],
  [238, -108],
  [200, -103],
  [164, -120],
  [122, -139],
  [86, -132],
  GATES.west.at,
  [22, -138],
  [-6, -118],
  [-14, -78.5],
];
/** The road from the gate, with the ditch on its right. */
export const COUNTRY = {
  points: [
    [-22.4, -4],
    [-52, -6],
    [-92, -19],
    [-140, -29],
    [-176, -33],
    [-262, -38],
  ],
  half: 4.4,
  ditch: 5.4,
};

const LANE_PLOT = 46 / 6,
  SQUARE_PLOT = 57 / 7;
/** Two courtyards that stand open: middle of the front, where the front looks, and its width. */
export const BAKERY = { x: LANE.points[0][0] - LANE.half, z: 88 - 2.5 * LANE_PLOT, heading: Math.PI / 2, w: LANE_PLOT };
export const SILK = { x: SQUARE.x0 + 1 + 2.5 * SQUARE_PLOT, z: SQUARE.z0, heading: 0, w: SQUARE_PLOT };
/** A point given in the axes of a yard or stall, on the map: `right` across its front, `out` toward the visitor. */
export function inYard({ x, z, heading }, right, out) {
  const s = Math.sin(heading),
    c = Math.cos(heading);
  return { x: x + c * right + s * out, z: z - s * right + c * out };
}

export const LAYOUT = {
  start: { x: 206, z: 78, heading: Math.PI },
  road: [[206, 78], ...LANE.points.slice(1), [44, 0], [14, -3], ...COUNTRY.points.slice(0, 5)],
  /** The caravan walks this line. It keeps 2.5 m or more from every wall. */
  caravan: [
    [206, 78],
    [205.7, 44],
    [189.8, 14.6],
    [171, 0.3],
    [158, 0.1],
    [102, 0.5],
    [44, 0],
    [16, -3],
    [-14, -4],
    [-24, -4.1],
    [-52, -6],
    [-92, -19],
    [-140, -29],
    [-158, -31],
  ],
  exit: { x: -172, z: -32.6, r: 9 }, // riding in here moves on to the next place
  playable: { minX: -182, maxX: 214, minZ: -52, maxZ: 90 },
};

/** Points beside a line, `off` metres to the right of someone walking along it, with sharp corners. */
export function beside(points, off) {
  const right = points.slice(1).map(([x, z], i) => {
    const dx = x - points[i][0],
      dz = z - points[i][1],
      l = Math.hypot(dx, dz);
    return [-dz / l, dx / l];
  });
  return points.map(([x, z], i) => {
    const a = right[Math.max(0, i - 1)],
      b = right[Math.min(right.length - 1, i)],
      k = off / (1 + a[0] * b[0] + a[1] * b[1]);
    return [x + (a[0] + b[0]) * k, z + (a[1] + b[1]) * k];
  });
}
/** Distance from a point to a line of points. */
export function toLine(x, z, points) {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1],
      dx = points[i][0] - ax,
      dz = points[i][1] - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}
/** Where the ditches run, seen from above. */
export const DITCHES = [beside(LANE.points, LANE.ditch).slice(0, 4), beside(COUNTRY.points, COUNTRY.ditch).slice(0, 6)];
