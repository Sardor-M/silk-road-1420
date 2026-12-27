import * as THREE from 'three/webgpu';

const TAU = Math.PI * 2;
export const PLANT_CORNERS = ['position', 'normal', 'uv', 'anchor', 'traits'];

/** Within one turn, and clear of its ends, where rounding could change which shape is meant. */
const wrapped = (angle) => Math.min(TAU - 0.001, Math.max(0.001, angle - Math.floor(angle / TAU) * TAU));

/**
 * One shape drawn many times. The list of copies is written anew as the visitor moves; place = (x, y, z, turn),
 * look = (scale, height, tint, share of pieces). `form` picks one of several shapes that joinShapes put into one geometry.
 */
export class Copies {
  constructor(geometry, material, most, corners = PLANT_CORNERS) {
    const g = new THREE.InstancedBufferGeometry();
    for (const name of corners) g.setAttribute(name, geometry.attributes[name]);
    g.setIndex(geometry.index);
    this.place = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
    for (const a of [this.place, this.look]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('place', this.place);
    g.setAttribute('look', this.look);
    g.instanceCount = 0;
    this.shape = geometry;
    this.most = most;
    this.away = new Float32Array(most);
    this.object = new THREE.Mesh(g, material);
    this.object.frustumCulled = false;
    this.object.castShadow = this.object.receiveShadow = true;
    this.object.onBeforeShadow = (renderer, object, camera, shadowCamera) => this.trim(shadowCamera);
    this.object.onAfterShadow = () => this.restore();
    this.clear();
    this.show();
  }

  clear() {
    this.used = this.seen = 0;
  }

  /** away: distance from the visitor. Copies must come in the order of their distance for shadows to be trimmed. */
  add(x, y, z, turn, scale, height, tint, share, away = 0, form = 0) {
    if (this.used >= this.most) return;
    this.away[this.used] = away;
    const i = this.used++ * 4,
      a = this.place.array,
      b = this.look.array;
    a[i] = x;
    a[i + 1] = y;
    a[i + 2] = z;
    a[i + 3] = wrapped(turn) + form * TAU;
    b[i] = scale;
    b[i + 1] = height;
    b[i + 2] = tint;
    b[i + 3] = share;
  }

  /**
   * corners: how much of the shape to draw. shadow(size) says how much of it a shadow map `size` metres wide gets.
   * seen: how many copies, from the first on, the visitor sees; the others are only there for their shadows.
   */
  show(corners = Infinity, shadow = () => corners, seen = this.used) {
    const g = this.object.geometry;
    g.instanceCount = seen;
    g.setDrawRange(0, corners);
    Object.assign(this, { corners, shadow, seen });
    this.object.visible = this.used > 0;
    this.place.needsUpdate = this.look.needsUpdate = this.used > 0;
  }

  /** The near shadow maps cover only a few metres, so copies further off are left out of them. */
  trim({ left, right }) {
    const g = this.object.geometry,
      size = right - left;
    let count = this.used;
    while (count && this.away[count - 1] > size * 1.1 + 8) count--;
    const corners = this.shadow(size);
    g.instanceCount = corners ? count : 0;
    g.drawRange.count = corners;
  }

  restore() {
    this.object.geometry.instanceCount = this.seen;
    this.object.geometry.drawRange.count = this.corners;
  }
}
