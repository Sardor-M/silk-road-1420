import * as THREE from 'three/webgpu';
import {
  cameraPosition,
  dot,
  float,
  fract,
  instancedBufferAttribute,
  max,
  positionWorld,
  pow,
  rotate,
  sin,
  smoothstep,
  texture,
  time,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import { random } from '../../../../world/landscape/noise.js';

/** So many puffs that each overlaps the next even just above the oven, where they climb fastest. */
const EACH = 44;

/** Thin blue smoke of the bread ovens: it climbs a little way in the cold air, then lies down and drifts off over the river. */
export function createSmoke(ctx, sources, ripples) {
  const n = sources.length * EACH,
    r = random(9),
    from = new Float32Array(n * 4),
    life = new Float32Array(n * 2),
    u = ctx.sky.uniforms;
  sources.forEach((p, i) => {
    for (let k = 0; k < EACH; k++) {
      from.set([p.x, p.y, p.z, p.size ?? 1], (i * EACH + k) * 4);
      life.set([(k + r() * 0.6) / EACH, r()], (i * EACH + k) * 2);
    }
  });
  const start = instancedBufferAttribute(new THREE.InstancedBufferAttribute(from, 4));
  const own = instancedBufferAttribute(new THREE.InstancedBufferAttribute(life, 2));
  const age = fract(own.x.add(time.mul(0.028))),
    young = age.oneMinus(),
    size = start.w;

  const material = new THREE.SpriteNodeMaterial({ name: 'oven smoke', transparent: true, depthWrite: false });
  const drift = pow(age, 1.6),
    sway = sin(time.mul(0.31).add(age.mul(6)).add(start.x)).mul(age);
  const way = vec3(drift.mul(-9).add(sway.mul(0.7)), young.pow(2.2).oneMinus().mul(5.2), drift.mul(-5).add(sway.mul(0.5)));
  material.positionNode = start.xyz.add(way.mul(size));
  material.scaleNode = vec2(age.mul(3).add(0.62)).mul(size);
  const middle = uv().sub(0.5),
    soft = smoothstep(0.5, 0.05, middle.length());
  const puff = texture(
    ripples,
    rotate(middle, own.y.mul(6.28).add(age.mul(1.5)))
      .mul(0.1)
      .add(own.y),
  ).b;
  const wisps = smoothstep(0.12, 0.52, puff.mul(0.6).add(soft.mul(0.3)));
  material.opacityNode = soft
    .mul(wisps)
    .mul(smoothstep(0, 0.1, age))
    .mul(pow(young, 1.3))
    .mul(0.42);
  // blue where it only scatters the sky, golden where the sun stands behind it
  const toSun = max(dot(positionWorld.sub(cameraPosition).normalize(), u.sunDir), 0);
  const gold = u.sunColor.mul(pow(toSun, 6).mul(0.55).add(0.06)).mul(float(1).sub(u.stars.min(1)));
  material.colorNode = u.zenith.mul(0.5).add(u.horizon.mul(0.95)).mul(u.skyIntensity).add(gold);

  const smoke = new THREE.Sprite(material);
  Object.assign(smoke, { name: 'oven smoke', count: n, frustumCulled: false, renderOrder: 6 });
  return smoke;
}
