import * as THREE from 'three/webgpu';
import {
  texture,
  positionWorld,
  vec3,
  mix,
  smoothstep,
  normalMap,
  attribute,
  uv,
  sin,
  time,
  fract,
  step,
  rotate,
  cameraPosition,
} from 'three/tsl';
import { fbm, noise2, smoothstep as ease, random } from './noise.js';
import { Builder } from './builder.js';
import { FOOTPRINTS, WALLS, toRect } from './plan.js';
import { LAYOUT } from '../layout.js';

const PLAY = { x0: -74, x1: 74, z0: -6, z1: 250 };

/** Height of the land outside the walls: it climbs a little, so that roofs show above roofs. */
export function landHeight(x, z) {
  const d = toRect(x, z, PLAY),
    { citadel } = LAYOUT.skyline;
  const mound = 24 * ease(260, 120, Math.hypot((x - citadel.x) * 0.8, z - citadel.z));
  // dips under the water channel
  return (
    ease(6, 420, d) * 10 +
    ease(20, 200, d) * 5 * fbm(x / 210, z / 210, 3, 61) +
    mound -
    0.05 -
    ease(15, 8, toRect(x, z, FOOTPRINTS.channel))
  );
}

/** Bare earth, fields and orchards from the walls out to the hills. */
export function createLand(tex, haze) {
  const rings = 46,
    spokes = 120,
    position = [],
    index = [];
  for (let j = 0; j <= rings; j++) {
    const r = 40 + 5200 * (j / rings) ** 2.6;
    for (let i = 0; i <= spokes; i++) {
      const a = (i / spokes) * Math.PI * 2,
        x = Math.cos(a) * r,
        z = 60 + Math.sin(a) * r;
      position.push(x, landHeight(x, z), z);
      if (i < spokes && j < rings) {
        const k = j * (spokes + 1) + i;
        index.push(k, k + 1, k + spokes + 1, k + 1, k + spokes + 2, k + spokes + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.96 });
  const p = positionWorld.xz,
    patch = texture(tex.earth, p.div(610)).b;
  const green = smoothstep(0.5, 0.58, patch).mul(smoothstep(60, 220, p.length()));
  material.colorNode = mix(
    texture(tex.earthColor, p.div(4)).rgb,
    texture(tex.earthColor, rotate(p, 0.7).div(23)).rgb,
    smoothstep(25, 130, positionWorld.sub(cameraPosition).length()).mul(0.7).add(0.15),
  )
    .mul(mix(vec3(0.92), vec3(0.34, 0.48, 0.26), green.mul(0.75)))
    .mul(texture(tex.earth, p.div(83)).b.add(0.5));
  haze.apply(material);
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  return mesh;
}

/** Mud plaster and wood for houses and walls. info: height above the ground, depth below the top, seed, window light. */
export function createMudMaterial(tex, light, haze) {
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.93 });
  const info = attribute('info', 'vec4'),
    tint = attribute('color', 'vec3'),
    at = uv().div(3.1).add(info.z.mul(7.3));
  const coarse = texture(tex.earth, uv().div(9.7).add(info.z)).b.sub(0.5);
  const soil = smoothstep(1.1, 0.0, info.x.add(coarse.mul(3))).mul(0.34); // splashed and salty at the foot
  // rain marks from the top
  const streak = smoothstep(0.52, 0.66, texture(tex.earth, uv().mul(0.19, 0.016).add(info.z)).b)
    .mul(smoothstep(2.6, 0.1, info.y))
    .mul(0.36);
  const lifts = smoothstep(0.035, 0.0, fract(info.x.div(0.92)).sub(0.5).abs().mul(0.92).sub(0.005)).mul(0.2); // layers of rammed earth
  const window = step(0.01, info.w);
  const mud = texture(tex.earthColor, at)
    .rgb.mul(vec3(0.9, 0.88, 0.86))
    .mul(coarse.mul(0.9).add(1));
  material.colorNode = mix(mud.mul(soil.oneMinus()).mul(streak.oneMinus()).mul(lifts.oneMinus()), vec3(0.055, 0.042, 0.032), window).mul(
    tint,
  );
  const s = texture(tex.earth, at).rg;
  material.normalNode = normalMap(vec3(s.x.oneMinus(), s.y, 1));
  // lit rooms; each flickers in its own way
  const flicker = sin(time.mul(info.z.mul(5).add(6)).add(info.z.mul(90)))
    .mul(0.1)
    .add(0.95);
  const pane = smoothstep(0.0, 0.25, uv().x)
    .mul(smoothstep(1.0, 0.75, uv().x))
    .mul(smoothstep(-0.1, 0.5, uv().y))
    .mul(0.6)
    .add(0.4);
  material.emissiveNode = vec3(1.0, 0.4, 0.1).mul(info.w).mul(light.lamps).mul(flicker).mul(pane).mul(2.1);
  return haze.apply(material);
}

