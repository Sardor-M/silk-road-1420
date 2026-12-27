import * as THREE from 'three/webgpu';
import {
  Fn,
  cameraPosition,
  dot,
  float,
  max,
  mix,
  positionWorld,
  pow,
  reflect,
  sin,
  smoothstep,
  sqrt,
  time,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import { C, R } from './plan.js';

/** Dark still water. It mirrors the round wall, the sunspot that falls through the crown, and the crown itself. */
export function waterMesh(ctx) {
  const m = new THREE.MeshBasicNodeMaterial(),
    u = ctx.sky.uniforms,
    power = uniform(1),
    centre = vec3(C.x, C.water, C.z);
  m.colorNode = Fn(() => {
    const p = positionWorld,
      q = p.xz.sub(centre.xz),
      view = p.sub(cameraPosition).normalize();
    const ring = (cx, cz, speed, k) => sin(q.sub(vec2(cx, cz)).length().mul(k).sub(time.mul(speed)));
    const wave = vec2(ring(1.2, -2, 1.7, 5.1).add(ring(-3, 1, 1.3, 7.7)), ring(2.6, 2.2, 1.5, 6.3).add(ring(-1, -3.3, 1.1, 8.9))).mul(0.01);
    const r = reflect(view, vec3(wave.x, 1, wave.y).normalize()).toVar(),
      inward = dot(q, r.xz),
      flat = dot(r.xz, r.xz).max(1e-4);
    const run = inward
        .negate()
        .add(sqrt(max(inward.mul(inward).sub(flat.mul(dot(q, q).sub(R * R))), 0)))
        .div(flat),
      hit = p.add(r.mul(run));
    // the sunbeam enters at the crown and falls on the wall away from the sun
    const crown = vec3(C.x, 7.4, C.z),
      sun = max(u.sunDir.y, 0.05),
      beam = crown.sub(u.sunDir.mul(float(R).div(max(u.sunDir.xz.length(), 0.3))));
    const spot = smoothstep(1.5, 0.35, hit.sub(beam).length())
      .mul(power)
      .mul(u.sunColor)
      .mul(vec3(0.62, 0.42, 0.24));
    const lift = r.y.max(0.02),
      top = p.xz
        .add(r.xz.mul(float(7.4 - C.water).div(lift)))
        .sub(centre.xz)
        .length(),
      sky = u.zenith
        .add(u.horizon)
        .mul(u.skyIntensity)
        .mul(smoothstep(1.1, 0.5, top));
    const wall = mix(vec3(0.008, 0.008, 0.007), vec3(0.2, 0.145, 0.085), smoothstep(-3.2, 5, hit.y))
      .mul(power.mul(0.25).add(0.1))
      .mul(sin(hit.y.mul(34)).mul(0.1).add(1));
    const fresnel = pow(float(1).sub(dot(view, vec3(0, -1, 0)).abs()), 4)
      .mul(0.75)
      .add(0.12);
    // daylight from the stairs lies on the ripples in broken streaks
    const door = smoothstep(0.0, -5.5, q.x).mul(smoothstep(2.4, 0.4, q.y.abs())),
      glint = pow(
        sin(q.x.mul(9).add(wave.x.mul(900)))
          .mul(0.5)
          .add(0.5),
        5,
      )
        .mul(
          sin(q.y.mul(3.1).add(wave.y.mul(700)))
            .mul(0.5)
            .add(0.5),
        )
        .mul(door)
        .mul(0.05);
    return vec3(0.0016, 0.004, 0.0042)
      .mul(power.mul(0.3).add(0.05))
      .add(u.horizon.mul(u.skyIntensity).mul(glint))
      .add(wall.add(spot.mul(0.9).mul(sun)).add(sky.mul(0.7)).mul(fresnel));
  })();
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(R + 0.1, 48).rotateX(-Math.PI / 2), m);
  mesh.position.set(C.x, C.water, C.z);
  mesh.onBeforeRender = () => {
    power.value = ctx.sky.values.sunIntensity;
  };
  return mesh;
}
