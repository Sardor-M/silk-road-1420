import { LAYOUT } from '../layout.js';

/**
 * Where everything in the bazaar stands. Geometry, colliders and the people's
 * spots all read this file, so they cannot drift apart.
 *
 * A street "bay" is one shop front, 4.4 m wide. Bay 0 is at the east end, where the ride starts.
 */
export const BAY = 4.4;
export const FLOOR = 0.62; // height of the raised shop floors
export const STREET = { ...LAYOUT.street, bays: 30, wall: LAYOUT.street.width / 2 };

/** One entry per bay, from the start of the ride to the square. South is on the rider's left. */
const SOUTH = [
  'shut',
  'jars',
  'silk',
  'silk',
  'door',
  'spice',
  'shut',
  'baskets',
  'copper',
  'copper',
  'lane',
  'carpet',
  'carpet',
  'fruit',
  'bread',
  'cook',
  'door',
  'glass',
  'porcelain',
  'shut',
  'saddle',
  'shut',
  'spice',
  'fruit',
  'lane',
  'carpet',
  'paper',
  'copper',
  'melon',
  'spice',
];
const NORTH = [
  'baskets',
  'spice',
  'fruit',
  'shut',
  'saddle',
  'saddle',
  'porcelain',
  'porcelain',
  'door',
  'melon',
  'bread',
  'spice',
  'lane',
  'paper',
  'paper',
  'silk',
  'shut',
  'shut',
  'fruit',
  'jars',
  'door',
  'copper',
  'carpet',
  'carpet',
  'glass',
  'bread',
  'shut',
  'silk',
  'jars',
  'carpet',
];
/** How each shop is lit, in the same order: 0 dark, 1 one small oil lamp, 2 a lantern, 3 a bright lantern. */
const LIGHT = { '-1': '013102002113013103201021102131', 1: '021032310213102100200310230310' };

export const bays = [];
for (const [side, trades] of [
  [-1, SOUTH],
  [1, NORTH],
]) {
  trades.forEach((trade, i) =>
    bays.push({
      id: `${side < 0 ? 's' : 'n'}${i}`,
      side,
      index: i,
      trade,
      light: +LIGHT[side][i],
      x: STREET.x + side * STREET.wall, // the wall line
      z: STREET.startZ - (i + 0.5) * BAY,
      heading: side < 0 ? Math.PI / 2 : -Math.PI / 2, // looking out into the street
    }),
  );
}

/** Canopied stalls in the square. heading is the way the seller faces. */
export const stalls = [
  { trade: 'melon', x: -60, z: 88, heading: 1.75 },
  { trade: 'silk', x: -58, z: 73, heading: 1.45 },
  { trade: 'jars', x: -62, z: 58, heading: 1.7 },
  { trade: 'spice', x: -52, z: 47, heading: 1.2 },
  { trade: 'fruit', x: -59, z: 32, heading: 1.35 },
  { trade: 'bread', x: -23, z: 91, heading: -2.5 },
  { trade: 'porcelain', x: -13, z: 80, heading: -2.9 },
  { trade: 'carpet', x: 14, z: 88, heading: 3.0 },
  { trade: 'baskets', x: 33, z: 80, heading: -2.4 },
  { trade: 'paper', x: 28, z: 20, heading: 0.35 },
  { trade: 'copper', x: -46, z: 13, heading: 0.6 },
];

/** Caravan drivers sit on rugs round low trays in front of the caravanserai. Angles leave room for the lantern on the +X side. */
export const TRAYS = [
  { x: 65, z: 33 },
  { x: 65, z: 72 },
];
export const SEATS = { angles: [0.2, 3.0, 4.6], radius: 1.7 };

