import { LAYOUT } from '../layout.js';

/**
 * Every dimension of the building that more than one part needs.
 * Metres, world axes: +X north, +Y up, +Z east. The portal front is the plane z = 0.
 */
const M = LAYOUT.madrasa;

export const FLOOR = M.plinthHeight; // iwan, passage and courtyard share one floor
export const PORTAL = { half: M.portal.width / 2, top: M.portal.height, depth: M.portal.depth };
export const ARCH = { half: M.arch.width / 2, spring: M.arch.springY, apex: M.arch.apexY, depth: M.arch.depth };
export const DADO = 2.9; // top of the marble at the portal's foot
export const WING = { z: -2.4, inner: PORTAL.half, outer: M.width / 2, top: M.wingHeight, dado: 2.3 };
export const BODY = { half: M.width / 2 - 0.4, back: -M.depth + 1, roof: M.wingHeight - 0.7 };
export const MINARET = { ...M.minaret, rearZ: -M.depth + 1.5 };
export const COURT = {
  halfX: M.courtyard.width / 2,
  front: M.courtyard.centerZ + M.courtyard.depth / 2,
  back: M.courtyard.centerZ - M.courtyard.depth / 2,
  z: M.courtyard.centerZ,
  top: M.wingHeight,
  iwan: { frame: 5.3, half: 3.6, spring: 8.9, apex: 13.1, top: 16.4, depth: 4.4 },
};
/** The small rooms on either side of the gate, open toward the iwan. */
export const SIDE_ROOM = { x: 6.05, half: 1.22, deep: 2.4 };
/** Straight way from the iwan to the courtyard. A rider on a camel is 3.2 m tall. */
export const PASSAGE = { half: 2.2, spring: 7.9, apex: 11, from: -ARCH.depth, to: COURT.front - COURT.iwan.depth };
export const DOMES = [
  [-20.2, -11.8],
  [20.2, -11.8],
  [-20.2, -69.5],
  [20.2, -69.5],
].map(([x, z]) => ({ x, z }));
/** The winding stair to the portal's roof stands in the pier north of the great arch. */
export const STAIR = { x: 11.7, z: -4.6, radius: 1.3, around: 13, steps: 138 };
/** Where the stargazers sit on that roof. */
export const LOOKOUT = { x: -3.4, y: PORTAL.top, z: -5 };
/** One student's cell on the north side of the court is open. `z` is its middle, `porch` and `wall` lie before it. */
export const CELL = {
  z: COURT.z + COURT.iwan.frame + (COURT.halfX + 1 - COURT.iwan.frame) / 6,
  half: 1.55,
  deep: 3.7,
  porch: 1.5,
  wall: 0.22,
};
/** Lanterns on marble stands on the square, mirrored to the south side. None stands before the stair or a door. */
export const SQUARE_LANTERNS = [
  [14, 7],
  [22, 7],
  [30, 7],
];
export const STEPS = { half: 9.6, count: 9, tread: 0.38, front: 1.15 };
