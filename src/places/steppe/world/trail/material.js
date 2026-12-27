import * as THREE from 'three/webgpu';
import {
  Fn,
  abs,
  attribute,
  float,
  mix,
  normalWorld,
  positionLocal,
  positionWorld,
  sin,
  smoothstep,
  texture,
  time,
  vec2,
  vec3,
} from 'three/tsl';

/** Stone, bone and torn cloth. info: how loose, then 1 for cloth. */
export function trailMaterial(air, earth) {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }),
    info = attribute('info', 'vec4'),
    color = attribute('color', 'vec3'),
    p = positionWorld,
    n = abs(normalWorld);
  const grain = mix(texture(earth, vec2(p.x.add(p.z), p.y).mul(1.3)).b, texture(earth, p.xz.mul(1.3)).b, smoothstep(0.4, 0.8, n.y)),
    wide = texture(earth, vec2(p.x.add(p.z).mul(0.7), p.y).mul(0.37)).b;
  m.positionNode = Fn(() => {
    const q = positionLocal,
      wave = sin(
        time
          .mul(float(7).add(air.strength.mul(9)))
          .sub(info.x.mul(6))
          .add(q.y.mul(9))
          .add(q.x),
      )
        .mul(info.x)
        .mul(info.y);
    return q.add(
      vec3(wave.mul(0.1), wave.mul(0.05).add(info.x.mul(info.x).mul(info.y).mul(air.strength.sub(0.6)).mul(0.28)), wave.mul(0.03)),
    );
  })();
  const dust = smoothstep(0.35, 0.8, normalWorld.y)
    .mul(smoothstep(0.42, 0.6, wide))
    .mul(info.y.oneMinus())
    .mul(0.42);
  m.colorNode = mix(color.mul(grain.sub(0.5).mul(1.3).add(1)).mul(wide.sub(0.5).mul(0.6).add(1)), vec3(0.55, 0.43, 0.29), dust);
  m.roughnessNode = float(0.92);
  return m;
}
