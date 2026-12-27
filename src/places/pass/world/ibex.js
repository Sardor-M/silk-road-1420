import * as THREE from 'three/webgpu';
import { loadPack } from './unpack.js';
import { random, smoothstep } from '../../../world/landscape/noise.js';

const SEEN = 130,
  SHADOWS = 55,
  UP = new THREE.Vector3(0, 1, 0);

/** The ibex on their ledges, all in one mesh. */
export async function createIbex(material, list) {
  const { info, raw } = await loadPack('models/pass-life.bin'),
    r = random(3);
  const position = [],
    normal = [],
    color = [],
    nod = [],
    neck = [],
    index = [],
    q = new THREE.Quaternion(),
    v = new THREE.Vector3();
  const read = (name, Type) => {
    const b = raw(name);
    return new Type(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  };
  for (const { kind, x, y, z, heading, scale = 1 } of list) {
    const P = read(`${kind}-position`, Int16Array),
      N = read(`${kind}-normal`, Int8Array),
      C = read(`${kind}-color`, Uint8Array);
    const size = (info.sizes[kind] / 32767) * scale,
      first = position.length / 3,
      phase = r() * 6.3;
    q.setFromAxisAngle(UP, heading);
    const pivot = new THREE.Vector3(0, 0.88, 0.36).multiplyScalar(scale).applyQuaternion(q);
    for (let i = 0; i < P.length; i += 3) {
      v.set(P[i], P[i + 1], P[i + 2]).multiplyScalar(size);
      nod.push(Math.max(0, v.z - 0.34) * 2.6, phase);
      // horns, head and the upper neck turn together
      const head = Math.max(smoothstep(0.84, 1.02, v.y / scale), smoothstep(0.46, 0.54, v.z / scale));
      neck.push(pivot.x + x, pivot.y + y, pivot.z + z, head);
      v.applyQuaternion(q);
      position.push(v.x + x, v.y + y, v.z + z);
      v.set(N[i], N[i + 1], N[i + 2])
        .applyQuaternion(q)
        .normalize();
      normal.push(v.x, v.y, v.z);
      for (let k = 0; k < 3; k++) color.push((C[i + k] / 255) ** 2.2);
    }
    for (const k of read(`${kind}-index`, Uint16Array)) index.push(first + k);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, data, n] of [
    ['position', position, 3],
    ['normal', normal, 3],
    ['color', color, 3],
    ['nod', nod, 2],
    ['neck', neck, 4],
  ]) {
    g.setAttribute(name, new THREE.Float32BufferAttribute(data, n));
  }
  g.setIndex(index);
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, material);
  mesh.name = 'ibex';
  mesh.receiveShadow = true;
  return {
    object: mesh,
    /** From far off they are specks. */
    update(camera) {
      const d = camera.position.distanceTo(g.boundingSphere.center);
      mesh.visible = d < SEEN;
      mesh.castShadow = d < SHADOWS;
    },
  };
}
