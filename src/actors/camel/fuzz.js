import * as THREE from 'three/webgpu';

/** Turns one patch of skin into a stack of shells, each a little further out along the lie of the hair. */
export function buildShells(base, layers) {
  const pos = base.attributes.position,
    nor = base.attributes.normal,
    comb = base.attributes._comb,
    color = base.attributes.color;
  const n = pos.count,
    index = base.index;
  const out = new THREE.BufferGeometry();
  const P = new Float32Array(n * layers * 3),
    level = new Float32Array(n * layers);
  const copy = (a) => {
    const w = a.itemSize,
      src = a.isInterleavedBufferAttribute ? null : a.array,
      T = (src || a.data.array).constructor,
      arr = new T(n * layers * w);
    for (let i = 0; i < n; i++)
      for (let k = 0; k < w; k++) {
        const v = src ? src[i * w + k] : a.data.array[i * a.data.stride + a.offset + k];
        for (let l = 0; l < layers; l++) arr[(l * n + i) * w + k] = v;
      }
    return new THREE.BufferAttribute(arr, w, a.normalized);
  };
  const p = new THREE.Vector3(),
    m = new THREE.Vector3(),
    c = new THREE.Vector3(),
    q = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(pos, i);
    m.fromBufferAttribute(nor, i);
    c.fromBufferAttribute(comb, i);
    const length = color.getW(i) * 0.06;
    for (let l = 0; l < layers; l++) {
      const h = (l + 1) / layers;
      q.copy(p)
        .addScaledVector(m, length * h * (1 - 0.25 * h))
        .addScaledVector(c, length * h * h * 0.8);
      q.y -= length * h * h * 0.25;
      q.toArray(P, (l * n + i) * 3);
      level[l * n + i] = l / layers;
    }
  }
  const I = new Uint32Array(index.count * layers);
  for (let l = 0; l < layers; l++) for (let i = 0; i < index.count; i++) I[l * index.count + i] = index.getX(i) + l * n;
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('level', new THREE.BufferAttribute(level, 1));
  for (const name of ['normal', 'uv', 'color', 'skinIndex', 'skinWeight']) out.setAttribute(name, copy(base.attributes[name]));
  out.setIndex(new THREE.BufferAttribute(I, 1));
  return out;
}
