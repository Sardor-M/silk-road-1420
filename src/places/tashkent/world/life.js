import { GATE, MARKET, SILK, SQUARE, inYard } from '../layout.js';
import { shops } from './shops.js';
import { MEAL, SEAT } from './square.js';
import { SILK_SHOP } from '../people.js';
import { GOODBYES } from './loads.js';
import { GROUND } from './groundsellers.js';
import { STALLS } from './stalls.js';
import { CRAFTS } from './crafts.js';

const TALL = new Set(['spice', 'jars', 'baskets', 'melons', 'grain', 'fruit']),
  CLOSED = new Set(['shut', 'door', 'yard']);
/** The crowd knows the trades of the bazaar; other trades borrow the nearest one. */
const AS = { melons: 'melon', grain: 'spice', felt: 'carpet' };

export function makeSpots() {
  const spots = [],
    put = (kind, x, z, heading, y = 0, extra = {}) => spots.push({ kind, x, z, heading, y, ...extra });
  let n = 0;
  for (const b of shops) {
    if (CLOSED.has(b.trade) || b === SILK_SHOP) continue;
    const s = Math.cos(b.heading),
      trade = AS[b.trade] || b.trade,
      side = b.index % 2 ? 0.6 : -0.6,
      at = (depth) => b.z + s * depth;
    if (b.trade === 'copper') put('worker', b.x + side * 1.4, at(-1.35), b.heading, MARKET.floor, { trade, pose: 'hammer' });
    else {
      const sits = !TALL.has(b.trade) || b.index % 4 === 1;
      put(sits ? 'sit' : 'seller', b.x + side, at(sits ? -0.8 : -1.15), b.heading, MARKET.floor, { trade });
    }
    if (n++ % 2 === 0) put('buyer', b.x - side, at(1.55), b.heading + Math.PI, 0, { trade });
  }
  GROUND.forEach((b, i) => {
    const s = Math.cos(b.heading);
    put('sit', b.x + 0.3, b.z + s * 0.2, b.heading, MARKET.floor, { trade: 'fruit' });
    put('buyer', b.x + (i % 2 ? 1.75 : -1.75), b.z + s * 1.15, b.heading + Math.PI + (i % 2 ? 0.9 : -0.9), 0, {
      trade: 'fruit',
    });
  });
  const ring = (x, z, count, turn = 0, r = 0.62) => {
    for (let i = 0; i < count; i++) {
      const a = turn + (i / count) * Math.PI * 2;
      put('talk', x + Math.sin(a) * r, z + Math.cos(a) * r, a + Math.PI);
    }
  };
  // loading the camels in the yard
  put('worker', 107.2, -10.2, 2.9, 0, { pose: 'carry' });
  put('worker', 98.4, -6.2, -2.4, 0, { pose: 'carry' });
  put('worker', 102.6, -10.0, 0.4, 0, { pose: 'haul' });
  ring(103.3, -5.0, 2, 0.8);
  // lane: neighbours at their doors
  put('talk', 203.35, 57.2, 0.9);
  put('talk', 203.3, 58.3, 2.2);
  put('sit', 203.25, 48.6, Math.PI / 2, 0.42);
  put('talk', 183.4, 11.6, 2.3);
  put('talk', 182.7, 10.8, 0.9);
  ring(34, -4.4, 3, 0.4);
  ring(-6, -14.5, 2, 0.6);
  const stand = (kind, frame, right, out, trade, clip) => {
    const { x, z } = inYard(frame, right, out);
    put(kind, x, z, frame.heading + (kind === 'buyer' ? Math.PI : 0), 0, { trade, clip });
  };
  const { melons, grain, bread, hay, pots, baskets, carpets } = STALLS;
  for (const [frame, trade, behind, buyers] of [
    [grain, 'spice', -1.55, 1],
    [bread, 'bread', -0.95, 2],
    [hay, 'fodder', -1.3, 1],
    [pots, 'jars', -1.2, 1],
    [baskets, 'baskets', -1.2, 0],
    [carpets, 'carpet', -0.95, 1],
  ]) {
    stand('seller', frame, 0.3, behind, trade);
    for (let i = 0; i < buyers; i++) stand('buyer', frame, i * 1.1 - 0.5, 1.15 + (trade === 'spice' ? 0.6 : 0), trade);
  }
  stand('buyer', melons, 1.4, 1.75, 'melon', 'laugh');
  put('worker', 37.4, -5.5, 2.9, 0, { pose: 'haul' });
  for (const [x, z, h] of [
    [12.9, 10.4, Math.PI],
    [14.1, 10.4, Math.PI],
    [5.5, 17.6, Math.PI / 2],
  ])
    put('sit', x, z, h, 0.52);
  for (const a of [2.4, 4.4]) put('sit', SEAT.x + Math.sin(a) * 1.35, SEAT.z + Math.cos(a) * 1.35, a, 0.43);
  for (const a of [0.2, 1.7, 3.2, 4.8]) put('sit', MEAL.x + Math.sin(a) * 1.0, MEAL.z + Math.cos(a) * 1.0, a + Math.PI, 0.02);
  // guests of the cook, an owner waiting for a shoe, a buyer at the door of the silk house
  for (const [right, out, turn] of [
    [-1.15, 2.6, Math.PI / 2],
    [1.3, 2.45, -Math.PI / 2],
    [0.2, 3.35, Math.PI],
  ]) {
    const { x, z } = inYard(CRAFTS.cook, right, out);
    put('sit', x, z, CRAFTS.cook.heading + turn, 0.02);
  }
  stand('buyer', CRAFTS.smith, 1.4, 1.5, 'copper', 'stand_behind');
  stand('buyer', SILK, -1.6, 1.0, 'silk', 'stand_clasped');
  // loading in the square, and filling skins at the pond
  put('worker', 15.9, -10.5, -2.9, 0, { pose: 'haul' });
  put('worker', 8.8, -10.6, 2.8, 0, { pose: 'carry' });
  put('worker', 18.75, 16.0, -Math.PI / 2, 0, { pose: 'haul' });
  put('worker', 20.0, 12.6, 2.4, 0, { pose: 'carry' });
  put('guard', GATE.x + 1.3, GATE.z - 3.6, Math.PI / 2);
  put('guard', GATE.x + 1.3, GATE.z + 3.6, Math.PI / 2);
  put('guard', GATE.x - GATE.deep - 1.6, GATE.z + 3.7, -Math.PI / 2);
  put('worker', -46, 3.3, -1.9, 0, { pose: 'carry' });
  ring(-121, -20.4, 2, 0.9);
  put('sit', -133, -38.9, 0.5, 0.52);
  return spots;
}

