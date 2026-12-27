import * as THREE from 'three/webgpu';
import {
  Fn,
  cameraPosition,
  cross,
  instancedBufferAttribute,
  positionGeometry,
  positionPrevious,
  smoothstep,
  texture,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import { WIND } from '../air.js';

const LIFE = 4.2;

/** The dust that a running herd kicks up: soft clouds that grow, rise and drift with the wind. */
export function createHoofDust(ctx, drift, air, count = 420) {
  const place = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage),
    born = new Float32Array(count).fill(-9),
    storm = new THREE.Color(),
    light = uniform(new THREE.Color());
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = count;
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }),
    at = instancedBufferAttribute(place),
    age = varying(at.w),
    seed = varying(at.x.add(at.z).mul(0.37).fract());
  m.positionNode = Fn((builder) => {
    const toward = cameraPosition.sub(at.xyz).toVar(),
      to = toward.normalize(),
      right = cross(vec3(0, 1, 0), to).normalize(),
      size = smoothstep(-0.25, 1, at.w)
        .mul(4.2)
        .add(0.4)
        .mul(smoothstep(30, 130, toward.length()).mul(0.9).add(1));
    const p = at.xyz
      .add(right.mul(positionGeometry.x.mul(size)))
      .add(cross(to, right).mul(positionGeometry.y.mul(size).mul(0.8)))
      .toVar();
    if (builder.needsPreviousData()) positionPrevious.assign(p);
    return p;
  })();
  const round = smoothstep(1, 0.1, uv().sub(0.5).length().mul(2)),
    curl = texture(
      drift,
      uv()
        .mul(0.16)
        .add(vec2(seed, seed.mul(3.7)))
        .add(age.mul(0.03)),
    ).g;
  m.colorNode = light.mul(air.sunlit().mul(0.6).add(0.4));
  m.opacityNode = round
    .mul(smoothstep(0.25, 0.7, curl.add(round.mul(0.22))))
    .mul(smoothstep(0, 0.06, age))
    .mul(age.oneMinus())
    .mul(0.55);
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  let next = 0,
    now = 0;
  return {
    mesh,
    puff(x, y, z) {
      place.setXYZW(next, x, y + 0.12, z, 0);
      born[next] = now;
      next = (next + 1) % count;
    },
    update(dt) {
      now += dt;
      const wind = 1.2 + 5 * ctx.sky.weather.wind,
        { sunColor, sunIntensity, skyIntensity, horizon } = ctx.sky.values;
      let alive = false;
      for (let i = 0; i < count; i++) {
        const age = Math.min(1, (now - born[i]) / LIFE);
        place.setXYZW(i, place.getX(i) + WIND.x * wind * dt, place.getY(i) + (1 - age) * 0.7 * dt, place.getZ(i) + WIND.y * wind * dt, age);
        alive ||= age < 1;
      }
      mesh.visible = alive;
      place.needsUpdate = alive;
      light.value.setRGB(...[1.0, 0.86, 0.66].map((c, k) => c * (sunColor[k] * sunIntensity * 0.13 + horizon[k] * skyIntensity * 0.3)));
      // under the storm everything takes the colour of its dust
      const { dust, color } = ctx.sky.weather;
      light.value.lerp(storm.setRGB(...color), 0.7 * Math.min(1, dust / 0.05));
    },
  };
}
