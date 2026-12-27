import * as THREE from 'three/webgpu';

export const TAU = Math.PI * 2;
export const X = new THREE.Vector3(1, 0, 0),
  Y = new THREE.Vector3(0, 1, 0),
  Z = new THREE.Vector3(0, 0, 1);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const fract = (v) => v - Math.floor(v);
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const random = (a, b) => a + Math.random() * (b - a);

/** Straight pieces through [x, y] pairs with rising x. */
export function line(points) {
  return (x) => {
    let i = 0;
    while (i < points.length - 2 && x > points[i + 1][0]) i++;
    const [x0, y0] = points[i],
      [x1, y1] = points[i + 1];
    return lerp(y0, y1, clamp((x - x0) / (x1 - x0), 0, 1));
  };
}

/** Damped spring for things that swing or trail behind. */
export class Spring {
  constructor(hertz, damping) {
    this.w = hertz * TAU;
    this.z = damping;
    this.x = 0;
    this.v = 0;
  }
  step(target, dt, push = 0) {
    const n = Math.max(1, Math.ceil(dt / 0.012)),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (this.w * this.w * (target - this.x) - 2 * this.z * this.w * this.v + push) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}
