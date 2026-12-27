import { Batch } from '../../../../world/bazaar/kit/batch.js';
import { Kit, Site } from '../../../../world/bazaar/kit/site.js';
import { rng } from '../../../../world/bazaar/kit/random.js';
import { setFineness } from '../../../../world/bazaar/kit/shapes.js';
import { buildOuter } from './outer.js';
import { buildBackGate, buildGate } from './gates.js';
import { buildCourt } from './court.js';
import { buildRamp, buildRoof } from './ramp.js';
import { buildYard } from './yard.js';
import { buildCamps } from './camp.js';
import { buildOutlands } from './outlands.js';

/** Small goods sorted into squares of the court, so that far ones can be simplified. */
class InnSite extends Site {
  fires = [];

  goodsAt(matrix) {
    const e = matrix.elements,
      key = `${Math.floor(e[12] / 13)} ${Math.floor(e[14] / 13)}`;
    if (!this.goods.has(key)) this.goods.set(key, new Batch());
    return this.goods.get(key);
  }
}

/** Builds everything of brick, wood and cloth. The bake tool calls this too, for the walls and lamps. */
export function build() {
  const site = new InnSite(() => 0);
  // one chunk: the whole inn is about 60 m wide and rarely out of view, so few draws matter more than culling
  const kit = (name, x, z, heading, chunk = 'inn') => new Kit(site, site.chunk(chunk), site.frame(x, z, heading), rng(`${name} ${x} ${z}`));
  buildOuter(site, kit);
  buildGate(site, kit);
  buildBackGate(site, kit);
  buildCourt(site, kit);
  buildRamp(site, kit);
  buildRoof(site, kit);
  buildYard(site, kit);
  buildCamps(site, kit);
  buildOutlands(kit);
  return site;
}
export function buildFar() {
  setFineness(0.5);
  const site = build();
  setFineness(1);
  return site;
}
