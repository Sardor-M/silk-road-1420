import * as THREE from 'three/webgpu';
import { noise2, smoothstep } from '../../world/landscape/noise.js';

/** Metres along a drift between two rows of corners, and the corners of one row: distance from the wall 0..1. */
const STEP = 0.35,
  ROW = [0, 0.16, 0.34, 0.55, 0.78, 1];

/**
 * Dust that the wind has swept against the foot of walls, as geometry for the ground material.
 * lines: [{ points: [[x, z], ...], side, wide?, high? }]; the dust lies to the right of the line for side 1, to the left for -1.
 */
export function driftGeometry(lines, heightAt, { seed = 3 } = {}) {
  const data = { position: [], normal: [], zone: [], trackA: [], trackB: [] },
    index = [];
  for (const { points, side, wide = 0.55, high = 0.11 } of lines) {
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1];
      const dx = points[i][0] - ax;
      const dz = points[i][1] - az;
      const long = Math.hypot(dx, dz);
      const n = Math.max(1, Math.round(long / STEP));
      const ox = (-dz / long) * side,
        oz = (dx / long) * side;
      for (let k = 0; k <= n; k++) {
        const x = ax + (dx * k) / n,
          z = az + (dz * k) / n,
          much = smoothstep(-0.25, 0.7, noise2(x / 2.3 + z / 3.1, z / 2.7, seed));
        const w = wide * (0.35 + 0.65 * much) * (0.85 + 0.3 * noise2(x / 0.5, z / 0.5, seed + 1)),
          h = high * much;
        ROW.forEach((t, j) => {
          const px = x + ox * w * t,
            pz = z + oz * w * t,
            rise = h * (1 - t) ** 1.7,
            slope = (1.7 * h * (1 - t) ** 0.7) / Math.max(w, 0.05);
          data.position.push(px, heightAt(px, pz) + rise - (j === ROW.length - 1 ? 0.012 : 0), pz);
          const l = Math.hypot(1, slope);
          data.normal.push((ox * slope) / l, 1 / l, (oz * slope) / l);
          data.zone.push(1, 0.05, 0, 0);
          const far = 900 + px + pz / 2;
          data.trackA.push(far, 0, far, 0);
          data.trackB.push(far, 0);
        });
        if (!k) continue;
        for (let j = 0; j < ROW.length - 1; j++) {
          const a = data.position.length / 3 - 2 * ROW.length + j,
            b = a + ROW.length;
          index.push(...(side > 0 ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b]));
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, size] of [
    ['position', 3],
    ['normal', 3],
    ['zone', 4],
    ['trackA', 4],
    ['trackB', 2],
  ])
    g.setAttribute(name, new THREE.Float32BufferAttribute(data[name], size));
  g.setIndex(index);
  return g;
}
