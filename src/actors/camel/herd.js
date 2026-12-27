import * as THREE from 'three/webgpu';
import { BRIGHTEST } from './materials.js';

/** Several camels as a few skinned meshes, one per material, each camel with bones of its own. */
export function mergeHerd(source, members, materials) {
  const part = (name) => source.getObjectByName(name),
    { bones, boneInverses } = part('body').skeleton;
  const object = new THREE.Group(),
    all = [],
    inverses = [];
  const roots = members.map(() => {
    const root = new THREE.Group(),
      copy = bones[0].clone(true),
      named = {};
    copy.traverse((o) => {
      named[o.name] = o;
    });
    for (const b of bones) all.push(named[b.name]);
    inverses.push(...boneInverses.map((m) => m.clone()));
    root.add(copy);
    object.add(root);
    return root;
  });
  const skeleton = new THREE.Skeleton(all, inverses);
  const pick = {
    body: (m) => [[part('body').geometry, m.coat]],
    locks: (m) => [[part('locks').geometry, m.coat]],
    gear: (m) => m.gear.map((n) => [part(n).geometry, [1, 1, 1]]),
    people: (m) => (m.rider ? ['figure', 'hands'].map((n) => [part(n).geometry, [1, 1, 1]]) : []),
  };
  const sphere = new THREE.Sphere();
  for (const [name, material] of Object.entries(materials)) {
    const pieces = members.flatMap((m, i) => pick[name](m).map(([geometry, tint]) => ({ geometry, tint, first: i * bones.length })));
    if (!pieces.length) continue;
    const mesh = new THREE.SkinnedMesh(join(pieces), material);
    mesh.name = name;
    mesh.castShadow = name !== 'locks';
    mesh.receiveShadow = true;
    mesh.boundingSphere = sphere;
    mesh.bind(skeleton, new THREE.Matrix4());
    object.add(mesh);
  }
  return { object, roots, sphere, surround: (centre, radius) => sphere.set(centre, radius) };
}

/** pieces: { geometry, tint, first: number of the first bone } */
function join(pieces) {
  const count = pieces.reduce((n, { geometry }) => n + geometry.attributes.position.count, 0),
    corners = pieces.reduce((n, { geometry }) => n + geometry.index.count, 0);
  const P = new Float32Array(count * 3),
    N = new Int8Array(count * 4),
    T = new Uint16Array(count * 2),
    C = new Uint8Array(count * 4);
  const J = new Uint16Array(count * 4),
    W = new Uint8Array(count * 4),
    I = new Uint32Array(corners);
  let at = 0,
    o = 0;
  for (const { geometry, tint, first } of pieces) {
    const { position, normal, uv, color, skinIndex, skinWeight } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const v = at + i;
      for (let k = 0; k < 3; k++) {
        P[v * 3 + k] = position.getComponent(i, k);
        N[v * 4 + k] = normal.getComponent(i, k) * 127;
        // locks bring a colour of their own; everything else has it in a picture and keeps only the factor
        C[v * 4 + k] = Math.min(255, (color ? color.getComponent(i, k) * tint[k] ** (1 / 2.2) : tint[k] / BRIGHTEST) * 255);
      }
      C[v * 4 + 3] = color ? color.getW(i) * 255 : 255;
      T[v * 2] = uv.getX(i) * 65535;
      T[v * 2 + 1] = uv.getY(i) * 65535;
      for (let k = 0; k < 4; k++) {
        J[v * 4 + k] = skinIndex.getComponent(i, k) + first;
        W[v * 4 + k] = Math.round(skinWeight.getComponent(i, k) * 255);
      }
    }
    for (let i = 0; i < geometry.index.count; i++) I[o++] = geometry.index.getX(i) + at;
    at += position.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(N, 4), 3, 0, true));
  g.setAttribute('uv', new THREE.BufferAttribute(T, 2, true));
  g.setAttribute('color', new THREE.BufferAttribute(C, 4, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}
