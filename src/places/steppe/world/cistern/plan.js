import { LAYOUT } from '../../layout.js';
import { clamp01 } from '../../../../world/landscape/noise.js';

/**
 * Measures of the sardoba, in metres. It is built round its own middle with the steps toward +x and then turned by half
 * a circle, so that they face the road.
 */
export const C = LAYOUT.cistern,
  R = C.radius,
  OUT = R + C.wall,
  STEP = C.steps,
  HALF = STEP.width / 2;
export const PORTAL = { front: 10.6, recess: 9.2, back: 5.4, half: 2.9, top: 5.0 };
/** Springing and rise of the two pointed arches. */
export const TALL = [1.9, 1.75],
  DOOR = [0.25, 1.25];
export const BED = -4.4,
  SPRING = 1.55;
/** The ledge at the foot of the stairs, a hand's breadth above the water. */
export const LEDGE = { from: R - 0.7, y: -3.2 };
export const TREADS = 16;
export const ROOF = PORTAL.top + 0.14;

export const archY = ([spring, rise], z) => {
  const a = Math.min(1, Math.abs(z) / HALF);
  return spring + rise * (1 - 0.3 * a) * Math.sqrt(Math.max(0, 1 - a ** 2.7));
};
/** How much open sky reaches a depth inside the stairs. */
export const sink = (y) => clamp01(1 + y * 0.17);

/** Whether a point lies in the walls of the cistern or in the cutting of its steps, with `room` metres round them. */
export function inCistern(x, z, room = 0) {
  const out = C.x - x,
    aside = Math.abs(z - C.z),
    inPortal = out > 0 && out < PORTAL.front + room && aside < PORTAL.half + room,
    inCutting = out > 0 && out < STEP.to + 0.4 + room && aside < HALF + 0.4 + room;
  return inPortal || inCutting || Math.hypot(out, aside) < OUT + room;
}

/** Height of the steps, the ledge or the bed of the pool under a point; null where the land goes on. */
export function depthAt(x, z) {
  const out = C.x - x,
    aside = Math.abs(z - C.z);
  if (aside < HALF && out > LEDGE.from && out < STEP.to) {
    const tread = Math.floor(((STEP.to - out) / (STEP.to - STEP.from)) * TREADS);
    return Math.max(LEDGE.y, (tread * LEDGE.y) / TREADS);
  }
  return Math.hypot(out, aside) < OUT - 0.2 ? BED : null;
}
