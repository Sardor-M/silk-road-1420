/**
 * The map of this place. Every module places things from here.
 * Metres. +X north, +Y up, +Z east; the road runs west, toward -Z. Heading 0 looks toward +Z, PI toward -Z.
 */
export const LAYOUT = {
  start: { x: 0, z: 0, heading: Math.PI },
  road: [
    [0, 0],
    [10, -80],
    [16, -170],
    [4, -250],
    [-6, -330],
    [2, -420],
    [16, -510],
    [6, -600],
    [0, -700],
  ],
  exit: { x: 0, z: -700, r: 9 }, // riding in here moves on to the next place
  playable: { minX: -160, maxX: 160, minZ: -712, maxZ: 14 },

  /** The salt flats, crossed by the road. */
  salt: { x: -20, z: -232, rx: 240, rz: 66 },
  /** The domed cistern. Its steps go down on the side of the road, toward -X. */
  cistern: { x: 21, z: -346, radius: 5.4, wall: 1.1, floor: -4.2, water: -3.35, steps: { from: 6.2, to: 15.4, width: 2.6 } },
  /** A family's felt tent, a stone's throw off the road; its door looks at the road. */
  camp: { x: 35, z: -80, heading: -Math.PI / 2, radius: 2.9, yard: 12 },
  /** The cairn where travellers leave something for a safe crossing. */
  cairn: { x: 6.8, z: -15.5 },
  /** Camels lying in a row against the dust, with people behind them. */
  windbreak: { x: 27, z: -452 },
  /** Metres ridden along the road at which the dust arrives, and by which it has always gone. */
  storm: { arrives: 372, gone: 640 },
  /** The way of the far caravan, along a low rise that crosses the plain behind the cistern. */
  farTrack: [
    [250, -392],
    [150, -418],
    [60, -446],
    [-30, -476],
    [-110, -520],
    [-200, -590],
  ],
  kurgans: [
    { x: -300, z: -395, r: 46, h: 13 },
    { x: 214, z: -96, r: 26, h: 5.5 },
    { x: 420, z: -640, r: 60, h: 16 },
    { x: -92, z: -462, r: 21, h: 4.4 },
    { x: 236, z: -474, r: 17, h: 3.4 },
    { x: 264, z: -508, r: 12, h: 2.2 },
  ],
};
