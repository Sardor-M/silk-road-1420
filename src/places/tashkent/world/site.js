import { Batch } from '../../../world/bazaar/kit/batch.js';
import { rng } from '../../../world/bazaar/kit/random.js';
import { Frame, Kit, Site } from '../../../world/bazaar/kit/site.js';
import { MARKET, SQUARE } from '../layout.js';

/** The bazaar's kit, which can also leave marks on walls. */
class TownKit extends Kit {
  within(x, y, z, turn = 0, scale = 1) {
    return new TownKit(this.site, this.chunk, this.f.sub(x, y, z, turn, scale), this.rnd);
  }
  /** A stain, crack or drawing on a wall that faces this kit's +z, or on the floor with `flat`. See src/surfaces/decals.js. */
  mark(kind, x, y, z, { flat = false, ...look } = {}) {
    const p = this.f.point(x, y, z);
    this.site.marks.push({ kind, x: p.x, y: p.y, z: p.z, face: flat ? 'up' : this.f.heading, ...look });
  }
}

/** The bazaar's Site, with small goods sorted by this town's own map. */
export class TownSite extends Site {
  mats = [];
  trees = [];
  vines = [];
  bridges = [];
  marks = [];
  /** Flat roofs: a frame in the middle of each, and its size inside the parapet. */
  roofs = [];

  goodsAt(matrix) {
    const x = matrix.elements[12],
      z = matrix.elements[14];
    let zone = 't',
      long = 13,
      row = Math.floor(z / 13);
    if (x > MARKET.x0 - 1 && x < MARKET.x1 && z > -14 && z < 9) {
      zone = 'm';
      long = MARKET.bay * 1.5;
      row = z < 0 ? 0 : 1;
    } else if (x > SQUARE.x0 && x < SQUARE.x1 && Math.abs(z) < 24) zone = 's';
    const key = `${zone} ${Math.floor(x / long)} ${row}`;
    if (!this.goods.has(key)) this.goods.set(key, new Batch());
    return this.goods.get(key);
  }
  kit(chunk, x, z, heading, seed) {
    return new TownKit(this, this.chunk(chunk), this.frame(x, z, heading), rng(seed));
  }
}

/** One thing on its own, for whatever has to move: everything that `build(kit)` makes, as a single geometry. */
export function loose(build, seed = 'loose') {
  const batch = new Batch(),
    site = { goodsAt: () => batch, heightAt: () => 0 };
  build(new Kit(site, { solid: batch, cloth: batch }, Frame.at(0, 0, 0), rng(seed)));
  return batch.geometry();
}
