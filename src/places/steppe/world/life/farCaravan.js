import * as THREE from 'three/webgpu';
import { clamp01 } from '../../../../world/landscape/noise.js';
import { LAYOUT } from '../../layout.js';
import { camelShape, walkerShape } from './shapes.js';
import { troop } from './troop.js';

const GAP = 6.2,
  N = 15;

/** A great caravan far off: it crosses the plain from right to left while the wall comes on, and is swallowed first. */
export function createFarCaravan(heightAt, front, storm) {
  const curve = new THREE.CatmullRomCurve3(LAYOUT.farTrack.map(([x, z]) => new THREE.Vector3(x, 0, z))),
    long = curve.getLength();
  const kinds = [0, 1, 2, 3].map((k) => troop(camelShape(k), 4, front)),
    men = troop(walkerShape(), 5, front),
    v = new THREE.Vector3(),
    d = new THREE.Vector3();
  let along = -1,
    went = 0;
  function update(dt) {
    const { at } = storm,
      shown = at < 1.02,
      want = 165 + 175 * clamp01((at - 0.25) / 0.7);
    for (const t of [...kinds, men]) t.mesh.visible = shown;
    if (!shown) {
      along = -1;
      return;
    }
    if (along < 0 || Math.abs(want - along) > 60) along = want;
    const speed = Math.max(0.55, Math.min(2.4, 0.8 + (want - along) * 0.12));
    along += speed * dt;
    went += speed * dt;
    const place = (s) => {
      const u = clamp01(s / long);
      curve.getPointAt(u, v);
      curve.getTangentAt(u, d);
      return Math.atan2(d.x, d.z);
    };
    for (let i = 0; i < N; i++) {
      const heading = place(along - i * GAP - (i % 5 === 4 ? 1.2 : 0));
      kinds[i % 4].put(i >> 2, v.x, heightAt(v.x, v.z), v.z, heading, 1.32 + 0.12 * ((i * 7) % 3), went * 2.35 + i * 1.7, 1);
    }
    kinds[3].put(3, 0, -50, 0, 0, 1, 0, 0);
    for (let i = 0; i < men.count; i++) {
      const heading = place(along + (i ? -i * 16 + 3 : 5));
      const off = i ? 1.6 : 0;
      men.put(i, v.x + Math.cos(heading) * off, heightAt(v.x, v.z), v.z - Math.sin(heading) * off, heading, 1.3, went * 4.0 + i * 2, 1);
    }
    for (const t of [...kinds, men]) t.done();
  }
  return { meshes: [...kinds, men].map((t) => t.mesh), update };
}
