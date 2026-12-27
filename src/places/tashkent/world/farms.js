import { roofStore } from './rooftops.js';
import { courtyardHouse, plant } from './town.js';
import { FARMS } from './countryside.js';

/** Farmsteads among the fields: a few courtyard houses, stacks of straw, and trees for shade. */
export function buildFarms(site, trees) {
  FARMS.forEach(({ x, z, heading, houses }, i) => {
    const k = site.kit(`filler-farms${x > 0 ? 'n' : 's'}`, x, z, heading, `farm${i}`),
      r = k.rnd;
    for (let j = 0; j < houses; j++) {
      const plot = { w: r.range(11, 15), d: r.range(11, 16) };
      courtyardHouse(k.within((j - (houses - 1) / 2) * 15.5, 0, r.around(0, 3), r.pick([0, 0, Math.PI]) + r.around(0, 0.1)), plot, trees);
    }
    const edge = houses * 8 + 3;
    for (let j = 0; j < 3; j++) roofStore(k.within(edge + j * 2.6, 0, r.around(0, 4), 0, r.range(1.4, 2)), 0, 0, 0);
    for (let j = 0; j < 5; j++) plant(k, trees, r.around(0, edge), r.pick([-1, 1]) * r.range(10, 14), ['elm', 'mulberry', 'poplar']);
  });
}
