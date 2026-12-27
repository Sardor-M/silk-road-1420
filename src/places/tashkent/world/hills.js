import * as THREE from 'three/webgpu';
import { attribute, texture, uv, vec3, mix, smoothstep, positionWorld } from 'three/tsl';
import { fbm, noise2, smoothstep as ease, clamp01 } from '../../../world/landscape/noise.js';

const ridged = (x, z, seed) => {
  let sum = 0,
    amp = 0.55,
    carry = 1;
  for (let i = 0; i < 6; i++) {
    const n = (1 - Math.abs(noise2(x, z, seed + i * 13))) ** 2;
    sum += n * amp * carry;
    carry = clamp01(n * 1.5);
    amp *= 0.5;
    x = x * 2.1 + 5;
    z = z * 2.1 - 9;
  }
  return sum;
};
/** Bearing: 0 is north (+X), quarter turn is east (+Z). The Chatkal range stands from north-east to south-east of Tashkent. */
const snowy = (a, k) => {
  const x = Math.cos(a) * (9000 + 2600 * k),
    z = Math.sin(a) * (9000 + 2600 * k);
  return (
    Math.sin(clamp01(k * 1.25) * Math.PI) ** 0.8 *
      ease(-0.15, 0.6, a) *
      ease(2.75, 1.9, a) *
      (260 + 1150 * ridged(x / 2100 + 11, z / 2100, 5) * (0.75 + 0.35 * noise2(a * 3.4, 2, 9))) -
    20
  );
};
const low = (a, k) => {
  const x = Math.cos(a) * (4200 + 1800 * k),
    z = Math.sin(a) * (4200 + 1800 * k);
  return (
    Math.sin(clamp01(k * 1.15) * Math.PI) ** 0.9 *
      (18 + 95 * ease(-0.4, 0.6, a) * ease(3.0, 2.0, a)) *
      (0.7 + fbm(x / 1100, z / 1100, 5, 23)) -
    10
  );
};

/** Snow-tipped mountains to the east and a low rim all the way round. */
export function createHills(tex, haze) {
  const position = [],
    uvs = [],
    air = [],
    index = [];
  const sheet = (a0, a1, cols, rows, r0, r1, height, near, far, top, snow) => {
    const start = position.length / 3;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const a = a0 + ((a1 - a0) * i) / cols,
          k = j / rows,
          r = r0 + (r1 - r0) * k,
          y = height(a, k),
          t = clamp01(y / top);
        position.push(Math.cos(a) * r, y, Math.sin(a) * r);
        uvs.push((a * r0) / 1000, y / 1000 + k * 1.5);
        air.push(near + (far - near) * t, snow);
        if (i < cols && j < rows) {
          const q = start + j * (cols + 1) + i;
          index.push(q, q + 1, q + cols + 1, q + 1, q + cols + 2, q + cols + 1);
        }
      }
  };
  sheet(-0.2, 2.8, 300, 20, 9000, 11600, snowy, 0.93, 0.56, 1300, 1);
  sheet(-Math.PI, Math.PI, 260, 7, 4200, 6000, low, 0.95, 0.76, 120, 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('air', new THREE.Float32BufferAttribute(air, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  if (g.attributes.normal.getY(5) < 0) {
    index.reverse();
    g.setIndex(index);
    g.computeVertexNormals();
  }
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 1 }),
    info = attribute('air', 'vec2');
  const grain = texture(tex.earth, uv().mul(1.7))
    .b.sub(0.5)
    .add(texture(tex.earth, uv().mul(0.43)).b.sub(0.5));
  const snow = smoothstep(780, 940, positionWorld.y.add(grain.mul(560)));
  m.colorNode = mix(
    mix(vec3(0.36, 0.29, 0.18), vec3(0.25, 0.26, 0.14), smoothstep(-0.05, 0.2, grain)),
    mix(mix(vec3(0.2, 0.16, 0.13), vec3(0.33, 0.27, 0.21), smoothstep(-0.2, 0.25, grain)), vec3(0.86, 0.88, 0.93), snow),
    info.y,
  );
  haze.apply(m, { amount: info.x });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}
