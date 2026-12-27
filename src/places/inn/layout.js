/**
 * The map of the inn. Metres. +X north, +Y up, +Z east; the road runs west, toward -Z. Heading 0 looks toward +Z, PI toward -Z.
 * The road stays on the ground: gate, courtyard, back gate. The way over the roof is a detour (see RAMP and ROOF).
 */
export const LAYOUT = {
  start: { x: 0, z: 0, heading: Math.PI },
  road: [
    [0, 0],
    [-11, -48],
    [-7, -104],
    [0, -150],
    [0, -176],
    [0, -197],
    [-1, -210],
    [-8, -221],
    [-15.5, -229],
    [-15.5, -246],
    [-10, -268],
    [-6, -292],
  ],
  exit: { x: -6, z: -294, r: 9 },
  playable: { minX: -78, maxX: 78, minZ: -312, maxZ: 14 },
};

/** Outer faces of the four wings, and the courtyard they enclose. */
export const INN = { north: 31.2, south: -31.2, east: -182.6, west: -240.2 };
export const COURT = { north: 22, south: -22, east: -191, west: -231 };
export const GATE = { front: -180, half: 7.2, height: 15, passage: 2.8 };
export const BACK = { x: -15.5, half: 4.9, passage: 2.3, height: 9.2 };
export const HEIGHT = { roof: 5.4, court: 6.35, wall: 6.9, front: 8.6 };
/** The ramp climbs west inside the north wing, from the opening at its foot to the roof. */
export const RAMP = { from: -201, to: -229, x0: 23.6, x1: 29.8, door: [-195, -201] };
/** The part of the roof that can be ridden: the north-west corner and the west wing as far as the back gate. */
export const ROOF = { south: BACK.x + BACK.half, east: COURT.west - 1.9, west: INN.west + 0.8, north: RAMP.x1 };
