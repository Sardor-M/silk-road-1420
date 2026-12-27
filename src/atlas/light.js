import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { HOURS } from './hours.js';

export function createLight() {
  const u = {
    sun: uniform(new THREE.Vector3(0, 1, 0)),
    light: uniform(new THREE.Vector3()),
    shade: uniform(new THREE.Vector3()),
    haze: uniform(new THREE.Vector3()),
    power: uniform(1),
    veilLit: uniform(new THREE.Vector3()),
    veilShade: uniform(new THREE.Vector3()),
  };
  const mix = (a, b, k) => a + (b - a) * k,
    blend = (target, a, b, k) => target.set(...a.map((v, i) => mix(v, b[i], k)));
  /** k 0..1 between two hours. `race` turns the sun on by that many days, dimming softly each night. */
  function set(from, to, k, race = 0) {
    const a = HOURS[from],
      b = HOURS[to],
      night = race ? (1 - Math.cos(race * 2 * Math.PI)) / 2 : 0;
    const bearing = (mix(a.sun[0], b.sun[0], k) + race * 360) * (Math.PI / 180),
      rise = mix(a.sun[1], b.sun[1], k) * (Math.PI / 180);
    u.sun.value.set(Math.sin(bearing) * Math.cos(rise), Math.sin(rise), -Math.cos(bearing) * Math.cos(rise));
    blend(u.light.value, a.light, b.light, k).multiplyScalar(1 - night * 0.45);
    blend(u.shade.value, a.shade, b.shade, k);
    blend(u.haze.value, a.haze, b.haze, k).multiplyScalar(1 - night * 0.3);
    blend(u.veilLit.value, a.veil[0], b.veil[0], k);
    blend(u.veilShade.value, a.veil[1], b.veil[1], k);
    u.power.value = mix(a.power, b.power, k);
  }
  set('today', 'today', 0);
  return { u, set };
}
