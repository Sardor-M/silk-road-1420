import { LAYOUT } from '../layout.js';
import { FOOTPRINTS, POOLSIDE, toRect, TREES, WALLS } from './plan.js';

const { madrasa } = LAYOUT,
  { portal } = madrasa;
/** Trees further from all water than this are too small in it to matter. */
const NEAR_WATER = 12;

/** What the water on the square mirrors, see mirror.js. */
export const AROUND = {
  blocks: [
    [FOOTPRINTS.caravanserai, LAYOUT.caravanserai.height],
    [{ x0: -madrasa.width / 2, x1: madrasa.width / 2, z0: -madrasa.depth, z1: -2 }, 14],
    [{ x0: -portal.width / 2, x1: portal.width / 2, z0: -portal.depth, z1: 0 }, portal.height],
    [FOOTPRINTS.khanaqah, LAYOUT.khanaqah.height * 0.6],
    ...WALLS.map(({ a, b, height }) => {
      const [x0, x1] = [a[0], b[0]].sort((p, q) => p - q),
        [z0, z1] = [a[1], b[1]].sort((p, q) => p - q);
      return [{ x0: x0 - 0.4, x1: x1 + 0.4, z0: z0 - 0.4, z1: z1 + 0.4 }, height];
    }),
  ],
  trees: TREES.filter((t) => Math.min(toRect(t.x, t.z, FOOTPRINTS.channel), toRect(t.x, t.z, POOLSIDE)) < NEAR_WATER),
};
