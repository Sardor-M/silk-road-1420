import * as THREE from 'three/webgpu';
import {
  Fn,
  vec2,
  vec3,
  vec4,
  float,
  positionWorldDirection,
  texture,
  uniform,
  mix,
  smoothstep,
  exp,
  pow,
  max,
  clamp,
  asin,
  atan,
} from 'three/tsl';
import { BAND, MOON, SCENE_TO_GALAXY } from './heavens.js';

/** Light lost to the air on the way down: 1 overhead, much less near the horizon, and red goes last. */
export const throughAir = (up) => {
  const air = float(1)
    .div(max(up, 0).add(float(0.025).mul(exp(max(up, 0).mul(-11)))))
    .min(18);
  return exp(vec3(0.06, 0.092, 0.15).mul(air.sub(1)).negate());
};

const DEG = Math.PI / 180;
const toMoon = vec3(
  Math.cos(MOON.azimuth * DEG) * Math.cos(MOON.elevation * DEG),
  Math.sin(MOON.elevation * DEG),
  Math.sin(MOON.azimuth * DEG) * Math.cos(MOON.elevation * DEG),
);

/** The night sky without its single stars: the Milky Way, the air lit by the moon, and the haze along the ground. */
export function createDome(map, shown) {
  const galaxy = new THREE.Matrix3().set(...SCENE_TO_GALAXY.flat()),
    turn = uniform(galaxy);
  const sky = Fn(() => {
    const d = positionWorldDirection.normalize().toVar(),
      up = d.y;
    const g = turn.mul(d).toVar(),
      lon = atan(g.y, g.x).div(Math.PI * 2),
      lat = asin(clamp(g.z, -1, 1)).mul(180 / Math.PI);
    const inBand = smoothstep(BAND, BAND - 14, lat.abs());
    const raw = texture(map, vec2(lon.fract(), lat.div(2 * BAND).add(0.5)), 0).rgb;
    // A gentle curve instead of a cut: the thin glow far from the plane sinks into the night, and dust stays brown, not black.
    const strength = raw.dot(vec3(0.3, 0.5, 0.2)).div(0.4),
      river = raw
        .div(0.4)
        .mul(pow(strength.add(0.001), 0.7))
        .mul(inBand)
        .toVar();
    // yellow toward the middle of the Galaxy, low in the south; paler and cooler overhead and in the north
    const south = exp(lon.sub(lon.add(0.5).floor()).mul(360).div(38).pow(2).negate());
    river.assign(mix(river.dot(vec3(0.3, 0.5, 0.2)).mul(vec3(0.9, 0.99, 1.16)), river.mul(vec3(1.1, 0.95, 0.8)), south.mul(0.62).add(0.2)));
    // the dark clouds themselves give back a little starlight, so that they read as dust and not as holes
    const dust = vec3(0.0125, 0.0088, 0.0058)
      .mul(exp(lat.sub(2).abs().div(-9)))
      .mul(smoothstep(0.28, 0.02, strength))
      .mul(south.mul(0.72).add(0.28))
      .mul(strength.mul(4).add(0.6));
    const lit = river.mul(0.125).mul(south.mul(0.45).add(0.62)).add(dust);

    const h = clamp(up, 0, 1);
    const base = mix(vec3(0.013, 0.0182, 0.027), vec3(0.0036, 0.0054, 0.0108), pow(h, 0.42));
    // airglow is brightest some ten degrees up, where the eye looks along the layer, and dies in the haze below
    const glow = vec3(0.0042, 0.0046, 0.004).mul(exp(h.sub(0.16).abs().mul(-7.5)));
    const haze = exp(h.mul(-26));
    const moonward = d.dot(toMoon).max(0),
      moonlit = vec3(0.012, 0.0165, 0.024)
        .mul(pow(moonward, 7))
        .add(vec3(0.018, 0.022, 0.028).mul(pow(moonward, 60)));
    const col = base
      .add(glow)
      .add(moonlit)
      .add(lit.mul(throughAir(up)).mul(smoothstep(0.0, 0.1, up)))
      .toVar();
    col.assign(mix(col, vec3(0.0145, 0.0205, 0.031).add(moonlit.mul(0.6)), haze.mul(0.8)));
    col.assign(mix(col, vec3(0.0085, 0.0122, 0.0185), smoothstep(0.002, -0.05, up)));
    return vec4(col, smoothstep(0.42, 0.98, shown));
  });
  const material = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, fog: false });
  const colour = sky().toVar();
  material.colorNode = colour.rgb;
  material.opacityNode = colour.a;
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(8000, 48, 32), material);
  mesh.name = 'inn-night';
  mesh.frustumCulled = false;
  mesh.renderOrder = -9;
  return mesh;
}
