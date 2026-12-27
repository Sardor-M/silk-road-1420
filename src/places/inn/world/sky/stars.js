import * as THREE from 'three/webgpu';
import {
  attribute,
  vec3,
  vec4,
  float,
  positionLocal,
  uv,
  exp,
  sin,
  mix,
  smoothstep,
  time,
  varying,
  max,
  cross,
  normalize,
} from 'three/tsl';
import { download } from '../../../../core/download.js';
import { BRIGHT } from './catalog.js';
import { STARS_TO_SCENE, SCENE_TO_GALAXY, apply, fromAngles } from './heavens.js';
import { throughAir } from './dome.js';

const FAR = 7000;
/** Linear colour of a star from its B-V index, never as strong as in a poster. */
function tint(bv) {
  const table = [
    [-0.3, [0.66, 0.79, 1.0]],
    [0.0, [0.82, 0.89, 1.0]],
    [0.4, [0.98, 0.97, 1.0]],
    [0.75, [1.0, 0.91, 0.78]],
    [1.2, [1.0, 0.76, 0.52]],
    [1.8, [1.0, 0.58, 0.32]],
    [2.4, [1.0, 0.45, 0.22]],
  ];
  let i = 1;
  while (i < table.length - 1 && table[i][0] < bv) i++;
  const [a, p] = table[i - 1],
    [b, q] = table[i],
    k = Math.min(1, Math.max(0, (bv - a) / (b - a)));
  return p.map((v, j) => v + (q[j] - v) * k);
}

/** Bright stars from the catalogue, then `faint` more from the file made by tools/inn/milkyway.mjs. */
async function gather(faint) {
  const list = BRIGHT.map((s) => ({ at: apply(STARS_TO_SCENE, fromAngles(s.lon, s.lat)), mag: s.mag, bv: s.bv }));
  const data = new DataView(await download(`${import.meta.env.BASE_URL}textures/inn/stars.bin`));
  const back = SCENE_TO_GALAXY[0].map((_, j) => SCENE_TO_GALAXY.map((row) => row[j]));
  for (let i = 0; i < Math.min(faint, data.byteLength / 6); i++) {
    const lon = (data.getUint16(i * 6, true) / 65535) * 360,
      lat = (data.getUint16(i * 6 + 2, true) / 65535 - 0.5) * 180;
    list.push({
      at: apply(back, fromAngles(lon, lat)),
      mag: 4.3 + (data.getUint8(i * 6 + 4) / 255) * 5.3,
      bv: (data.getUint8(i * 6 + 5) / 255) * 2.4 - 0.4,
    });
  }
  return list.filter((s) => s.at[1] > 0.004);
}

/**
 * Every star is a small round spot of fixed size on the screen, wider than a pixel, so that it slides
 * smoothly from one pixel to the next instead of flickering.
 */
export async function createStars({ faint, shown, pixel }) {
  const stars = await gather(faint),
    n = stars.length;
  const base = new THREE.PlaneGeometry(2, 2),
    g = new THREE.InstancedBufferGeometry();
  g.setIndex(base.index);
  for (const k of ['position', 'uv']) g.setAttribute(k, base.getAttribute(k));
  g.instanceCount = n;
  const place = new Float32Array(n * 4),
    look = new Float32Array(n * 4);
  stars.forEach(({ at, mag, bv }, i) => {
    // a camera and the eye both squeeze the real range of one to a thousand
    const flux = Math.min(6, 4.6 * 10 ** (-0.27 * mag)),
      wide = 0.54 + 0.8 * 10 ** (-0.19 * Math.max(0, mag));
    place.set([...at, wide], i * 4);
    look.set([...tint(bv).map((c) => c * flux), (i * 0.61803) % 1], i * 4);
  });
  g.setAttribute('place', new THREE.InstancedBufferAttribute(place, 4));
  g.setAttribute('look', new THREE.InstancedBufferAttribute(look, 4));

  const at = attribute('place', 'vec4'),
    light = attribute('look', 'vec4'),
    dir = at.xyz;
  const m = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const right = normalize(cross(vec3(0, 1, 0), dir)),
    up = cross(dir, right),
    reach = at.w.mul(pixel).mul(FAR * 3.2);
  m.positionNode = dir.mul(FAR).add(right.mul(positionLocal.x).mul(reach)).add(up.mul(positionLocal.y).mul(reach));
  // unsteady air: slight high up, lively near the horizon
  const seed = light.w.mul(61),
    low = exp(dir.y.mul(-5.5));
  const shake = sin(time.mul(seed.mul(0.09).add(5.1)).add(seed))
    .mul(0.5)
    .add(sin(time.mul(seed.mul(0.05).add(8.7)).add(seed.mul(3))).mul(0.32))
    .add(sin(time.mul(2.3).add(seed.mul(7))).mul(0.3));
  const twinkle = float(1).add(shake.mul(low.mul(0.42).add(0.07)));
  // by dusk and dawn only the brightest are out
  const strength = light.rgb.dot(vec3(0.333)),
    out = mix(smoothstep(0.4, 2.5, strength), 1, smoothstep(0.35, 0.95, shown)).mul(shown);
  const seen = varying(
    light.rgb
      .mul(throughAir(dir.y))
      .mul(twinkle)
      .mul(out)
      .mul(smoothstep(0.004, 0.06, dir.y)),
  );
  const wide = varying(at.w),
    r2 = uv().sub(0.5).mul(6.4).length().pow(2);
  const spot = exp(r2.mul(-0.5)),
    halo = exp(r2.mul(-0.16))
      .mul(0.05)
      .mul(smoothstep(1.1, 1.6, wide));
  m.colorNode = vec4(seen.mul(max(spot.add(halo).sub(0.006), 0)), 1);
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'inn-stars';
  mesh.frustumCulled = false;
  mesh.renderOrder = -8;
  return mesh;
}
