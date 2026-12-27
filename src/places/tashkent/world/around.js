import { WALL_HIGH } from './citywall.js';
import { POND } from './pond.js';
import { COUNTRY, DITCHES, LANE, SQUARE, beside, toLine } from '../layout.js';

/** Metres from the pond or the lane's ditch within which a tree shows in the water. */
const NEAR = 9;
/** Heights of the houses round the square, the lane's walls, the orchard walls and the poplars behind them. */
const HOUSES = 4,
  LANE_WALLS = 3.4,
  ORCHARDS = 1.9,
  POPLARS = 13;

const stretches = (line, height, leafy) => line.slice(1).map((end, i) => [line[i], end, height, leafy]);
const road = (off, height, leafy) => stretches(beside(COUNTRY.points, off).slice(0, 5), height, leafy);

/** What the pond and the trough mirror, see src/world/landscape/mirror.js. */
export function aroundSquare(trees) {
  const { x0, x1, z0, z1 } = SQUARE;
  return {
    walls: [
      ...stretches(
        [
          [x0, z0],
          [x1, z0],
          [x1, z1],
          [x0, z1],
        ],
        HOUSES,
      ),
      [[x0, z0], [x0, z1], WALL_HIGH + 0.8],
    ],
    trees: trees.filter(({ x, z }) => Math.hypot(x - POND.x, z - POND.z) < NEAR + POND.w / 2),
  };
}

/** What the ditches and their wet banks mirror. */
export const alongWay = (trees) => ({
  walls: [
    ...stretches(beside(LANE.points, -LANE.half), LANE_WALLS),
    ...stretches(beside(LANE.points, LANE.half), LANE_WALLS),
    ...road(-COUNTRY.half - 1.2, ORCHARDS),
    ...road(COUNTRY.ditch + 1.5, ORCHARDS),
    ...road(-COUNTRY.half - 3.4, POPLARS, true),
    ...road(COUNTRY.ditch + 3.8, POPLARS, true),
  ],
  trees: trees.filter(({ x, z }) => toLine(x, z, DITCHES[0]) < NEAR),
});
