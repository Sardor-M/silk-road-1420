import * as THREE from 'three/webgpu';
import {
  attribute,
  cameraPosition,
  cross,
  float,
  mix,
  mx_noise_float,
  normalize,
  positionLocal,
  smoothstep,
  time,
  uv,
  vec3,
  vec4,
} from 'three/tsl';

/** Wicks of candles and oil lamps, no bigger than a thumb. All in one draw: cards that turn to face the camera. */
export function createFlames(flames, lampLevel) {
  const base = new THREE.PlaneGeometry(1, 1, 1, 4).translate(0, 0.5, 0);
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(base.index);
  for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, base.getAttribute(k));
  g.instanceCount = flames.length;
  g.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(flames.flatMap((f) => [...f.at, f.size])), 4));
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(flames.map((_, i) => (i * 7.31) % 41)), 1));

  const spot = attribute('spot', 'vec4'),
    seed = attribute('seed', 'float');
  const m = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });
  const flat = cameraPosition.sub(spot.xyz).mul(vec3(1, 0, 1)),
    right = normalize(cross(vec3(0, 1, 0), normalize(flat.add(vec3(1e-4, 0, 0)))));
  m.positionNode = spot.xyz
    .add(right.mul(positionLocal.x).mul(spot.w).mul(0.9))
    .add(vec3(0, 1, 0).mul(positionLocal.y).mul(spot.w).mul(1.7))
    .add(normalize(flat).mul(spot.w.mul(0.12)));

  const p = uv(),
    t = time.add(seed),
    y = p.y;
  const sway = mx_noise_float(vec3(y.mul(1.6).sub(t.mul(1.5)), seed, t.mul(0.4)))
    .mul(y)
    .mul(0.12);
  const lick = mx_noise_float(vec3(p.x.mul(6.5), y.mul(4.2).sub(t.mul(3.1)), seed)).mul(0.08);
  const x = p.x.sub(0.5).add(sway).abs().mul(2);
  // a still teardrop
  const width = smoothstep(0.0, 0.22, y).mul(float(1).sub(y).pow(0.75)).mul(0.86).add(lick.mul(y).mul(0.55));
  const body = smoothstep(0.0, 0.42, width.sub(x)),
    core = smoothstep(0.22, 0.75, width.sub(x));
  const colour = mix(mix(vec3(1.0, 0.13, 0.01), vec3(1.0, 0.36, 0.05), body), vec3(1.0, 0.68, 0.3), core);
  const edge = smoothstep(0.0, 0.05, y)
    .mul(smoothstep(1.0, 0.9, y))
    .mul(smoothstep(0.0, 0.08, p.x))
    .mul(smoothstep(1.0, 0.92, p.x));
  const strength = body.mul(edge).mul(lampLevel.min(1)).toVar();
  m.colorNode = vec4(colour.mul(core.mul(7).add(2.4)).mul(strength), 1);

  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'madrasa-flames';
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.renderOrder = 5;
  return mesh;
}