/** The rammed-earth garden walls round the square, with their colliders. */
export function createWalls(material) {
  const b = new Builder(),
    r = random(12),
    colliders = [];
  for (const { a, b: end, height } of WALLS) {
    const dx = end[0] - a[0],
      dz = end[1] - a[1],
      length = Math.hypot(dx, dz),
      n = Math.max(2, Math.round(length / 0.8));
    b.place(a[0], 0, a[1], Math.atan2(-dz, dx));
    const shade = r.range(0.9, 1.04);
    b.tint = [shade, shade * 0.985, shade * 0.96];
    const seed = r(),
      ring = [];
    for (let i = 0; i <= n; i++) {
      const x = (i / n) * length,
        w = noise2(x / 3.1, seed * 90, 5),
        top = height + 0.16 * w + 0.1 * noise2(x / 0.9, seed * 50, 6);
      const lean = 0.05 * noise2(x / 5, seed * 30, 8);
      // half a cross-section: foot, belly, shoulder, crown
      ring.push(
        [
          [-0.42, -0.4],
          [-0.38 + 0.03 * noise2(x, 3, 9), height * 0.4],
          [-0.27, top - 0.16],
          [-0.12, top],
          [0.12, top],
          [0.27, top - 0.16],
          [0.38 + 0.03 * noise2(x, 7, 9), height * 0.4],
          [0.42, -0.4],
        ].map(([z, y]) => [x, y, z + lean * y]),
      );
    }
    const base = b.position.length / 3,
      rows = 8;
    ring.forEach((points, i) =>
      points.forEach((p, k) => {
        const q = points[Math.min(7, k + 1)],
          o = points[Math.max(0, k - 1)];
        const ny = o[2] - q[2] > 0 ? 0 : q[2] - o[2],
          nz = -(q[1] - o[1]),
          l = Math.hypot(ny, nz) || 1;
        b.vertex(p, [0, ny / l, nz / l], [p[0], k < 4 ? p[1] : 6 - p[1]], [p[1], height - p[1], seed, 0]);
        if (i < n && k < rows - 1) {
          const s = base + i * rows + k;
          b.index.push(s, s + 1, s + rows, s + 1, s + rows + 1, s + rows);
        }
      }),
    );
    colliders.push({ type: 'box', x: (a[0] + end[0]) / 2, z: (a[1] + end[1]) / 2, w: Math.abs(dx) + 0.8, d: Math.abs(dz) + 0.8 });
  }
  const mesh = new THREE.Mesh(b.geometry(), material);
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh, colliders };
}

/** Everything the houses must keep away from. */
const { madrasa, caravanserai, khanaqah, street } = FOOTPRINTS;
const grow = (f, m) => ({ x0: f.x0 - m, x1: f.x1 + m, z0: f.z0 - m, z1: f.z1 + m });
const KEEP_OUT = [grow(madrasa, 5), grow(caravanserai, 6), grow(khanaqah, 7), grow(street, 13), { x0: -73, x1: 73, z0: -4, z1: 107.5 }];
export const isFree = (x, z, size = 0) => KEEP_OUT.every((k) => toRect(x, z, k) > size);
