import * as THREE from 'three/webgpu';
import { fbm, noise2, smoothstep } from '../../../world/landscape/noise.js';

const AROUND = 540,
  ROWS = 16,
  NEAR = 1050,
  FAR = 3300,
  EYE = { x: 0, z: -170 };

const ridged = (x, z, seed) => {
  let sum = 0;
  for (let i = 0, amp = 0.6; i < 4; i++, amp *= 0.5) {
    sum += amp * (1 - Math.abs(noise2(x, z, seed + i))) ** 2;
    x = x * 2.1 + 5;
    z = z * 2.1 - 9;
  }
  return sum;
};

/** A low broken line in front and a higher range behind it. */
function height(x, z, k) {
  const front = smoothstep(0, 0.2, k) * smoothstep(0.5, 0.24, k) * (16 + 74 * Math.max(0, fbm(x / 700, z / 700, 3, 19) + 0.32)),
    range = smoothstep(0.42, 0.78, k) * smoothstep(1.06, 0.8, k) * (60 + 300 * ridged(x / 1500, z / 1500, 41));
  return front * (0.6 + 0.6 * ridged(x / 330, z / 330, 29)) + range - 6;
}

/** The hills on the skyline, all the way round. */
export function createHills() {
  const position = [],
    index = [];
  for (let j = 0; j <= ROWS; j++) {
    const k = j / ROWS,
      r = NEAR + (FAR - NEAR) * k;
    for (let i = 0; i <= AROUND; i++) {
      const a = (i / AROUND) * Math.PI * 2,
        x = EYE.x + Math.cos(a) * r,
        z = EYE.z + Math.sin(a) * r;
      position.push(x, height(x, z, k), z);
      if (i === AROUND || j === ROWS) continue;
      const q = j * (AROUND + 1) + i;
      index.push(q, q + 1, q + AROUND + 1, q + 1, q + AROUND + 2, q + AROUND + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardNodeMaterial({ color: 0x8a7a66, roughness: 1, side: THREE.DoubleSide }));
  mesh.name = 'inn-hills';
  mesh.frustumCulled = false;
  return mesh;
}
