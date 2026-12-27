import * as THREE from 'three/webgpu';

const WIDEST = 0.045,
  POINTS = 4,
  COLUMNS = 8; // must match tools/camel/wool.py

/** Widens the stored centre lines of the wool, four points each, into ribbons. */
export function buildStrips(base) {
  const { position, normal, color, skinIndex, skinWeight, _across, _lock } = base.attributes;
  const n = position.count,
    P = new Float32Array(n * 6),
    N = new Int8Array(n * 8),
    uv = new Uint16Array(n * 4),
    C = new Uint8Array(n * 8);
  const joints = new skinIndex.array.constructor(n * 8),
    weights = new Uint8Array(n * 8),
    index = new Uint32Array((n / POINTS) * (POINTS - 1) * 6);
  const p = new THREE.Vector3(),
    m = new THREE.Vector3(),
    a = new THREE.Vector3(),
    q = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(position, i);
    m.fromBufferAttribute(normal, i);
    a.fromBufferAttribute(_across, i);
    const half = _lock.getX(i) * WIDEST,
      code = _lock.getY(i),
      column = Math.floor(Math.abs(code) * COLUMNS),
      s = (i % POINTS) / (POINTS - 1);
    for (const [k, e] of [
      [0, -1],
      [1, 1],
    ]) {
      const v = i * 2 + k;
      q.copy(p)
        .addScaledVector(a, e * half)
        .toArray(P, v * 3);
      q.copy(m)
        .addScaledVector(a, e * 0.35)
        .normalize(); // round the ribbon, so it catches light like a tuft
      N[v * 4] = q.x * 127;
      N[v * 4 + 1] = q.y * 127;
      N[v * 4 + 2] = q.z * 127;
      uv[v * 2] = ((column + (e * code > 0 ? 0.97 : 0.03)) / COLUMNS) * 65535;
      uv[v * 2 + 1] = (1 - s) * 65535;
      C[v * 4] = color.getX(i) * 255;
      C[v * 4 + 1] = color.getY(i) * 255;
      C[v * 4 + 2] = color.getZ(i) * 255;
      C[v * 4 + 3] = s * 255;
      for (let j = 0; j < 4; j++) {
        joints[v * 4 + j] = skinIndex.getComponent(i, j);
        weights[v * 4 + j] = skinWeight.getComponent(i, j) * 255 + 0.5;
      }
    }
  }
  let o = 0;
  for (let i = 0; i < n; i++)
    if (i % POINTS < POINTS - 1) {
      const v = i * 2;
      for (const k of [0, 1, 3, 0, 3, 2]) index[o++] = v + k;
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(N, 4), 3, 0, true));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
  g.setAttribute('color', new THREE.BufferAttribute(C, 4, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(joints, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4, true));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}
