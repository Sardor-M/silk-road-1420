/** The camps along the last stretch of road: where things stand, for the builder, the people, the animals and the ground. */
export const HALT = {
  x: 9,
  z: -15,
  r: 9,
  hearth: { x: 8.2, z: -13.4 },
  packs: { x: 9.9, z: -16.3, turn: -0.55 },
  bell: { x: 6.95, z: -12.1 },
};

export const TENTS = {
  x: -27,
  z: -64,
  r: 17,
  yurt: { x: -28, z: -66, turn: 1.23 },
  ridge: [
    { x: -26, z: -55.4, turn: 1.75 },
    { x: -21.4, z: -76, turn: 0.75, tint: 0xe0cdb0 },
  ],
  hearth: { x: -21.6, z: -64.2 },
  fold: { x: -39, z: -57, r: 4.8 },
  washing: [
    [-23.6, -70.2],
    [-28.2, -73],
  ],
};

export const MERCHANTS = {
  x: 16,
  z: -112,
  r: 16,
  canopy: { x: 15.6, z: -113.6, turn: -1.19 },
  hearth: { x: 9.6, z: -107.6 },
  ridge: { x: 10.2, z: -121, turn: -0.9 },
  packs: [
    [21.4, -104.6, 0.5, 13],
    [22.6, -119.6, -0.6, 16],
    [16.8, -121.2, 0.1, 9],
  ],
};

export const ROADSIDE_WELL = { x: -15.5, z: -130, turn: 0.9, r: 7 };

/** Before the gate, on both sides of the road. */
export const FORECOURT = {
  seller: { x: 9.4, z: -176.6 },
  fold: { x0: -29.5, x1: -15.5, z0: -182.2, z1: -174.6 },
  shed: { x0: 15, x1: 28.5, z: -182.2, deep: 3.4 },
  hearth: { x: -9.6, z: -172.2 },
};

/** Those who came too late for a place in the court. */
export const WALLSIDE = {
  x: 34,
  z: -157,
  r: 13,
  hearth: { x: 34.6, z: -155.4 },
  ridge: [
    { x: 30.2, z: -164.4, turn: 0.35, tint: 0xe6d2b0 },
    { x: 41.4, z: -161.6, turn: -0.75 },
  ],
  packs: [
    [26.4, -157.6, 1.4, 13],
    [37.4, -149.6, 0.3, 10],
  ],
};

/** Wool traders between the tents and the garden. */
export const WOOL = {
  x: -43,
  z: -107,
  r: 10,
  hearth: { x: -38.6, z: -106.2 },
  ridge: { x: -45.6, z: -101.8, turn: 1.9, tint: 0xd8c4a4 },
  packs: [
    [-42.2, -112.6, 0.25, 12],
    [-48.6, -108.4, 1.5, 7],
  ],
};

/** The walled garden of the inn: x0..x1, z0..z1. Its ditch runs outside the east wall and through the middle. */
export const GARDEN = { x: -50, z: -155, r: 27, x0: -66, x1: -37, z0: -171, z1: -139, gate: -148, ditch: -34.2, middle: -156 };

/** A watchtower that was old already when the inn was built, on its mound. */
export const TOWER = { x: 51, z: -76, r: 11, mound: 17, high: 2.6, wide: 3.3 };

/** Cairns beside the road. */
export const WAYMARKS = [
  { x: -7.4, z: -8.2, size: 1 },
  { x: -18.6, z: -40, size: 0.8 },
  { x: 3.8, z: -86, size: 0.9 },
  { x: 5.4, z: -146, size: 1.05 },
];

export const CAMPS = [HALT, TENTS, MERCHANTS, ROADSIDE_WELL, WALLSIDE, WOOL, GARDEN, TOWER];
