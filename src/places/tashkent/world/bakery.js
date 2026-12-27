import { ball, box, lathe, mudBox, rod } from '../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../world/bazaar/kit/joinery.js';
import * as P from '../../../world/bazaar/goods/pieces.js';
import { STYLES } from '../../../surfaces/styles.js';
import { barWindow, boardDoor, mudWall } from './parts.js';
import { firewood, ladder, platform, quilt } from './yardthings.js';
import { porch, tree } from './houseparts.js';
import { TABLE, buildOven, buildTable } from './bakehouse.js';
import { dryingRoof } from './roofyard.js';

/** Gateway, front of the house at the back, and its roof. */
const GATE = { x: 1.35, w: 1.5 };
export const HOUSE = { z: -8.6, deep: 4.3, high: 3.05, ladder: 0.35 };

/** A courtyard on the lane where a family bakes for the caravans: clay oven, bread on a table, fruit drying on the roof. */
export function buildBakery(k, w, o) {
  const half = w / 2,
    left = GATE.x - GATE.w / 2 - 0.5,
    right = GATE.x + GATE.w / 2 + 0.5;
  for (const [a, b] of [
    [-half, left],
    [right, half],
  ]) {
    mudWall(k, b - a + 0.1, 1.5, (a + b) / 2, -0.25, { mud: o.mud });
    k.collideBox((a + b) / 2, -0.25, b - a + 0.1, 0.62);
  }
  porch(k, GATE.x, GATE.w, o, 1.7, 1.75);
  for (const s of [-1, 1]) k.collideBox(GATE.x + s * (GATE.w / 2 + 0.26), -0.2, 0.52, 0.9);
  for (const s of [-1, 1]) {
    mudWall(k.within(s * (half - 0.1), 0, HOUSE.z / 2, (-s * Math.PI) / 2), -HOUSE.z, 2.5, 0, 0, { mud: o.mud });
    k.collideBox(s * (half - 0.1), HOUSE.z / 2, 0.6, -HOUSE.z);
  }
  house(k, w, o);
  buildOven(k.within(-half + 0.16, 0, 0), half);
  buildTable(k.within(TABLE.x, 0, TABLE.z, 0.06));
  yard(k, half);
  dryingRoof(k.within(0, HOUSE.high, HOUSE.z), w, HOUSE.deep);
  return true;
}

function house(k, w, o) {
  const { z, deep, high } = HOUSE,
    mud = { layer: 'mud', tint: o.mud, warp: 0.06, care: 0.4 },
    front = k.within(0, 0, z);
  k.solid(mudBox(w, high + 0.3, deep, 0.8, false), { ...mud, shift: shift(k) }, 0, -0.3, z - deep / 2);
  k.solid(mudBox(w + 0.03, 0.7, deep + 0.08, 0.7, false), { layer: 'brickmud', tint: 0xdccab0, warp: 0.06 }, 0, -0.25, z - deep / 2);
  k.collideBox(0, z - deep / 2, w, deep);
  // the parapet stops where the ladder comes up
  const gap = HOUSE.ladder;
  for (const [pw, pd, x, dz] of [
    [w / 2 + gap - 0.4, 0.32, -w / 4 + gap / 2 - 0.2, -0.14],
    [w / 2 - gap - 0.4, 0.32, w / 4 + gap / 2 + 0.2, -0.14],
    [w, 0.32, 0, -deep + 0.14],
    [0.32, deep - 0.3, -w / 2 + 0.14, -deep / 2],
    [0.32, deep - 0.3, w / 2 - 0.14, -deep / 2],
  ])
    k.solid(mudBox(pw, 0.42, pd, 0.5), { ...mud, warp: 0.1, shift: shift(k) }, x, high - 0.05, z + dz);
  boardDoor(front, 1.75, 0.08, 0.05, { w: 1.05, h: 1.9, tint: 0x7fa39a });
  front.solid(mudBox(1.6, 0.2, 0.6, 0.4, false), { layer: 'ground', tint: 0xe0d2ba, warp: 0.03 }, 1.75, -0.08, 0.32);
  barWindow(front, 2.95, 1.35, 0.04, { w: 0.45, h: 0.55, tint: o.wood, shutter: true });
  ladder(k, HOUSE.ladder, z + 0.12, high + 0.75, { lean: 0.95, w: 0.5 });
  front.mark('hand', 1.0, 1.35, 0.03, { warp: 0.06, tint: 0xf4ecdc });
  front.mark('hand', 1.08, 1.12, 0.03, { warp: 0.06, tint: 0xf4ecdc, turn: 0.4, size: 0.15 });
  front.mark('stain', 2.95, 0.95, 0.03, { warp: 0.06, size: 0.9 });
  // shoes left at the door, a broom, and a besom of herbs against the evil eye
  for (const s of [-1, 1]) front.detail(ball(0.045, 0.035, 10, 6), { ...STYLES.leather }, 1.35 + s * 0.05, 0.02, 0.78, 0.2, [1, 1, 2.6]);
  for (let i = 0; i < 30; i++) {
    const a = k.rnd.around(0, 0.12);
    front.detail(rod([-0.55 + a * 0.3, 0.75, 0.16], [-0.55 + a, 0.02, 0.34 + k.rnd.around(0, 0.05)], 0.004, 3), {
      layer: 'mat',
      tint: 0xd8c088,
    });
  }
  front.solid(rod([-0.55, 0.62, 0.17], [-0.5, 1.35, 0.06], 0.014, 6), { layer: 'log' });
  P.herbs(front, 1.75, 2.42, 0.2, { h: 0.34 });
}

