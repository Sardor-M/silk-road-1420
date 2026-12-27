import * as THREE from 'three/webgpu';
import {
  cameraPosition,
  clamp,
  dot,
  exp,
  exp2,
  float,
  floor,
  Fn,
  fract,
  hash,
  length,
  Loop,
  max,
  mix,
  normalize,
  positionGeometry,
  pow,
  screenUV,
  smoothstep,
  sqrt,
  step,
  texture,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { RADIUS } from './earth.js';
import { toScreen } from './ground.js';

const wholeScreen = () => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  return geometry;
};
function screenMesh(material, depth, order) {
  material.vertexNode = vec4(positionGeometry.xy, depth, 1);
  const mesh = new THREE.Mesh(wholeScreen(), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  return mesh;
}

/**
 * Lets the place below show through the map, in soft patches like gaps between clouds. `shown` 1 is the whole map and 0 only
 * the place. It takes away what has been drawn before it; clouds and birds are drawn after it.
 */
export function createDissolve(noise) {
  const u = { shown: uniform(1), aspect: uniform(1.6), phase: uniform(0) };
  const material = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    fog: false,
    toneMapped: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.ZeroFactor,
    blendDst: THREE.SrcAlphaFactor,
  });
  const spot = screenUV.sub(0.5).mul(vec2(u.aspect, 1)),
    patch = texture(noise).sample(spot.mul(0.34).add(u.phase)).r;
  const last = smoothstep(0.28, 0.72, patch).mul(0.55);
  material.colorNode = vec3(0);
  material.opacityNode = smoothstep(last, last.add(0.45), u.shown);
  return { mesh: screenMesh(material, 0, 16), u };
}

/** Space above, the blue rim of the air, and the sky once the camera is inside it. */
export function createSky(light) {
  const l = light.u,
    corner = [0, 1, 2].map(() => uniform(new THREE.Vector3()));
  const material = new THREE.MeshBasicNodeMaterial({ depthWrite: false, depthTest: false, fog: false, toneMapped: false });
  const ray = varying(corner[0].add(corner[1].mul(positionGeometry.x)).add(corner[2].mul(positionGeometry.y)));
  material.colorNode = Fn(() => {
    const d = normalize(ray).toVar(),
      eye = cameraPosition.add(vec3(0, RADIUS, 0)),
      far = length(eye).toVar(),
      rise = dot(d, eye.div(far)).toVar();
    const high = far.sub(RADIUS),
      lowest = far.mul(sqrt(max(rise.mul(rise).oneMinus(), 0))).sub(RADIUS);
    // level with the eye a ray crosses half of the air that the whole ray holds, so both sides meet at the horizon
    const above = exp(max(high, 0).div(-9))
      .mul(0.1)
      .div(rise.abs().add(1 / 30));
    const through = exp(max(lowest, 0).div(-9)).mul(6).sub(above);
    const air = mix(through, above, step(0, rise)).toVar();
    const cell = d.mul(190),
      star = step(0.9965, hash(dot(floor(cell), vec3(1, 157, 113)))).mul(smoothstep(0.32, 0.05, length(fract(cell).sub(0.5))));
    const space = vec3(0.006, 0.012, 0.034).add(star.mul(0.55));
    const warm = pow(max(dot(d, l.sun), 0), 6).mul(0.5);
    const blue = mix(vec3(0.1, 0.26, 0.62).mul(l.haze.add(0.25)), l.haze.add(l.light.mul(warm)), smoothstep(0.35, 2.6, air));
    return toScreen(mix(space, blue.mul(l.power), exp(air.mul(-1.25)).oneMinus()));
  })();
  const mesh = screenMesh(material, 0.9999, -10),
    direction = new THREE.Vector3();
  function update(camera) {
    const high = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)),
      wide = high * camera.aspect;
    camera.getWorldDirection(corner[0].value);
    corner[1].value.copy(direction.setFromMatrixColumn(camera.matrixWorld, 0)).multiplyScalar(wide);
    corner[2].value.copy(direction.setFromMatrixColumn(camera.matrixWorld, 1)).multiplyScalar(high);
  }
  return { mesh, update };
}

const LAYERS = 6;
/**
 * Clouds rushing past the eye. `amount` 0 is open air and 1 closes the view; layers grow toward the viewer without end, so
 * the flight never stands still, however long it lasts. What is left open is transparent.
 */
export function createVeil(noise, light) {
  const l = light.u,
    u = { amount: uniform(0), phase: uniform(0), aspect: uniform(1.6), aim: uniform(new THREE.Vector2(0.5, 0.5)) },
    map = texture(noise);
  const material = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    fog: false,
    toneMapped: false,
  });
  const picture = Fn(() => {
    const spot = screenUV.sub(u.aim).mul(vec2(u.aspect, 1)).toVar(),
      seen = float(1).toVar(),
      glow = float(0).toVar();
    const need = mix(0.95, 0.12, pow(u.amount, 0.7));
    Loop(LAYERS, ({ i }) => {
      const age = fract(u.phase.add(float(i).div(LAYERS))).toVar(),
        turn = floor(u.phase.add(float(i).div(LAYERS))).add(float(i).mul(7));
      const p = spot
        .mul(exp2(age.mul(-3.1)).mul(0.5))
        .add(vec2(hash(turn), hash(turn.add(19))).mul(9))
        .toVar();
      const puff = (at) =>
        map
          .sample(at)
          .r.mul(0.8)
          .add(map.sample(at.mul(2.7)).g.mul(0.2));
      const thick = puff(p).toVar(),
        toward = puff(p.add(vec2(0.02, -0.05)));
      const fade = smoothstep(0, 0.4, age).mul(smoothstep(1, 0.6, age));
      const dense = smoothstep(need, need.add(0.5), thick).mul(fade).mul(0.8).toVar();
      const lit = clamp(thick.sub(toward).mul(1.5).add(thick.sub(0.5).mul(0.5)).add(0.5), 0, 1);
      glow.addAssign(seen.mul(dense).mul(lit));
      seen.mulAssign(dense.oneMinus());
    });
    const deep = smoothstep(0.5, 1, u.amount),
      base = map.sample(spot.mul(0.13).add(u.phase.mul(0.02))).b;
    glow.addAssign(seen.mul(deep).mul(base.mul(0.5).add(0.25)));
    seen.mulAssign(deep.oneMinus());
    const alpha = seen.oneMinus().toVar(),
      bright = glow.div(max(alpha, 0.001)).add(screenUV.y.oneMinus().sub(0.5).mul(0.34));
    return vec4(mix(l.veilShade, l.veilLit, smoothstep(0.12, 0.92, bright)), alpha);
  })();
  material.colorNode = picture.rgb;
  material.opacityNode = picture.a;
  return { mesh: screenMesh(material, 0, 20), u };
}
