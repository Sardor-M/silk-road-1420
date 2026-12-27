import * as THREE from 'three/webgpu';
import {
  Fn,
  attribute,
  cameraPosition,
  cameraProjectionMatrix,
  cameraWorldMatrix,
  dot,
  exp,
  float,
  max,
  positionGeometry,
  pow,
  smoothstep,
  texture,
  time,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { dice } from './tiling.js';

/**
 * Beams of sun in the morning dust. A few clear sheets stand before the eye, each further off than the last. Every dot
 * of a sheet looks at another depth in every frame and asks the map of shade whether the sun reaches it there.
 */
export function createBeams({ quality }, tex, light) {
  const COUNT = [3, 4, 5][quality.detail],
    NEAR = 2.2,
    FAR = 92;
  const g = new THREE.InstancedBufferGeometry(),
    plane = new THREE.PlaneGeometry(2, 2);
  g.setAttribute('position', plane.attributes.position);
  g.setIndex(plane.index);
  g.setAttribute(
    'sheet',
    new THREE.InstancedBufferAttribute(
      Float32Array.from({ length: COUNT }, (_, i) => COUNT - 1 - i),
      1,
    ),
  );
  g.instanceCount = COUNT;
  const m = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
  });
  const depthOf = (i) =>
      float(FAR / NEAR)
        .pow(i.div(COUNT - 1))
        .mul(NEAR),
    sheet = attribute('sheet', 'float');
  const { x: wide, y: high } = positionGeometry;
  const inView = vec3(wide.div(cameraProjectionMatrix.element(0).x), high.div(cameraProjectionMatrix.element(1).y), -1).mul(depthOf(sheet));
  const thick = varying(depthOf(sheet.add(0.5)).sub(depthOf(sheet.sub(0.5))));
  m.vertexNode = cameraProjectionMatrix.mul(vec4(inView, 1));
  const place = varying(cameraWorldMatrix.mul(vec4(inView, 1)).xyz);
  m.colorNode = Fn(() => {
    const ray = place.sub(cameraPosition),
      dir = ray.normalize();
    const p = place.add(dir.mul(dice(quality.temporal).sub(0.5).mul(thick))).toVar(),
      shade = light.shadeAt(p).toVar();
    const slow = texture(tex.blots, p.xz.div(29).add(vec2(p.y.div(23), time.mul(0.007)))).level(0).b;
    const dust = smoothstep(0.22, 0.85, slow).mul(1.5).add(0.25),
      low = exp(max(p.y.sub(shade.a), 0).mul(-0.04));
    const toSun = max(dot(dir, light.sunDir), 0),
      phase = pow(toSun, 6).mul(0.85).add(pow(toSun, 2).mul(0.16)).add(0.055);
    const strength = light.sunAt(p, shade).mul(phase).mul(dust).mul(low).mul(thick).mul(0.00105);
    return light.sunColor.mul(vec3(1, 0.84, 0.62)).mul(strength);
  })();
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'beams';
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return mesh;
}
