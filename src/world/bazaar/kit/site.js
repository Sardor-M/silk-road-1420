import * as THREE from 'three/webgpu';
import { Batch } from './batch.js';

const q = new THREE.Quaternion(),
  e = new THREE.Euler(),
  s = new THREE.Vector3(),
  t = new THREE.Vector3();

/** A place with its own axes: +z is the way it faces, +x runs across, y = 0 is its floor. */
export class Frame {
  constructor(matrix) {
    this.matrix = matrix;
  }
  static at(x, y, z, heading = 0) {
    return new Frame(new THREE.Matrix4().makeRotationY(heading).setPosition(x, y, z));
  }
  /** Matrix for something at x, y, z here. turn: heading, or [rx, ry, rz]. scale: number or [x, y, z]. */
  m(x = 0, y = 0, z = 0, turn = 0, scale = 1) {
    if (Array.isArray(turn)) e.set(turn[0], turn[1], turn[2], 'YXZ');
    else e.set(0, turn, 0);
    if (Array.isArray(scale)) s.fromArray(scale);
    else s.setScalar(scale);
    return new THREE.Matrix4().compose(t.set(x, y, z), q.setFromEuler(e), s).premultiply(this.matrix);
  }
  sub(x, y, z, turn = 0, scale = 1) {
    return new Frame(this.m(x, y, z, turn, scale));
  }
  point(x, y, z) {
    return new THREE.Vector3(x, y, z).applyMatrix4(this.matrix);
  }
  get heading() {
    const m = this.matrix.elements;
    return Math.atan2(m[8], m[10]);
  }
}

const CELL = 4.4; // one street bay

/** Everything being built, sorted into chunks that can be hidden or culled on their own. */
export class Site {
  constructor(heightAt) {
    this.heightAt = heightAt;
    this.chunks = new Map();
    this.goods = new Map();
    this.colliders = [];
    this.blockers = [];
    this.lamps = [];
    this.glows = [];
    this.bays = new Map();
    /** The water in basins and troughs. */
    this.water = new Batch();
  }

  chunk(name) {
    if (!this.chunks.has(name)) this.chunks.set(name, { name, solid: new Batch(), cloth: new Batch(), tiles: new Map() });
    return this.chunks.get(name);
  }
  /** Small goods, unless the chunk is `whole`, are kept in squares of the map, so that far ones can be swapped or hidden. */
  goodsAt(matrix) {
    const e = matrix.elements,
      street = e[14] > 104 && e[12] < -30,
      x = Math.floor(street ? 0 : (e[12] + 80) / 40),
      z = street ? Math.floor((e[14] - 104) / CELL) : 0;
    const key = `${street ? 'street' : 'square'} ${x} ${z}`;
    if (!this.goods.has(key)) this.goods.set(key, new Batch());
    return this.goods.get(key);
  }
  frame(x, z, heading = 0) {
    return Frame.at(x, this.heightAt(x, z), z, heading);
  }

  /** Solid at camel height. w across, d along the frame's z. */
  collideBox(f, x, z, w, d) {
    const p = f.point(x, 0, z);
    this.colliders.push({ type: 'box', x: p.x, z: p.z, w, d, rot: f.heading });
  }
  collideCircle(f, x, z, r) {
    const p = f.point(x, 0, z);
    this.colliders.push({ type: 'circle', x: p.x, z: p.z, r });
  }

  /** Something that shades the street's light volume. pass: share of light that gets through. */
  block(f, x, y, z, w, h, d, pass = 0) {
    const min = new THREE.Vector3(Infinity, Infinity, Infinity),
      max = min.clone().negate();
    for (const i of [-0.5, 0.5]) {
      for (const j of [0, 1]) {
        for (const k of [-0.5, 0.5]) {
          const p = f.point(x + w * i, y + h * j, z + d * k);
          min.min(p);
          max.max(p);
        }
      }
    }
    this.blockers.push({ min: min.toArray(), max: max.toArray(), pass });
  }

  lamp(position, options = {}) {
    this.lamps.push({ position, ...options });
  }
  /** Small flame that only exists in the street's baked light, so it costs nothing to draw. */
  glow(position, intensity = 6, range = 5) {
    this.glows.push({ position, intensity, range });
  }
}

/** One workplace: a frame, the chunk it writes to, and short names for the usual calls. */
export class Kit {
  constructor(site, chunk, frame, rnd) {
    Object.assign(this, { site, chunk, f: frame, rnd });
  }
  within(x, y, z, turn = 0, scale = 1) {
    return new Kit(this.site, this.chunk, this.f.sub(x, y, z, turn, scale), this.rnd);
  }
  solid(shape, style, x, y, z, turn, scale) {
    this.chunk.solid.add(shape, this.f.m(x, y, z, turn, scale), style);
  }
  detail(shape, style, x, y, z, turn, scale) {
    const m = this.f.m(x, y, z, turn, scale);
    (this.chunk?.whole ? this.chunk.solid : this.site.goodsAt(m)).add(shape, m, style);
  }
  cloth(shape, style, x, y, z, turn, scale) {
    this.chunk.cloth.add(shape, this.f.m(x, y, z, turn, scale), style);
  }
  water(shape, x, y, z, turn) {
    this.site.water.add(shape, this.f.m(x, y, z, turn), { layer: 'clay' });
  }
  tile(name, shape, x, y, z, turn, scale) {
    if (!this.chunk.tiles.has(name)) this.chunk.tiles.set(name, new Batch());
    this.chunk.tiles.get(name).add(shape, this.f.m(x, y, z, turn, scale), {});
  }
  glow(x, y, z, ...rest) {
    this.site.glow(this.f.point(x, y, z), ...rest);
  }
  lamp(x, y, z, options) {
    this.site.lamp(this.f.point(x, y, z), options);
  }
  collideBox(x, z, w, d) {
    this.site.collideBox(this.f, x, z, w, d);
  }
  collideCircle(x, z, r) {
    this.site.collideCircle(this.f, x, z, r);
  }
  block(...a) {
    this.site.block(this.f, ...a);
  }
}
