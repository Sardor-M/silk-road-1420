/** Places beside the road where people have settled for a day or a season. Headings as everywhere: 0 looks toward +Z. */
export const TOLL = { x: -13.4, z: -51, heading: Math.PI / 2 };
/** The beam that can be let down across the road: its hinge, its length, and how steeply it stands when the road is open. */
export const BEAM = { x: -9.4, z: -47.4, length: 9.2, open: 1.05 };
/** The part of the wall a stone carver has begun to smooth. The heading looks out of the wall, y is its lower edge. */
export const CARVING = { x: -24.72, y: 5.15, z: -251.9, heading: 1.834, wide: 2.5, high: 1.45 };
export const PASTURE = { x: 17.5, z: -42 };
export const FOLD = { x: 36.6, z: -221.6, r: 3.6 };
/** The cloth of the travellers who rest at the spring. */
export const REST = { x: 59.1, z: -248.4, heading: -Math.PI / 2 };
export const HEARTH = { x: 60, z: -246.2 };
/** A paved ledge on the slope before the last rise, and the stair that leads to it. */
export const LOOKOUT = { x: -19.4, y: 20.3, z: -402.6, wide: 3, deep: 3.4, foot: { x: -13.4, z: -407.4 }, steps: 11 };
/** Narrow ways that sheep and goats have trodden: from the fold to the water and the grazing, and up behind the toll. */
export const TRAILS = [
  [
    [32, -222],
    [27, -226],
    [22, -231],
    [17, -238],
    [13, -247],
  ],
  [
    [31.5, -219],
    [24, -217],
    [16, -218],
    [9, -223],
  ],
  [
    [33, -225.5],
    [37, -232],
    [44, -238],
    [51, -240],
    [57, -238.5],
  ],
  [
    [29.5, -228],
    [28, -238],
    [31, -247],
    [38, -254],
    [45, -262],
    [49, -274],
  ],
  [
    [7, -42],
    [12, -43],
    [18, -45],
    [23, -51],
    [24, -57],
  ],
].map((line) => line.map(([x, z]) => ({ x, z })));
/** Where a visitor can kneel by the water. */
export const DRINK = { brook: { x: 4.1, z: -57.5 }, spring: { x: 68.3, z: -237.9 } };
/** Where stones sometimes come down from the cliff. */
export const LOOSE = { x: -27.2, z: -199.6, top: 11 };

/** Where nothing may grow and no block may lie. */
export const KEEP_CLEAR = [
  { x: TOLL.x, z: TOLL.z, r: 3.6 },
  { x: BEAM.x, z: BEAM.z, r: 1.3 },
  { x: CARVING.x + 1.5, z: CARVING.z - 0.4, r: 2.6 },
  { x: PASTURE.x, z: PASTURE.z, r: 1.2 },
  { x: FOLD.x, z: FOLD.z, r: FOLD.r + 0.7 },
  { x: REST.x, z: REST.z, r: 2.6 },
  { x: -13.4, z: -65.3, r: 2.9 }, // the circle for knucklebones, see src/game/jobs/pass.js
  { ...DRINK.brook, r: 1.2 },
  { ...DRINK.spring, r: 1.2 },
  { x: LOOKOUT.x, z: LOOKOUT.z, r: 2.8 },
  { x: (LOOKOUT.x + LOOKOUT.foot.x) / 2, z: (LOOKOUT.z + LOOKOUT.foot.z) / 2, r: 2.2 },
];
