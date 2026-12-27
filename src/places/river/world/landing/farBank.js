import { basket, jar } from '../../../../world/bazaar/goods/pieces.js';
import { plank, shift } from '../../../../world/bazaar/kit/joinery.js';
import { pole } from '../../../../world/bazaar/kit/shapes.js';
import { LAYOUT } from '../../layout.js';
import { sheaves } from '../making/reed.js';
import { boatGear, skiff } from './boats.js';
import { mat } from './camp.js';
import { fishRack } from './frames.js';
import { hut } from './hut.js';
import { netHeap, netRack } from './nets.js';

const { x: X, z: Z } = LAYOUT.farLanding;
/** The hut whose fire is burning. */
export const FAR_HUT = { x: X - 9, z: Z - 5, ridge: 2.5 };

/** Two planks side by side on driven poles, from the sand out to where a boat floats. */
function jetty(k, long = 9) {
  const deck = 0.46;
  for (let z = 0.6; z < long; z += 2.6) {
    for (const x of [-0.42, 0.42]) k.solid(pole(0.055, 0.045, 2.6, 7, 0.05, z), { layer: 'log', shift: shift(k) }, x, deck - 1.85, z);
    plank(k, 1.02, 0.07, 0.12, 0, deck - 0.09, z);
  }
  for (const x of [-0.26, 0.26]) {
    for (let z = 0; z < long; z += long / 2) plank(k, 0.46, 0.05, long / 2 - 0.03, x, deck - 0.02, z + long / 4, { tint: 0xd8ccb4 });
  }
}

/** The landing place of the far bank: a hut, a jetty, two boats and what people wait beside. */
export function farBank(kit, heightAt) {
  hut(kit(FAR_HUT.x, FAR_HUT.z, 1.3), { w: 3, d: 3.6, wall: 1.45, ridge: FAR_HUT.ridge });
  const start = kit(X + 5, Z, 1.45),
    level = start.within(0, 0, 0);
  level.f.matrix.elements[13] = 0;
  jetty(level);
  const tied = kit(X + 11.5, Z + 2.6, 1.7).within(0, 0, 0);
  tied.f.matrix.elements[13] = -0.07;
  skiff(tied, { floor: 0.12 });
  boatGear(tied, { floor: 0.12 });
  if (heightAt(X + 3, Z - 7) > 0) skiff(kit(X + 3, Z - 7, 0.9).within(0, 0.03, 0, [0, 0, 0.12]), { long: 4 });
  netRack(kit(X - 4, Z + 8, 1.2), { poles: 3 });
  fishRack(kit(X - 7, Z + 3, 0.4), { w: 2.2 });
  netHeap(kit(X + 1.5, Z + 4.5));
  sheaves(kit(X - 12, Z - 1), 4);
  mat(kit(X - 5.6, Z - 3.6, 1.2));
  basket(kit(X + 1, Z - 2.4), 0, 0, 0, { r: 0.3, h: 0.3 });
  jar(kit(X - 6.4, Z - 2.2), 0, 0, 0, { h: 0.5 });
}
