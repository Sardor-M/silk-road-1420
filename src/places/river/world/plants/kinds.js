import { reedClump, tamarisk, turanga } from './grow.js';

/** The picture file in cells of 512 pixels. */
export const COLUMNS = 8,
  ROWS = 4;
const REED = { width: 2.2, height: 4.4, shade: [1.3, 3.5] },
  BUSH = { width: 4, height: 4 },
  TREE = { width: 9.5, height: 9.5 };

/**
 * Every plant: its cell in the picture file and the metres that the cell covers.
 * near: grow it as real leaves close to the rider. shade: width and height of the stand-in that casts its shadow; without one it
 * casts its own picture.
 */
export const KINDS = {
  reedA: { ...REED, cell: [0, 0, 1, 2], near: () => reedClump(11) },
  reedB: { ...REED, cell: [1, 0, 1, 2], near: () => reedClump(23, { stems: 17 }) },
  reedC: { ...REED, cell: [2, 0, 1, 2], near: () => reedClump(37, { stems: 11, spread: 0.52 }) },
  stand: {
    cell: [3, 0, 2, 2],
    width: 4.6,
    height: 4.6,
    shade: [3.2, 4],
    far: () => reedClump(51, { stems: 78, spread: 0.95, wide: 2.0, plain: true }),
  },
  tamariskA: { ...BUSH, cell: [0, 2, 2, 2], near: () => tamarisk(5, { size: 2.9, whips: 48 }) },
  tamariskB: { ...BUSH, cell: [2, 2, 2, 2], near: () => tamarisk(9, { size: 2.3, whips: 40 }) },
  turangaA: { ...TREE, cell: [5, 0, 2, 2], near: () => turanga(3) },
  turangaB: { ...TREE, cell: [4, 2, 2, 2], near: () => turanga(12, { size: 7 }) },
};
export const NAMES = Object.keys(KINDS);
