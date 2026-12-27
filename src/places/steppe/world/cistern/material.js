import * as THREE from 'three/webgpu';
import { abs, attribute, float, mix, normalMap, positionWorld, smoothstep, texture, uv, vec2, vec3 } from 'three/tsl';
import { C, DOOR, HALF, OUT } from './plan.js';

/** info: light from the open sky, damp, 1 for square paving bricks, how much blown dust settles. */
export function brickMaterial({ color, normal, orm, paving, pavingNormal, earth }) {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, side: THREE.DoubleSide });
  const info = attribute('info', 'vec4'),
    at = uv().div(2.16),
    flat = uv().div(2.4),
    isFlat = smoothstep(0.4, 0.6, info.z),
    p = positionWorld;
  const slow = texture(earth, vec2(p.x.add(p.z).mul(0.7), p.y).div(9)).b,
    close = texture(earth, vec2(p.x.sub(p.z).mul(0.7), p.y.mul(0.9)).div(2.7)).b;
  const brick = mix(texture(color, at).rgb, texture(paving, flat).rgb.mul(0.95), isFlat);
  const damp = smoothstep(0.1, 0.8, info.y.add(slow.sub(0.5).mul(0.8)));
  // rain has streaked the shell, wind has filled its joints and packed earth against its foot
  const streak = smoothstep(0.5, 0.7, texture(earth, vec2(p.x.add(p.z).div(2.3), p.y.div(6))).b)
    .mul(info.w)
    .mul(0.2);
  const dust = smoothstep(1.3, -0.1, p.y.add(close.sub(0.5).mul(2.2)))
    .mul(0.55)
    .add(smoothstep(0.52, 0.72, close).mul(0.28))
    .add(isFlat.mul(0.25))
    .mul(info.w)
    .clamp(0, 0.85);
  const aged = brick
    .mul(vec3(0.93, 0.87, 0.8))
    .mul(slow.sub(0.5).mul(0.9).add(1))
    .mul(streak.oneMinus());
  m.colorNode = mix(aged, vec3(0.55, 0.43, 0.29), dust).mul(mix(vec3(1), vec3(0.34, 0.36, 0.3), damp));
  m.normalNode = normalMap(mix(texture(normal, at), texture(pavingNormal, flat), isFlat), vec2(1.5));
  m.roughnessNode = mix(texture(orm, at).g.max(0.75), 0.3, damp);
  // the shell is one round wall; it is left out where the passage goes through it
  const px = float(C.x).sub(p.x),
    side = abs(p.z.sub(C.z)).div(HALF),
    arch = side.min(1).pow(2.7).oneMinus().sqrt().mul(side.mul(0.3).oneMinus()).mul(DOOR[1]).add(DOOR[0]);
  m.maskNode = px
    .greaterThan(OUT - 0.3)
    .and(px.lessThan(OUT + 0.2))
    .and(side.lessThan(0.985))
    .and(p.y.lessThan(arch.sub(0.015)))
    .and(p.y.greaterThan(-0.6))
    .not();
  m.aoNode = info.x.mul(mix(texture(orm, at).r, 1, isFlat));
  return m;
}