/** People beyond the usual number: a traveller, a mother, two children and a grandfather in each group. */
const FAMILY = ['merchant', 'woman', 'child', 'child', 'scholar'],
  MOVES = ['talk', 'listen', 'stand', 'stand_clasped', 'talk_both'];
export const FAREWELLS = GOODBYES.flatMap(({ x, z, turn, count }) =>
  Array.from({ length: count }, (_, i) => {
    const a = turn + (i / count) * Math.PI * 2,
      r = 0.72 + (i % 2) * 0.14;
    return {
      kind: 'talk',
      outfit: FAMILY[i],
      clip: MOVES[i],
      x: x + Math.sin(a) * r,
      z: z + Math.cos(a) * r,
      heading: a + Math.PI,
    };
  }),
);

/** Lines a walker can follow without crossing a stall or the caravan. */
export function makePaths() {
  const { x0, x1 } = MARKET;
  return [
    [
      [204.4, 74],
      [204.2, 46],
      [191, 17.5],
      [178, 7.6],
      [170, 1.7],
      [x1, 1.9],
      [130, 2.0],
      [100, 1.9],
      [70, 2.0],
      [x0, 1.9],
    ],
    [
      [x0, -1.9],
      [66, -2.0],
      [88, -1.9],
      [112, -1.9],
      [140, -2.0],
      [x1 - 1, -1.9],
    ],
    [
      [x0 - 2, 3],
      [33, 3.6],
      [26, 5.6],
      [12, 5.4],
      [4, 5.6],
      [-3, 5],
      [-9, 0.6],
    ],
    [
      [-10, -6.6],
      [2, -6.4],
      [14, -6.3],
      [24, -5.6],
      [31, -4.6],
      [SQUARE.x1 - 2, -3.6],
    ],
    [
      [-3, 22.5],
      [2, 26.5],
      [14, 27.5],
      [26, 26.5],
      [36, 28],
    ],
    [
      [-28, -1.4],
      [-52, -3.2],
      [-90, -15.6],
      [-124, -23],
    ],
  ].map((line) => line.map(([x, z]) => ({ x, z })));
}
