import { box, moved, mudBox, panel, rod, tube } from '../../../world/bazaar/kit/shapes.js';
import { plank, shift, wall } from '../../../world/bazaar/kit/joinery.js';
import { TRADES } from '../../../world/bazaar/goods/trades.js';
import * as P from '../../../world/bazaar/goods/pieces.js';
import { barWindow, beamEnds, boardDoor, mudBench, mudWall } from './parts.js';
import { OWN } from './trades.js';
import { MARKET } from '../layout.js';

const { x1, bay: BAY, bays, wall: WALL, floor: FLOOR, roof: ROOF, yard: YARD } = MARKET;
/** Height of the shops, and how far back they go. */
export const LOW = 3.3;
const DEEP = 3.4;

/** One entry per bay, from the lane to the open space. West is on the rider's right and gets the sun. */
export const WEST = [
  'shut',
  'jars',
  'fruit',
  'baskets',
  'silk',
  'silk',
  'silk',
  'melons',
  'melons',
  'spice',
  'shut',
  'yard',
  'yard',
  'yard',
  'yard',
  'saddle',
  'copper',
  'copper',
  'silk',
  'silk',
  'melons',
  'fruit',
  'bread',
  'grain',
  'jars',
  'shut',
];
const EAST = [
  'door',
  'bread',
  'shut',
  'grain',
  'grain',
  'copper',
  'saddle',
  'shut',
  'baskets',
  'carpet',
  'door',
  'saddle',
  'grain',
  'shut',
  'jars',
  'spice',
  'shut',
  'felt',
  'door',
  'fruit',
  'shut',
  'copper',
  'cook',
  'baskets',
  'shut',
  'door',
];

export const shops = [];
for (const [side, list] of [
  [-1, WEST],
  [1, EAST],
])
  list.forEach((trade, i) =>
    shops.push({ side, index: i, trade, x: x1 - (i + 0.5) * BAY, z: side * WALL, heading: side < 0 ? 0 : Math.PI }),
  );

export function shop(k, b, { mud, wood }) {
  const r = k.rnd,
    inner = BAY - 0.4,
    open = TRADES[b.trade] || OWN[b.trade];
  wall(k, 0.4, LOW, DEEP, -BAY / 2, 0, -DEEP / 2, { tint: mud });
  if (b.index === bays - 1 || b.index === YARD.first - 1)
    wall(k, 0.4, LOW, DEEP, (BAY / 2) * -Math.sign(Math.cos(b.heading)), 0, -DEEP / 2, { tint: mud });
  above(k, b, mud, wood);
  if (b.trade === 'door') {
    mudWall(k, BAY, LOW, 0, -0.35, { mud, top: false });
    boardDoor(k, 0, 0.08, -0.02, { w: 1.5, h: 2.15, tint: wood });
    for (const s of [-1, 1]) mudBench(k, s * 1.55, 0.25, 0.95, { mud, mat: false });
    P.jar(k, 1.6, 0.42, 0.25, { h: 0.5, kind: 1 });
    k.collideBox(0, -1.4, BAY, 3.9);
    return;
  }
  wall(k, BAY, FLOOR - 0.06, DEEP + 0.5, 0, 0, -DEEP / 2 + 0.25, { tint: mud, layer: 'brickmud' });
  plank(k, BAY - 0.02, 0.1, 0.14, 0, FLOOR - 0.1, 0.48, { layer: 'log', tint: wood });
  k.solid(
    tube(
      [
        [-BAY / 2, FLOOR - 0.1, 0.05],
        [-BAY / 2 + 0.03, 1.8, 0.09],
        [-BAY / 2, LOW, 0.04],
      ],
      0.095,
      8,
    ),
    { layer: 'log', tint: wood, shift: shift(k) },
  );
  if (!open) {
    shutters(k, inner, mud, wood);
    k.collideBox(0, -1.4, BAY, 3.9);
    return;
  }
  k.solid(box(inner, 0.02, DEEP - 0.1, { bevel: 0.004 }), { layer: 'mat', shift: shift(k) }, 0, FLOOR - 0.055, -DEEP / 2 + 0.2);
  wall(k, BAY, LOW, 0.3, 0, 0, -DEEP + 0.1, { tint: mud });
  plank(k, inner, 0.05, 0.62, 0, 0.3, 0.86, { tint: 0xd8bc98 });
  for (const s of [-1, 1]) for (const z of [0.62, 1.1]) plank(k, 0.07, 0.3, 0.07, s * (inner / 2 - 0.12), 0, z, { layer: 'log' });
  k.solid(moved(panel(1.35, 2.1, true), 0, -1.05, 0), { layer: r.pick(['carpetA', 'carpetB']) }, r.around(0, 0.5), FLOOR - 0.028, -1.55, [
    -Math.PI / 2,
    0,
    Math.PI / 2 + r.around(0, 0.05),
  ]);
  const stage = {
    w: inner - 0.25,
    deck: { y: FLOOR - 0.03, z0: -0.52, z1: 0.42 },
    low: { y: 0.35, z0: 0.6, z1: 1.12 },
    back: { z: -DEEP + 0.26, y0: FLOOR, y1: LOW - 0.35 },
    bar: { y: 2.62, z: 0.1 },
  };
  stage.side = k.within(b.side * (inner / 2 - 0.02), 0, -1.75, (-b.side * Math.PI) / 2); // the side wall that faces the rider
  k.solid(rod([-inner / 2, stage.bar.y, stage.bar.z], [inner / 2, stage.bar.y + 0.02, stage.bar.z], 0.03, 6), {
    layer: 'log',
    tint: wood,
  });
  open(k, stage);
  if (r.chance(0.35)) {
    P.lantern(k, r.pick([-1, 1]) * 0.9, 2.05, -0.8, { size: 1, rope: 0.7 });
    k.lamp(0, 2.1, -0.6, { intensity: 5, range: 6, color: 0xffbe88 });
  }
  wear(k, stage);
  k.collideBox(0, -1.15, BAY, 4.6);
}

