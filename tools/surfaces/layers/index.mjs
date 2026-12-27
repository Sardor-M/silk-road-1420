import * as earth from './earth.mjs';
import * as wood from './wood.mjs';
import * as cloth from './cloth.mjs';
import * as goods from './goods.mjs';

/** One painter for each name in src/world/bazaar/layers.js. */
export const PAINT_LAYER = { ...earth, ...wood, ...cloth, ...goods };
