import * as THREE from 'three/webgpu';
import {
  attribute,
  cameraPosition,
  cameraProjectionMatrix,
  dot,
  float,
  fract,
  hash,
  max,
  modelViewMatrix,
  positionGeometry,
  pow,
  smoothstep,
  time,
  uv,
  varying,
  vec3,
  vec4,
} from 'three/tsl';

const PUFFS = 14,
  LIFE = 2.6;

/** Fine drops that hang over the falls and light up against the sun. falls: x, y, z and strength. */
export function createSpray(falls, light, { zenith }) {
  const g = new THREE.InstancedBufferGeometry(),
    plane = new THREE.PlaneGeometry(1, 1),
    from = [];
  falls.forEach(({ x, y, z, strength }) => {
    for (let i = 0; i < PUFFS; i++) from.push(x, y, z, strength);
  });
  for (const name of ['position', 'uv']) g.setAttribute(name, plane.attributes[name]);
  g.setIndex(plane.index);
  g.setAttribute('fall', new THREE.InstancedBufferAttribute(new Float32Array(from), 4));
  g.setAttribute(
    'seed',
    new THREE.InstancedBufferAttribute(
      Float32Array.from({ length: from.length / 4 }, (_, i) => i),
      1,
    ),
  );
  g.instanceCount = from.length / 4;

  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  const fall = attribute('fall', 'vec4'),
    seed = attribute('seed', 'float'),
    age = fract(time.div(LIFE).add(hash(seed)));
  const drift = vec3(hash(seed.add(11)).sub(0.5), float(0.35).add(hash(seed.add(23)).mul(0.5)), hash(seed.add(37)).sub(0.5));
  const middle = fall.xyz.add(
      drift
        .mul(vec3(1.5, 0.75, 1.5))
        .mul(age.mul(0.8).add(0.2))
        .mul(fall.w),
    ),
    size = age.mul(0.9).add(0.35).mul(fall.w);
  const seen = modelViewMatrix.mul(vec4(middle, 1));
  m.vertexNode = cameraProjectionMatrix.mul(vec4(seen.xy.add(positionGeometry.xy.mul(size)), seen.z, 1));
  const at = varying(middle),
    distance = varying(seen.z.negate()),
    fade = varying(smoothstep(0, 0.15, age).mul(smoothstep(1, 0.4, age)));
  const toSun = max(dot(at.sub(cameraPosition).normalize(), light.sunDir), 0),
    glow = pow(toSun, 8).mul(1.6).add(0.12);
  m.colorNode = light.sunColor
    .mul(light.sunAt(at))
    .mul(glow)
    .mul(0.3)
    .add(zenith.dot(vec3(0.33)).mul(light.skyAt(at)).mul(0.5));
  const round = smoothstep(0.5, 0.05, uv().sub(0.5).length());
  m.opacityNode = round
    .mul(round)
    .mul(fade)
    .mul(0.16)
    .mul(smoothstep(0.4, 1.6, distance))
    .mul(smoothstep(60, 35, distance));
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'spray';
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}
