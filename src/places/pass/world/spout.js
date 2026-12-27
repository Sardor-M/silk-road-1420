import * as THREE from 'three/webgpu';
import { positionWorld, smoothstep, texture, time, uv, vec2, vec3 } from 'three/tsl';

const STEPS = 9;

/** The thin fall that feeds the pool of the spring. */
export function createSpout({ lip, level }, tex, light) {
  const position = [],
    at = [],
    index = [];
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS,
      out = lip.x - 0.12 - 0.36 * Math.sqrt(t),
      y = lip.y + 0.02 - (lip.y - level) * t * (0.25 + 0.75 * t);
    for (const s of [-1, 0, 1]) {
      position.push(out - (s ? 0 : 0.05), y, lip.z + s * (0.16 + 0.05 * t));
      at.push(s, t);
    }
    for (const k of i ? [0, 1] : []) {
      const q = (i - 1) * 3 + k;
      index.push(q, q + 3, q + 1, q + 1, q + 3, q + 4);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(at, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.2 }),
    { x, y } = uv();
  const threads = texture(tex.blots, vec2(x.mul(0.22), y.mul(0.35).sub(time.mul(0.9)))).g.add(y.mul(0.15));
  m.colorNode = vec3(0.7, 0.75, 0.78);
  m.opacityNode = smoothstep(0.35, 0.75, threads)
    .mul(smoothstep(1, 0.6, x.abs()))
    .mul(0.75)
    .add(0.06);
  m.emissiveNode = light.zenith
    .dot(vec3(0.33))
    .mul(vec3(0.94, 0.98, 1.06))
    .mul(light.skyAt(positionWorld))
    .mul(0.6);
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'spout';
  mesh.renderOrder = 3;
  return mesh;
}
