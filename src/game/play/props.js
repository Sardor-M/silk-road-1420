import * as THREE from 'three/webgpu';
import { color, float, uniform } from 'three/tsl';
import { STAR } from '../../ui/girih.js';

const widest = Math.max(...STAR.map(([x, y]) => Math.hypot(x, y)));

export function starGeometry(size, depth = 0.05, hole = 0) {
  const ring = (k) => STAR.map(([x, y]) => new THREE.Vector2((x / widest) * k, (y / widest) * k)),
    shape = new THREE.Shape(ring(size));
  if (hole) shape.holes.push(new THREE.Path(ring(size * hole).reverse()));
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.25,
    bevelSize: depth * 0.25,
    bevelSegments: 1,
    steps: 1,
  }).translate(0, 0, -depth / 2);
}

/** Paint that is as bright at midnight as at noon. Call shine() every frame. */
export function createGlow(ctx) {
  const level = uniform(1);
  return {
    paint(hex, { strength = 1, opacity = null } = {}) {
      const m = new THREE.MeshBasicNodeMaterial({ fog: false });
      m.colorNode = color(hex).mul(strength).mul(level);
      if (opacity !== null) Object.assign(m, { transparent: true, depthWrite: false, side: THREE.DoubleSide, opacityNode: float(opacity) });
      return m;
    },
    shine() {
      level.value = 0.85 / Math.max(0.2, ctx.sky.values.exposure);
    },
  };
}

export const mix = (a, b, k) => a + (b - a) * k;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ease = (k) => {
  const t = clamp(k, 0, 1);
  return t * t * (3 - 2 * t);
};
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
export const mixAll = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
/** A slow, never repeating sway between -1 and 1. */
export const sway = (t, seed = 0) =>
  Math.sin(t * 0.73 + seed) * 0.5 + Math.sin(t * 1.61 + seed * 2.3) * 0.3 + Math.sin(t * 2.93 + seed * 4.1) * 0.2;

/** A ring in the picture that follows a point of the world. */
export function createRing(slot) {
  const it = document.createElement('i');
  it.className = 'play-ring';
  slot.append(it);
  return {
    show({ x, y, ahead = true }, size, good = false) {
      it.hidden = !ahead;
      it.style.translate = `${x - size / 2}px ${y - size / 2}px`;
      it.style.width = it.style.height = `${size}px`;
      it.classList.toggle('good', good);
    },
    hide() {
      it.hidden = true;
    },
    remove() {
      it.remove();
    },
  };
}