/** What years of trade leave on a shop: sums on the back wall, hands on the plaster, spills before the counter. */
function wear(k, { w, back, bar }) {
  const r = k.rnd;
  for (let i = r.int(1, 3); i--;) k.mark('tally', r.around(0, w * 0.4), back.y1 + 0.12, back.z + 0.02, { warp: 0.05 });
  if (r.chance(0.5)) k.mark('hand', r.around(0, w * 0.4), 1.7, back.z + 0.02, { warp: 0.05, tint: 0x5a3a28, strength: 0.5 });
  if (r.chance(0.6)) k.mark('soot', r.around(0, 1), bar.y + 0.25, back.z + 0.02, { warp: 0.05, size: 0.9, strength: 0.6 });
  for (let i = r.int(1, 3); i--;)
    k.mark('stain', r.around(0, w * 0.45), 0.03, r.range(1.3, 1.9), { flat: true, size: r.range(0.4, 0.9), strength: 0.5 });
}

/** A shop whose owner is away: boards in the front, and what was left before them. */
function shutters(k, inner, mud, wood) {
  const r = k.rnd;
  for (let i = 0; i < 7; i++)
    plank(k, inner / 7 - 0.014, 2.0 + r.around(0, 0.03), 0.045, ((i - 3) * inner) / 7, FLOOR, 0.02 + (i % 2) * 0.012, {
      layer: 'log',
      tint: wood,
    });
  for (const y of [0.35, 1.55]) plank(k, inner, 0.09, 0.05, 0, FLOOR + y, 0.07, { layer: 'log', tint: wood });
  wall(k, inner, LOW - FLOOR - 2.0, 0.2, 0, FLOOR + 2.0, -0.05, { tint: mud });
  r.pick([
    () => {
      for (let i = 0; i < 3; i++) P.bale(k, -1 + i * 0.75, FLOOR - 0.02, 0.28, { r: 0.21, h: 0.6 });
    },
    () => {
      for (let i = 0; i < 4; i++) P.basket(k, 1.2, FLOOR + i * 0.09, 0.22, { r: 0.2, h: 0.24 });
      P.jar(k, -1.2, 0, 0.8, { h: 0.7 });
    },
    () => {
      for (let i = 0; i < 6; i++)
        k.solid(rod([-1.6 + i * 0.07, 0, 0.95], [-1.5 + i * 0.05, r.range(2, 2.5), 0.14], 0.022, 5), {
          layer: 'log',
          tint: wood,
        });
    },
  ])();
  k.mark('tally', r.around(0, 1.2), LOW - 0.35, 0.07, { warp: 0.05 });
}

/** Roof of a shop, and on the east side the blind wall that carries the reed roof and keeps the low sun out. */
function above(k, b, mud, wood) {
  plank(k, BAY, 0.18, 0.2, 0, 2.72, 0.05, { layer: 'log', tint: wood, bevel: 0.03 });
  beamEnds(k, BAY, LOW - 0.12, 0, { tint: wood, out: 0.42, gap: 0.5 });
  k.solid(
    box(BAY + 0.02, 0.05, DEEP + 0.75, { bevel: 0.01 }),
    { layer: 'mat', tint: 0xd8c4a0, shift: shift(k) },
    0,
    LOW - 0.04,
    -DEEP / 2 + 0.35,
  );
  k.solid(mudBox(BAY + 0.04, 0.22, DEEP + 0.7, 0.7), { layer: 'mud', tint: mud, warp: 0.05, shift: shift(k) }, 0, LOW, -DEEP / 2 + 0.3);
  if (b.side < 0) {
    // things kept on the low west roofs, seen under the edge of the reed roof
    k.rnd.pick([
      () => {
        for (let i = 0; i < 3; i++) P.basket(k, -1 + i * 0.8, LOW + 0.2, -0.8, { r: 0.26, h: 0.3 });
      },
      () => P.jar(k, 0.6, LOW + 0.2, -0.6, { h: 0.6 }),
      () => {},
      () => {},
    ])();
    wall(k, BAY, LOW + 0.5, 0.5, 0, 0, -DEEP - 0.1, { tint: mud });
    return;
  }
  wall(k, BAY + 0.02, ROOF - LOW + 0.75, 0.42, 0, LOW + 0.15, -0.38, {
    tint: mud,
    layer: k.rnd.pick(['mud', 'mud', 'brickmud']),
  });
  if (k.rnd.chance(0.55)) barWindow(k, k.rnd.around(0, 1), LOW + 0.45, -0.15, { w: 0.6, h: 0.6, tint: wood, shutter: k.rnd.chance(0.5) });
  wall(k, BAY, LOW + 1.2, 0.5, 0, 0, -DEEP - 0.4, { tint: mud });
}