/** The rope dancer's rope runs along x between two trestles; `guy` is how far beyond them it is tied to the ground. */
export const ROPE = { from: -18, to: -7, z: 60, high: 5.1, sag: 0.34, guy: 4.2 };
/** Where the rope is after `share` of its length. */
export function ropeAt(share) {
  return { x: ROPE.from + (ROPE.to - ROPE.from) * share, y: ROPE.high + 0.06 - ROPE.sag * 4 * share * (1 - share) };
}
export const STORY = { x: -31, z: 30.5, heading: 0.5 };
export const WATER = { x: -26, z: 66.5, heading: -1.1 };
/** Goods spread on the ground, in two facing rows and a few by themselves. heading is the way the seller faces. */
export const PITCHES = [
  { goods: 'melons', x: 11, z: 41, heading: 0.06 },
  { goods: 'pots', x: 16, z: 40.4, heading: -0.05 },
  { goods: 'cloth', x: 21.2, z: 40.8, heading: 0.1 },
  { goods: 'fruit', x: 26.4, z: 40.2, heading: 0 },
  { goods: 'rugs', x: 12.4, z: 48.6, heading: 3.1 },
  { goods: 'grain', x: 17.8, z: 49, heading: 3.2 },
  { goods: 'dishes', x: 23, z: 48.5, heading: 3.05 },
  { goods: 'pots', x: -10.5, z: 39.6, heading: 0.5 },
  { goods: 'fruit', x: -15.4, z: 41.2, heading: 0.75 },
  { goods: 'melons', x: -30.5, z: 53, heading: 1.2 },
];

/** A row of cloth awnings from one end to the other, all facing the same lane. */
const row = (goods, from, to, heading) =>
  goods.map((name, i) => {
    const k = i / (goods.length - 1);
    return { goods: name, x: from[0] + (to[0] - from[0]) * k, z: from[1] + (to[1] - from[1]) * k, heading: heading + 0.05 * ((i % 3) - 1) };
  });
export const BOOTHS = [
  ...row(['cloth', 'dishes', 'pots', 'fruit', 'rugs'], [10.4, 74.6], [25.2, 73.4], 0),
  ...row(['fruit', 'cloth', 'grain', 'pots', 'dishes'], [11.6, 81.8], [26.2, 80.8], Math.PI),
  ...row(['grain', 'rugs', 'fruit', 'cloth'], [-40.4, 72], [-39.6, 57.6], 1.35),
  ...row(['pots', 'fruit', 'dishes', 'grain'], [-19.6, 73.4], [-7.4, 70.8], 0.25),
  ...row(['rugs', 'dishes', 'cloth', 'fruit'], [15, 65.6], [27, 64.4], Math.PI),
];
/** The farmers' corner, the animal market with its ropes (from its own middle), and tiles laid out for the lodge. */
export const MARKET = {
  farmers: { x: -9, z: 90.5 },
  animals: { x: 48.5, z: 84 },
  drivers: { x: 6.2, z: 5.6 },
  ropes: [
    [-5.5, 13.6, 5.5, 13.6],
    [-10.6, -7, -10.6, 2],
  ],
  tiles: { x: 27.6, z: 91.4, heading: 0.12 },
};
/** Brick platforms with carpets. `shade` is the cloth over them. */
export const PLATFORMS = [
  { x: 16.5, z: 28.5, heading: Math.PI, w: 7, d: 4.2, high: 0.45, shade: { layer: 'cloth', tint: 0xe2d2ae } },
  { x: 36, z: 38.6, heading: 0, w: 7.5, d: 3.6, high: 0.45 },
  { x: -25, z: 21, heading: 0.35, w: 5.6, d: 3.8, high: 0.45, shade: { layer: 'cloth', tint: 0x3b6f78 } },
];
export const POOL = { x: 36, z: 29, r: 4.2 };

/** Shops whose keeper is somebody with a name, placed by the place itself. */
export const NAMED_SHOPS = new Set(['n2']);

/** A point in front of (forward > 0) or beside a bay or stall. */
export function at(place, forward, across = 0) {
  const s = Math.sin(place.heading),
    c = Math.cos(place.heading);
  return { x: place.x + s * forward + c * across, z: place.z + c * forward - s * across };
}
