import { LAYOUT } from '../../layout.js';

const { ferry: F } = LAYOUT;
/** Where the hull is right now. Kept by the crossing, read by whoever needs to know what is underfoot. */
export const hull = { x: F.north, bob: 0 };
/** Over the planks between the two ends. */
export const aboard = (x, z, more = 0) => Math.abs(z - F.z) < F.width / 2 && Math.abs(x - hull.x) < F.length / 2 + more;
