import { Kit, Site } from '../../../../world/bazaar/kit/site.js';
import { rng } from '../../../../world/bazaar/kit/random.js';
import { Batch } from '../../../../world/bazaar/kit/batch.js';

/** A Site whose small goods stay with the place they were made for: the tent, the well, a cairn. */
export class SteppeSite extends Site {
  /** Everything built until the next call belongs to this place. */
  kit(name, x, z, heading, seed) {
    return new SteppeKit(this, this.chunk(name), this.frame(x, z, heading), rng(seed));
  }
  goodsOf(name) {
    if (!this.goods.has(name)) this.goods.set(name, new Batch());
    return this.goods.get(name);
  }
  /** Something only a person on foot runs into, because a camel is already stopped by what stands round it. */
  stopFoot(shape) {
    this.colliders.push({ ...shape, stops: 'foot' });
  }
}

class SteppeKit extends Kit {
  within(x, y, z, turn = 0, scale = 1) {
    return new SteppeKit(this.site, this.chunk, this.f.sub(x, y, z, turn, scale), this.rnd);
  }
  detail(shape, style, x, y, z, turn, scale) {
    this.site.goodsOf(this.chunk.name).add(shape, this.f.m(x, y, z, turn, scale), style);
  }
  /** A box or a post that stops people on foot. */
  stop(x, z, w, d) {
    const p = this.f.point(x, 0, z);
    this.site.stopFoot(d ? { type: 'box', x: p.x, z: p.z, w, d, rot: this.f.heading } : { type: 'circle', x: p.x, z: p.z, r: w });
  }
}
