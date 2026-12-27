import * as THREE from 'three/webgpu';
import { downloadZipped } from '../../core/download.js';

/** Longest hair in the file, in metres, as in tools/nature/animals.py. */
const HAIR = 0.06;
const PARENTS = {
  body: null,
  neck: 'body',
  head: 'neck',
  tail: 'body',
  legL: 'body',
  footL: 'legL',
  legR: 'body',
  footR: 'legR',
  wingL: 'body',
  handL: 'wingL',
  wingR: 'body',
  handR: 'wingR',
  foldL: 'body',
  foldR: 'body',
  hips: null,
  chest: 'hips',
  earL: 'head',
  earR: 'head',
  brush: 'tail',
  armL: 'chest',
  shinL: 'armL',
  hoofL: 'shinL',
  armR: 'chest',
  shinR: 'armR',
  hoofR: 'shinR',
  thighL: 'hips',
  shankL: 'thighL',
  heelL: 'shankL',
  thighR: 'hips',
  shankR: 'thighR',
  heelR: 'shankR',
};

function skeletonOf({ bones, pivots }) {
  const index = Object.fromEntries(bones.map((name, i) => [name, i]));
  const beast = bones[0] === 'hips';
  const parents = bones.map((name) => {
    if (name === 'neck' && beast) return index.chest;
    if (name === 'tail' && beast) return index.hips;
    return PARENTS[name] === null ? -1 : index[PARENTS[name]];
  });
  return { index, parents, pivots, count: bones.length, beast };
}

function geometryOf(level, data) {
  const { count: n, reach } = level,
    g = new THREE.BufferGeometry();
  const view = (Type, at, length) => new Type(data, at, length);
  const position = Float32Array.from(view(Int16Array, level.position, n * 3), (v) => (v / 32767) * reach);
  const normal = Float32Array.from(view(Int8Array, level.normal, n * 3), (v) => v / 127);
  const color = view(Uint8Array, level.color, n * 4),
    tint = new Float32Array(n * 4),
    skin = new Float32Array(n * 4);
  const bone = view(Uint8Array, level.bone, n * 2),
    weight = view(Uint8Array, level.weight, n),
    hair = view(Uint8Array, level.hair, n);
  for (let i = 0; i < n; i++) {
    // colours are kept in sRGB so that eight bits are enough in the dark
    for (let k = 0; k < 3; k++) tint[i * 4 + k] = (color[i * 4 + k] / 255) ** 2.2;
    tint[i * 4 + 3] = color[i * 4 + 3] / 255;
    skin.set([bone[i * 2], bone[i * 2 + 1], weight[i] / 255, (hair[i] / 255) * HAIR], i * 4);
  }
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('tint', new THREE.BufferAttribute(tint, 4));
  g.setAttribute('skin', new THREE.BufferAttribute(skin, 4));
  g.setAttribute(
    'uv',
    new THREE.BufferAttribute(
      Float32Array.from(view(Int16Array, level.uv, n * 2), (v) => v / 16383),
      2,
    ),
  );
  g.setIndex(new THREE.BufferAttribute(view(Uint16Array, level.index, level.corners).slice(), 1));
  return g;
}

/** The part of a model that has hair, for the layers of fur. */
export function hairyPart(geometry) {
  const hairy = new THREE.BufferGeometry(),
    { array: corners } = geometry.index,
    { array: skin } = geometry.attributes.skin;
  for (const [name, a] of Object.entries(geometry.attributes)) hairy.setAttribute(name, a);
  const hasHair = (corner) => skin[corner * 4 + 3] > 0.0005,
    kept = [];
  for (let i = 0; i < corners.length; i += 3) {
    const triangle = corners.subarray(i, i + 3);
    if (triangle.some(hasHair)) kept.push(...triangle);
  }
  hairy.setIndex(new THREE.BufferAttribute(new Uint16Array(kept), 1));
  return hairy;
}

let file;
/** Reads the models once. Returns (name) => { skeleton, near, far }. */
export function loadAnimals() {
  file ??= (async () => {
    const data = await downloadZipped('models/nature-animals.bin');
    const size = new DataView(data).getUint32(0, true),
      header = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size)));
    const arrays = data.slice(4 + size),
      ready = new Map();
    return (name) => {
      if (!ready.has(name)) {
        const {
          levels: [near, far],
          ...bones
        } = header[name];
        ready.set(name, { skeleton: skeletonOf(bones), near: geometryOf(near, arrays), far: geometryOf(far, arrays) });
      }
      return ready.get(name);
    };
  })();
  return file;
}