/** The open part of the yard. */
function yard(k, half) {
  const r = k.rnd;
  tree(k, 2.75, -5.3, 7.6, 'mulberry');
  k.solid(
    lathe(
      [
        [0.72, -0.1],
        [0.7, 0.13],
        [0.6, 0.18],
        [0.3, 0.12],
      ],
      18,
      { wobble: 0.08 },
    ),
    { layer: 'mud', tint: 0xf0e4d4, warp: 0.04 },
    2.75,
    0,
    -5.3,
  );
  platform(k, 2.6, -2.35, 0.04, { w: 1.7, d: 1.5 });
  firewood(k.within(-half + 0.75, 0, -1.5, Math.PI / 2), 0, 0, 1.5, 0.85);
  const line = [
    [2.7, -5.4],
    [2.35, HOUSE.z],
  ];
  k.solid(rod([line[0][0], 2.2, line[0][1]], [line[1][0], 2.1, line[1][1]], 0.007, 5), { layer: 'sack', tint: 0xc8b088 });
  for (const [t, w, h, style] of [
    [0.28, 0.62, 0.82, { layer: 'cloth', tint: 0xd8cdb8 }],
    [0.52, 0.5, 0.6, { layer: 'stripes', tint: 0xe8d8c0 }],
    [0.74, 0.42, 0.75, { layer: 'cloth', tint: 0x8fa9a6 }],
  ])
    P.drape(k, line[0][0] + (line[1][0] - line[0][0]) * t, 2.2 - 0.1 * t, line[0][1] + (line[1][1] - line[0][1]) * t, {
      w,
      h,
      folds: 2,
      style: { ...style, shift: shift(k) },
      turn: 1.46,
      sway: 0.5,
    });
  quilt(k, -half + 1.5, 1.5, 0, { w: 1.0, front: 0.85 });
  // a coop for the hens, a bucket by the door, a child's clay horse on the ground
  const coop = k.within(3.3, 0, -7.5, -Math.PI / 2);
  coop.solid(mudBox(1.1, 0.62, 0.8, 0.35, false), { layer: 'mud', tint: 0xe8d8c0, warp: 0.05 }, 0, -0.08, 0);
  coop.solid(box(0.26, 0.28, 0.03, { bevel: 0 }), { layer: 'clay', tint: 0x15100c, rough: 1.8 }, 0.1, 0.02, 0.4);
  P.basket(coop, -0.1, 0.55, 0, { r: 0.24, h: 0.2 });
  coop.collideBox(0, 0, 1.1, 0.8);
  P.jar(k, 0.95, 0, -8.05, { h: 0.42, kind: 0 });
  k.detail(ball(0.022, 0.026, 8, 6), { layer: 'clay', tint: 0xc08a5c }, 1.9, 0.045, -3.7, 0, [1.9, 1, 1]);
  for (const [a, b] of [
    [-0.03, 0.012],
    [-0.03, -0.012],
    [0.03, 0.012],
    [0.03, -0.012],
  ])
    k.detail(rod([1.9 + a, 0, -3.7 + b], [1.9 + a, 0.05, -3.7 + b], 0.008, 5), { layer: 'clay', tint: 0xc08a5c });
  k.detail(rod([1.935, 0.08, -3.7], [1.965, 0.115, -3.7], 0.012, 6), { layer: 'clay', tint: 0xc08a5c });
  for (let i = 0; i < 26; i++)
    k.detail(
      ball(0.012, 0.009, 5, 4),
      { layer: 'clay', tint: r.pick([0xe8dcb8, 0x4a2838]) },
      2.75 + r.around(0, 1.1),
      0.0,
      -5.0 + r.around(0, 1.2),
    );
}
