import { at, bays, FLOOR, NAMED_SHOPS, ROPE, SEATS, stalls, STORY, TRAYS, WATER } from '../plan.js';

const OPEN = new Set([
  'jars',
  'silk',
  'spice',
  'baskets',
  'copper',
  'carpet',
  'fruit',
  'bread',
  'cook',
  'glass',
  'porcelain',
  'saddle',
  'paper',
  'melon',
]);

/** Trades whose goods stand high enough to hide the feet of a standing seller. */
const TALL = new Set(['spice', 'jars', 'baskets', 'glass', 'porcelain', 'melon']);

/** Across, away from the rope, clothes and movement of each spectator. */
const WATCHING = [
  [-4.6, 3.6, 'chapan', 'stand_clasped'],
  [-3.5, 4.7, 'merchant', 'laugh'],
  [-2.7, 3.3, 'child', 'stand'],
  [-1.9, 3.1, 'child', 'wave'],
  [-1.2, 5.0, 'woman', 'stand_clasped'],
  [0.3, 4.4, 'worker', 'laugh'],
  [1.4, 5.3, 'scholar', 'stand_behind'],
  [2.2, 3.4, 'child', 'laugh'],
  [3.2, 4.5, 'woman', 'talk'],
  [3.9, 4.0, 'woman', 'listen'],
  [5.0, 3.2, 'chapan', 'stand_behind'],
];
const LISTENING = [
  [-1.2, 2.0],
  [-0.4, 1.85],
  [0.5, 1.9],
  [1.3, 2.1],
  [-0.8, 2.9],
  [0.1, 2.8],
  [1.0, 3.0],
];

