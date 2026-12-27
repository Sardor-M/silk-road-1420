import * as THREE from 'three/webgpu';
import { attribute, float, fract, mix, normalMap, sin, smoothstep, step, texture, time, uv, vec3 } from 'three/tsl';

/** Mud plaster, painted things, glazed tiles and lit windows of the town, told apart by `info.w` (see mason.js). */
export function createCityMaterial(tex, light, haze) {
  const material = new THREE.MeshStandardNodeMaterial();
  const info = attribute('info', 'vec4'),
    tint = attribute('color', 'vec3'),
    kind = info.w;
  const painted = step(kind, -0.5),
    glazed = step(kind, -1.5),
    lit = step(0.01, kind);
  const at = uv().div(3.1).add(info.z.mul(7.3)),
    coarse = texture(tex.earth, uv().div(9.7).add(info.z)).b.sub(0.5);

  const splashed = smoothstep(1.1, 0, info.x.add(coarse.mul(3))).mul(0.24);
  const rain = smoothstep(0.52, 0.66, texture(tex.earth, uv().mul(0.19, 0.016).add(info.z)).b)
    .mul(smoothstep(2.6, 0.1, info.y))
    .mul(0.3);
  const lifts = smoothstep(0.035, 0, fract(info.x.div(0.92)).sub(0.5).abs().mul(0.92).sub(0.005)).mul(0.14);
  const mud = texture(tex.earthColor, at)
    .rgb.mul(vec3(1.02, 1, 0.98))
    .mul(coarse.mul(0.9).add(1))
    .mul(splashed.oneMinus())
    .mul(rain.oneMinus())
    .mul(lifts.oneMinus());
  const fine = texture(tex.earth, uv().div(1.7).add(info.z)).b.sub(0.5);
  const paint = vec3(coarse.mul(0.5).add(fine.mul(0.7)).add(1));
  material.colorNode = mix(mix(mud, paint, painted).mul(tint), vec3(0.055, 0.042, 0.032), lit);
  material.roughnessNode = mix(float(0.93), 0.22, glazed);
  const slope = mix(texture(tex.earth, at).rg, 0.5, painted);
  material.normalNode = normalMap(vec3(slope.x.oneMinus(), slope.y, 1));

  const flicker = sin(time.mul(info.z.mul(5).add(6)).add(info.z.mul(90)))
    .mul(0.1)
    .add(0.95);
  const pane = smoothstep(0, 0.25, uv().x)
    .mul(smoothstep(1, 0.75, uv().x))
    .mul(smoothstep(-0.1, 0.5, uv().y))
    .mul(0.6)
    .add(0.4);
  material.emissiveNode = vec3(1, 0.4, 0.1).mul(kind.max(0)).mul(light.lamps).mul(flicker).mul(pane).mul(2.1);
  return haze.apply(material);
}
