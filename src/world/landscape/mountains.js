import * as THREE from 'three/webgpu';
import { attribute, texture, uv, vec3, mix, smoothstep, normalWorld, positionWorld } from 'three/tsl';
import { fbm, noise2, smoothstep as ease, clamp01 } from './noise.js';

/** Angle round the scene: 0 is south (-X), positive toward the west (-Z). In radians. */
const place = (a, r) => [-Math.cos(a) * r, -Math.sin(a) * r];

function ridged(x, z, octaves, seed) {
  let sum = 0,
    amp = 0.55,
    carry = 1;
  for (let i = 0; i < octaves; i++) {
    const n = (1 - Math.abs(noise2(x, z, seed + i * 13))) ** 2;
    sum += n * amp * carry;
    carry = clamp01(n * 1.5);
    amp *= 0.5;
    x = x * 2.1 + 5;
    z = z * 2.1 - 9;
  }
  return sum;
}

/** The snow-tipped Zeravshan range to the south, sinking westward so that it leaves the sunset free. */
function range(a, k) {
  const [x, z] = place(a, 6500 + 1500 * k),
    side = ease(-1.75, -0.75, a) * ease(1.22, 0.55, a);
  const body = Math.sin(clamp01(k * 1.25) * Math.PI) ** 0.8;
  return body * side * (330 + 860 * ridged(x / 1500 + 40, z / 1500, 6, 7) * (0.72 + 0.4 * noise2(a * 3.1, 1, 3))) - 20;
}

/** Low dry hills all the way round, nearer and softer. */
function hills(a, k) {
  const [x, z] = place(a, 3000 + 1500 * k),
    sunset = 1 - 0.55 * ease(0.5, 0.2, Math.abs(a - 1.33));
  return (
    Math.sin(clamp01(k * 1.15) * Math.PI) ** 0.9 *
      (52 + 105 * (0.5 + fbm(x / 900, z / 900, 5, 19)) + 34 * ridged(x / 420, z / 420, 4, 29)) *
      sunset -
    10
  );
}

export function createMountains(tex, haze) {
  const position = [],
    uvs = [],
    air = [],
    index = [];
  function sheet(a0, a1, cols, rows, r0, r1, height, airLow, airHigh, top) {
    const start = position.length / 3;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const a = a0 + ((a1 - a0) * i) / cols,
          k = j / rows,
          [x, z] = place(a, r0 + (r1 - r0) * k),
          y = height(a, k);
        position.push(x, y, z);
        uvs.push((a * r0) / 1000, y / 1000 + k * 1.5);
        const t = clamp01(y / top);
        air.push(airLow + (airHigh - airLow) * t, height === range ? 1 : 0);
        if (i < cols && j < rows) {
          const q = start + j * (cols + 1) + i;
          index.push(q, q + cols + 1, q + 1, q + 1, q + cols + 1, q + cols + 2);
        }
      }
  }
  sheet(-1.8, 1.3, 330, 22, 6500, 8000, range, 0.9, 0.4, 1000);
  sheet(-Math.PI, Math.PI, 330, 8, 3000, 4500, hills, 0.93, 0.62, 160);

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

  const material = new THREE.MeshStandardNodeMaterial({ roughness: 1 });
  const info = attribute('air', 'vec2'),
    high = positionWorld.y;
  const grain = texture(tex.earth, uv().mul(1.7))
    .b.sub(0.5)
    .add(texture(tex.earth, uv().mul(0.43)).b.sub(0.5));
  const rock = mix(vec3(0.2, 0.155, 0.125), vec3(0.34, 0.27, 0.21), smoothstep(-0.2, 0.25, grain));
  const line = high.add(grain.mul(520)).add(normalWorld.y.sub(0.8).mul(500)).add(normalWorld.x.mul(-60));
  const snow = smoothstep(560, 700, line);
  const dry = mix(vec3(0.36, 0.28, 0.17), vec3(0.24, 0.24, 0.13), smoothstep(-0.05, 0.2, grain));
  material.colorNode = mix(dry, mix(rock, vec3(0.86, 0.88, 0.93), snow), info.y);
  haze.apply(material, { amount: info.x });
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  return mesh;
}
