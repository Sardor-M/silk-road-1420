import { COURT, GATE, HEIGHT, INN } from '../layout.js';
import { GARDEN } from './camps.js';
import { IWAN } from './plan.js';

const box = (x0, x1, z0, z1) => ({ x0, x1, z0, z1 });

/** What the troughs, the ditches and the wet ground mirror, see src/world/landscape/mirror.js. */
export const around = (trees) => ({
  // where two begin at the same line, the first one shows
  blocks: [
    [box(-GATE.half, GATE.half, COURT.east, GATE.front), GATE.height, 0.05],
    [box(IWAN.x - IWAN.half, IWAN.x + IWAN.half, INN.west, COURT.west), HEIGHT.front, 0.16],
    [box(COURT.south, COURT.north, COURT.west, COURT.east), HEIGHT.wall, 0.09],
    [box(INN.south, INN.north, INN.west, INN.east), HEIGHT.wall],
    [box(GARDEN.x0, GARDEN.x1, GARDEN.z0, GARDEN.z1), 1.95],
  ],
  trees: trees.filter(({ kind, x }) => kind !== 'saxaul' && x > GARDEN.x1),
});
