import * as THREE from 'three/webgpu';
import { attribute, float, mix, sin, smoothstep, uniform, vec3 } from 'three/tsl';

const COUNT = 96;

/** Drops thrown up by feet in the brook. */
export function createSplashes(light) {
  const from = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4).fill(-99), 4);
  const push = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 3), 3),
    now = uniform(0);
  for (const a of [from, push]) a.setUsage(THREE.DynamicDrawUsage);
  const g = new THREE.InstancedBufferGeometry(),
    ball = new THREE.IcosahedronGeometry(0.022, 0);
  for (const name of ['position', 'normal']) g.setAttribute(name, ball.attributes[name]);
  g.setAttribute('origin', from);
  g.setAttribute('push', push);
  g.instanceCount = COUNT;
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.15 }),
    a = attribute('origin', 'vec4'),
    b = attribute('push', 'vec3');
  const age = now.sub(a.w),
    alive = smoothstep(0.75, 0.55, age);
  const fallen = b.mul(age).add(vec3(0, -4.9, 0).mul(age.mul(age)));
  m.positionNode = attribute('position', 'vec3')
    .mul(alive)
    .mul(vec3(1, 1.7, 1))
    .add(a.xyz)
    .add(fallen);
  m.colorNode = vec3(0.5, 0.56, 0.6);
  m.emissiveNode = light.zenith.mul(mix(float(0.5), 0.8, sin(a.x.mul(90)).mul(0.5).add(0.5)));
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'splashes';
  mesh.frustumCulled = false;
  let next = 0,
    clock = 0;
  return {
    object: mesh,
    kick(x, y, z, speed) {
      const n = Math.round(5 + Math.min(12, speed * 2.4));
      for (let i = 0; i < n; i++) {
        const k = next++ % COUNT,
          t = Math.random() * 6.283,
          out = (0.4 + 0.35 * speed) * Math.random();
        from.setXYZW(k, x + Math.cos(t) * 0.14, y, z + Math.sin(t) * 0.14, clock);
        push.setXYZ(k, Math.cos(t) * out, 1.1 + (0.8 + 0.22 * speed) * Math.random(), Math.sin(t) * out);
      }
      from.needsUpdate = push.needsUpdate = true;
    },
    update(t) {
      clock = now.value = t;
    },
  };
}