/** Where people belong. y is the height of the floor they stand or sit on, above the ground. */
export function makeSpots() {
  const spots = [];
  const put = (kind, p, heading, y = 0, extra = {}) => spots.push({ kind, x: p.x, z: p.z, heading, y, ...extra });

  // the street: a seller in every lit shop, a buyer at every third one. Behind low goods the seller sits on
  // the shop floor, as was usual; standing there would show their feet and look like floating
  let n = 0;
  for (const b of bays) {
    if (!b.light || NAMED_SHOPS.has(b.id)) continue;
    if (b.trade === 'copper') put('worker', at(b, -1.35, b.index % 2 ? 0.9 : -0.9), b.heading, FLOOR, { trade: b.trade, pose: 'hammer' });
    else if (OPEN.has(b.trade)) {
      const sits = !TALL.has(b.trade) || b.index % 3 === 1;
      put(sits ? 'sit' : 'seller', at(b, sits ? -0.75 : -1.2, b.index % 2 ? 0.55 : -0.55), b.heading, FLOOR, { trade: b.trade });
      if (n++ % 3 === 0) put('buyer', at(b, 1.72, 0.5), b.heading + Math.PI, 0, { trade: b.trade });
    }
  }

  for (const s of stalls) {
    put('seller', at(s, -1.0, 0.3), s.heading, 0, { trade: s.trade });
    put('buyer', at(s, 2.1, -0.7), s.heading + Math.PI, 0, { trade: s.trade });
    put('buyer', at(s, 2.2, 0.8), s.heading + Math.PI - 0.3, 0, { trade: s.trade });
  }

  // groups talking in a ring
  const ring = (x, z, count, turn = 0, r = 0.62) => {
    for (let i = 0; i < count; i++) {
      const a = turn + (i / count) * Math.PI * 2;
      put('talk', { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r }, a + Math.PI);
    }
  };
  ring(-48, 62, 3, 0.4);
  ring(38, 58, 3, 0.2);

  // those who watch the rope dancer stand in a loose arc, open toward the street
  const middle = (ROPE.from + ROPE.to) / 2;
  WATCHING.forEach(([across, back, outfit, clip]) => {
    const p = { x: middle + across, z: ROPE.z + back };
    put('watch', p, Math.atan2(middle - p.x, ROPE.z - 2 - p.z), 0, { outfit, clip });
  });
  // and in front of the storyteller the first two rows sit
  LISTENING.forEach(([across, forward]) =>
    put('sit', at(STORY, forward, across), STORY.heading + Math.PI - across * 0.22, 0.02, { clip: 'sit' }),
  );
  put('watch', at(STORY, 4.3, -1), STORY.heading + Math.PI, 0, { outfit: 'woman', clip: 'stand_clasped' });
  put('watch', at(STORY, 4.4, 0.4), STORY.heading + Math.PI, 0, { outfit: 'scholar', clip: 'listen' });

  put('worker', at(WATER, -0.75), WATER.heading, 0, { outfit: 'worker', clip: 'pour' });
  put('watch', at(WATER, 1.5, 0.3), WATER.heading + Math.PI, 0, { outfit: 'chapan', clip: 'listen' });

  // khanaqah builders. Platforms match khanaqah/scaffold.js
  put('worker', { x: -4, z: 101.6 }, 0, 5.0);
  put('worker', { x: 2, z: 101.6 }, 0.3, 5.0);
  put('worker', { x: 19, z: 101.6 }, 0, 9.4);
  put('worker', { x: -11, z: 101.6 }, -0.3, 9.4);
  put('worker', { x: 26.2, z: 96.6 }, -0.42, 0.5, { pose: 'haul' });
  put('worker', { x: 22.4, z: 97.6 }, 0.4, 0, { pose: 'carry' });
  put('worker', { x: -13.3, z: 94.9 }, 1.7, 0, { pose: 'mix' });
  put('worker', { x: 35.4, z: 96.4 }, -1.2, 0, { pose: 'carry' });

  // caravanserai: guards at the gate, drivers around their candle-lit trays
  put('guard', { x: 67.9, z: 48.6 }, -Math.PI / 2);
  put('guard', { x: 67.9, z: 55.4 }, -Math.PI / 2);
  for (const { x, z } of TRAYS) {
    for (const a of SEATS.angles) put('sit', { x: x + Math.sin(a) * SEATS.radius, z: z + Math.cos(a) * SEATS.radius }, a + Math.PI);
  }
  put('worker', { x: 63.8, z: 44.5 }, 1.4, 0, { pose: 'carry' });
  put('worker', { x: 64.2, z: 60 }, 1.7, 0, { pose: 'carry' });

  // resting along the south wall
  for (const z of [81, 65.4, 47, 12]) put('sit', { x: -66.2, z }, Math.PI / 2, 0.45);
  put('guard', { x: -39.4, z: 233.4 }, Math.PI);
  put('guard', { x: -44.6, z: 233.4 }, Math.PI);
  return spots;
}

/** Lines a walker can follow without crossing a stall. */
export function makePaths() {
  const x = -42;
  return [
    [
      [x - 1.1, 230],
      [x - 1.0, 190],
      [x - 1.2, 150],
      [x - 1.0, 112],
      [-41, 98],
      [-34, 78],
      [-22, 48],
      [-8, 20],
      [-3, 8],
    ],
    [
      [x + 1.1, 112],
      [x + 1.0, 150],
      [x + 1.2, 190],
      [x + 1.0, 230],
    ],
    [
      [-40, 96],
      [-46, 82],
      [-49, 66],
      [-44, 48],
      [-42, 28],
      [-30, 14],
      [-12, 7],
    ],
    [
      [-34, 96],
      [-21, 76.8],
      [-3, 74.4],
      [9, 69.6],
      [28, 69],
      [46, 56],
      [58, 53],
      [66, 52.5],
    ],
    [
      [4.5, 92],
      [1.5, 76],
      [1.5, 50],
      [2, 26],
      [3, 8],
    ],
    [
      [56.8, 82],
      [57.2, 74],
      [57, 56],
      [57, 30],
      [44, 13],
      [14, 7],
    ],
    [
      [8, 98],
      [7.4, 86],
      [8, 77.8],
      [29, 77],
      [38, 69],
      [41, 55.6],
      [30, 55.4],
      [10, 53.6],
      [6.4, 46],
      [6, 24],
    ],
  ].map((line) => line.map(([px, pz]) => ({ x: px, z: pz })));
}
