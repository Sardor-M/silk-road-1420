import { LAYOUT } from '../../layout.js';
import { fence } from '../bounds.js';
import { INNER, RAIL } from './fittings.js';

const { ferry: F } = LAYOUT,
  HALF = F.length / 2,
  WIDE = F.width / 2,
  REACH = HALF + F.ramp + 0.3,
  AWAY = 1e5;
/** The camel's side of the deck, across it; donkeys stand on one side of it and the ferrymen walk on the other. */
const LANE = { low: -1.75, high: 1.5 };

/** The camel meets chains of small circles, like at the edge of the reeds; see bounds.js. */
const chain = (from, to) =>
  fence(
    [
      { x: from[0], z: from[1] },
      { x: to[0], z: to[1] },
    ],
    { stops: 'camel' },
  );
const box = (x, z, w, d) => [{ type: 'box', x, z, w, d, stops: 'foot' }];

/**
 * Walls that travel with the hull, and at each empty landing one that keeps people on the bank.
 * place(x, open) moves them; open(side) tells whether the way ashore is free at the north (1) or south (-1) end.
 */
export function createWalls() {
  const walls = [];
  /** ashore: +1 or -1 for something that is only there while the way at that end is closed. */
  const add = (shapes, { ashore = 0, sails = true } = {}) => {
    for (const shape of shapes) walls.push({ shape, x: shape.x, z: shape.z, ashore, sails });
  };
  for (const z of [LANE.low, LANE.high]) add(chain([-HALF - F.ramp, z], [HALF + F.ramp, z]));
  add(box(0, RAIL.z, 2 * REACH, 0.1));
  add(box(0, WIDE - 0.02, 2 * REACH, 0.12));
  add(box(0, INNER.z, 2 * INNER.reach, 0.08));
  for (const side of [1, -1]) {
    // beside the narrower ramp there is only water
    add(box(side * (HALF + F.ramp / 2 + 0.1), 2.05, F.ramp + 0.1, 1));
    const end = side * (HALF - 0.3),
      bank = side > 0 ? F.north + REACH : F.south - REACH;
    add([...chain([end, LANE.low], [end, LANE.high]), ...box(side * (HALF - 0.05), 0, 0.12, F.width)], { ashore: side });
    add([...chain([bank, -2.9], [bank, 2.9]), ...box(bank, 0, 0.3, 5.8)], { ashore: side, sails: false });
  }
  return {
    colliders: walls.map((w) => w.shape),
    place(x, open) {
      for (const { shape, x: x0, z, ashore, sails } of walls) {
        shape.x = sails ? x + x0 : x0;
        shape.z = ashore && open(ashore) ? AWAY : F.z + z;
      }
    },
  };
}
