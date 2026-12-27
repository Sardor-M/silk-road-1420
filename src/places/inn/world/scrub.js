import * as THREE from 'three/webgpu';
import { attribute, mix, positionLocal, smoothstep, uniform } from 'three/tsl';
import { fbm, noise2, random, smoothstep as ease } from '../../../world/landscape/noise.js';
import { besideRoad, outside, relief, toCamp } from './relief.js';
import { INN } from '../layout.js';

/** How many clumps stand on the plain, by quality.detail, and how far out. */
const COUNT = [900, 1900, 3200],
  REACH = 340;
/** Nearer than this the leaves of ../growth.js are drawn in the same spot. */
const LEAVES = [26, 40];

const TWIGS = 74;

/** A ragged cushion of twigs that all start near the root. Each is one long triangle, lit as part of the whole bush. */
function clump() {
  const r = random(12),
    position = [],
    normal = [],
    tip = new THREE.Vector3(),
    side = new THREE.Vector3(),
    out = new THREE.Vector3();
  for (let i = 0; i < TWIGS; i++) {
    const a = i * 2.4 + r.range(-0.4, 0.4),
      flat = Math.sqrt(r()),
      long = r.range(0.7, 1.15);
    out.set(Math.cos(a) * flat, 0.2 + 0.85 * Math.sqrt(1 - flat * flat * 0.9), Math.sin(a) * flat);
    tip.copy(out).multiplyScalar(long);
    side.set(-Math.sin(a), r.range(-0.4, 0.4), Math.cos(a)).multiplyScalar(r.range(0.16, 0.3));
    const root = out.clone().multiplyScalar(0.25).setY(-0.05);
    const low = tip.clone().lerp(root, 0.45);
    position.push(...low.clone().add(side).toArray(), ...tip.toArray(), ...low.clone().sub(side).toArray());
    position.push(...low.clone().sub(side).toArray(), ...root.toArray(), ...low.clone().add(side).toArray());
    out.normalize();
    for (let corner = 0; corner < 6; corner++) normal.push(...out.toArray());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return geometry;
}

/** Saxaul and camel thorn in groups, thickest beside the stream beds. */
function stands(count) {
  const r = random(77),
    list = [];
  for (let tries = 0; list.length < count && tries < count * 40; tries++) {
    const x = r.range(-REACH, REACH),
      z = r.range(-170 - REACH, -170 + REACH);
    const group = fbm(x / 38, z / 38, 3, 82) + 0.35 * noise2(x / 9, z / 9, 83);
    if (r() > ease(0.02, 0.42, group) || toCamp(x, z) < 1 || outside(x, z, INN) < 5) continue;
    if (Math.abs(x) < 130 && besideRoad(x, z).distance < 8) continue;
    const { height, bed } = relief(x, z);
    if (bed < 0.1)
      list.push({ x, y: height, z, size: r.range(0.35, 0.95) * (1 + 0.5 * ease(0.3, 0.7, group)), turn: r() * 6.28, shade: r() });
  }
  return list;
}

/** Shrubs that can still be seen from high above, where the leaves themselves are no longer drawn. */
export function createScrub(detail) {
  const list = stands(COUNT[detail]),
    eye = uniform(new THREE.Vector3());
  const geometry = clump(),
    middle = new Float32Array(list.length * 3);
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 1, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(geometry, material, list.length),
    place = new THREE.Object3D(),
    colour = new THREE.Color();
  list.forEach(({ x, y, z, size, turn, shade }, i) => {
    place.position.set(x, y, z);
    place.rotation.y = turn;
    place.scale.set(size, size * (0.8 + 0.4 * shade), size);
    place.updateMatrix();
    mesh.setMatrixAt(i, place.matrix);
    mesh.setColorAt(i, colour.setHSL(0.15 + 0.05 * shade, 0.22, 0.12 + 0.08 * shade));
    middle.set([x, y, z], i * 3);
  });
  geometry.setAttribute('middle', new THREE.InstancedBufferAttribute(middle, 3));
  const foot = attribute('middle', 'vec3');
  material.positionNode = mix(foot, positionLocal, smoothstep(...LEAVES, eye.sub(foot).length()));
  Object.assign(mesh, { name: 'inn-scrub', castShadow: true, receiveShadow: true, frustumCulled: false });
  return { mesh, list, follow: (camera) => eye.value.copy(camera.position) };
}
