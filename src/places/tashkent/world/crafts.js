import { buildKitchen } from './cook.js';
import { buildSmithy } from './smith.js';
import { buildWheelwright } from './wheelwright.js';

/** Open-air workshops round the square, each facing its own +z. */
export const CRAFTS = {
  smith: { x: -9.0, z: -21.2, heading: 0.55 },
  cook: { x: 17.6, z: -20.2, heading: 0 },
  wheelwright: { x: -4.2, z: 24.6, heading: 2.6 },
};

export function buildCrafts(site) {
  const at = ({ x, z, heading }, name) => site.kit('square-goods', x, z, heading, name);
  buildSmithy(at(CRAFTS.smith, 'smith'));
  buildKitchen(at(CRAFTS.cook, 'cook'));
  buildWheelwright(at(CRAFTS.wheelwright, 'wheelwright'));
}
