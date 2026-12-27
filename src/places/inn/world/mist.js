import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, positionGeometry, positionWorld, sin, smoothstep, time, uniform, uv, vec3 } from 'three/tsl';
import { random } from '../../../world/landscape/noise.js';
import { STREAMS, relief } from './relief.js';

const COUNT = 90,
  COLOUR = [0.034, 0.046, 0.066];

/** Where the land lies low beside the stream beds, on the stretch that can be seen from the road. */
function hollows() {
  const r = random(1407),
    spots = [];
  for (let tries = 0; spots.length < COUNT && tries < 4000; tries++) {
    const line = r.pick(STREAMS),
      i = 1 + Math.floor(r() * (line.length - 3)),
      t = r(),
      x = line[i][0] + (line[i + 1][0] - line[i][0]) * t + r.range(-14, 14),
      z = line[i][1] + (line[i + 1][1] - line[i][1]) * t + r.range(-14, 14),
      { height, hollow } = relief(x, z);
    if (hollow > 0.3) spots.push({ x, y: height, z, wide: r.range(16, 38), high: r.range(1.4, 3), phase: r() * 6.28, thick: hollow });
  }
  return spots;
}

/** Thin ground mist: long soft veils that turn toward the eye and drift slowly. */
export function createMist() {
  const level = uniform(0),
    spots = hollows();
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1));
  const put = (name, size, of) =>
    geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap(of)), size));
  put('spot', 3, ({ x, y, z }) => [x, y, z]);
  put('veil', 4, ({ wide, high, phase, thick }) => [wide, high, phase, thick]);
  geometry.instanceCount = spots.length;

  const spot = attribute('spot', 'vec3'),
    veil = attribute('veil', 'vec4'),
    drift = sin(time.mul(0.05).add(veil.z)).mul(4);
  const toEye = cameraPosition.xz.sub(spot.xz).normalize(),
    across = vec3(toEye.y, 0, toEye.x.negate());
  const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  material.positionNode = spot
    .add(across.mul(positionGeometry.x.mul(veil.x).add(drift)))
    .add(vec3(0, positionGeometry.y.add(0.42).mul(veil.y), 0));
  const p = uv(),
    ends = smoothstep(0, 0.4, p.x).mul(smoothstep(1, 0.6, p.x)),
    body = smoothstep(0, 0.35, p.y).mul(smoothstep(1, 0.35, p.y)),
    wisps = sin(p.x.mul(9).add(veil.z).add(time.mul(0.07)))
      .mul(sin(p.x.mul(23).add(p.y.mul(5)).sub(time.mul(0.05))))
      .mul(0.3)
      .add(0.7);
  const look = cameraPosition.sub(positionWorld),
    away = look.length();
  // from above the veils would be seen edge on, as thin lines
  const low = smoothstep(0.32, 0.1, look.y.div(away));
  material.colorNode = vec3(...COLOUR);
  material.opacityNode = ends
    .mul(body)
    .mul(wisps)
    .mul(veil.w)
    .mul(smoothstep(8, 34, away))
    .mul(low)
    .mul(level)
    .mul(0.42);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'inn-mist';
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return { mesh, level };
}
