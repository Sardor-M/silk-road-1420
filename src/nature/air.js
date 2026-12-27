import * as THREE from 'three/webgpu';
import { uniform, vec2, vec3, sin } from 'three/tsl';

/**
 * Time and wind for everything that grows. Each moment is kept with the one before it, because temporal
 * anti-aliasing needs to know where a leaf was in the last frame.
 */
export const air = {
  now: { time: uniform(0), wind: uniform(0.3) },
  before: { time: uniform(0), wind: uniform(0.3) },
  heading: uniform(new THREE.Vector2(0.83, 0.55)),
  eye: uniform(new THREE.Vector3()),
  sun: uniform(new THREE.Vector3(0, 1, 0)),
};

let wind = 0.3;
export function updateAir(dt, sky, eye) {
  air.before.time.value = air.now.time.value;
  air.before.wind.value = air.now.wind.value;
  wind += ((sky.weather?.wind ?? 0.3) - wind) * Math.min(1, dt * 0.8);
  // stronger wind also moves things faster, so time itself runs quicker
  air.now.time.value += dt * (0.7 + wind);
  air.now.wind.value = wind;
  air.eye.value.copy(eye);
  air.sun.value.copy(sky.uniforms.sunDir.value);
}

/** How hard the wind blows at a place, about 0..1.5: gusts that travel over the land. */
export function gust(at, { time, wind }) {
  const run = at.x.mul(0.83).add(at.z.mul(0.55));
  const slow = sin(run.mul(-0.09).add(time.mul(0.55)))
    .mul(0.5)
    .add(sin(run.mul(-0.23).add(at.z.mul(0.11)).add(time.mul(1.25))).mul(0.3));
  return slow.add(0.7).mul(wind.mul(1.5).add(0.25));
}

/** Quick trembling of a leaf or blade. phase makes neighbours differ. */
export const tremble = (phase, { time }) =>
  vec3(sin(time.mul(4.3).add(phase)), sin(time.mul(5.7).add(phase.mul(1.7))), sin(time.mul(3.7).add(phase.mul(2.3))));
export const downwind = (amount) => vec2(air.heading.x, air.heading.y).mul(amount);
