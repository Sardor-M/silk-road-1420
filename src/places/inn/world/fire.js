import * as THREE from 'three/webgpu';
import {
  attribute,
  cameraPosition,
  cross,
  exp,
  float,
  mix,
  mx_noise_float,
  normalize,
  positionGeometry,
  smoothstep,
  time,
  uv,
  varying,
  vec2,
  vec3,
} from 'three/tsl';

/** One upright card per fire, turned toward the eye around its own axis. place: x, y, z, size. */
function cards(fires) {
  const base = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
    geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex(base.index);
  for (const name of ['position', 'uv']) geometry.setAttribute(name, base.getAttribute(name));
  geometry.setAttribute(
    'place',
    new THREE.InstancedBufferAttribute(new Float32Array(fires.flatMap(({ x, y, z, size }) => [x, y, z, size])), 4),
  );
  geometry.instanceCount = fires.length;
  return geometry;
}

function facingEye(wide, high, lift) {
  const place = attribute('place', 'vec4'),
    foot = place.xyz;
  const toEye = cameraPosition.sub(foot).mul(vec3(1, 0, 1)),
    side = normalize(cross(vec3(0, 1, 0), toEye));
  const lean = normalize(toEye).mul(place.w.mul(0.25));
  return foot
    .add(lean)
    .add(side.mul(positionGeometry.x.mul(place.w).mul(wide)))
    .add(vec3(0, positionGeometry.y.mul(place.w).mul(high).add(lift), 0));
}

/** Low flames and thin smoke over the hearths. strength follows the lamps, so fires pale by day. */
export function createFires(fires, strength) {
  const object = new THREE.Group(),
    geometry = cards(fires),
    seed = varying(attribute('place', 'vec4').x.mul(3.7).add(attribute('place', 'vec4').z.mul(1.3)));
  const glow = { transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending };

  const flames = new THREE.MeshBasicNodeMaterial(glow),
    p = uv(),
    across = p.x.sub(0.5);
  const flow = vec2(across.mul(5), p.y.mul(3.2).sub(time.mul(2.1)));
  const lick = mx_noise_float(vec3(flow, seed.add(time.mul(0.5))))
    .mul(0.6)
    .add(mx_noise_float(vec3(flow.mul(2.3), seed)).mul(0.28));
  const bent = across.add(lick.mul(p.y).mul(0.32)),
    tongues = bent.mul(15).add(seed).cos().mul(0.16).add(0.62);
  const edge = tongues.sub(p.y).mul(2.2).sub(bent.abs().mul(2.6)).add(lick.mul(0.75)).add(0.55);
  const body = smoothstep(0.12, 0.85, edge).mul(smoothstep(0, 0.07, p.y));
  const heat = smoothstep(0.25, 1.35, edge);
  flames.colorNode = mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.62, 0.2), heat)
    .mul(body)
    .mul(float(1.6).add(heat.mul(2.6)))
    .mul(strength);
  flames.positionNode = facingEye(1.5, 1.35, 0);

  const smoke = new THREE.MeshBasicNodeMaterial({ ...glow, blending: THREE.NormalBlending });
  const drift = p.y.mul(p.y).mul(0.28),
    middle = across.sub(drift).add(
      mx_noise_float(vec3(p.y.mul(3).sub(time.mul(0.34)), seed, 0))
        .mul(0.16)
        .mul(p.y),
    );
  const width = p.y.mul(0.2).add(0.035),
    curl = mx_noise_float(vec3(middle.mul(9), p.y.mul(7).sub(time.mul(0.75)), seed))
      .mul(0.5)
      .add(0.6);
  const wisp = exp(middle.div(width).pow(2).negate())
    .mul(curl)
    .mul(smoothstep(0.02, 0.2, p.y))
    .mul(smoothstep(1, 0.35, p.y));
  smoke.colorNode = mix(vec3(0.3, 0.13, 0.05), vec3(0.035, 0.034, 0.036), smoothstep(0, 0.45, p.y));
  smoke.opacityNode = wisp.mul(0.2);
  smoke.positionNode = facingEye(4.5, 9, 0.25);

  for (const [material, order] of [
    [smoke, 3],
    [flames, 4],
  ]) {
    const mesh = new THREE.Mesh(geometry, material);
    Object.assign(mesh, { frustumCulled: false, renderOrder: order });
    object.add(mesh);
  }
  object.name = 'inn-fires';
  return object;
}
