import * as THREE from 'three/webgpu';
import { float, Fn, fract, hash, instanceIndex, mix, positionGeometry, sin, smoothstep, uniform, varying, vec3, vec4 } from 'three/tsl';

const COUNT = 26,
  CROSSING = 11;
/** Half a bird seen from above: x forward, y to the wing tip. The third number tells how far a point swings with the wing. */
const WING = [
  [0.55, 0, 0],
  [-0.1, 0, 0],
  [0.28, 0.62, 0.45],
  [-0.12, 0.55, 0.4],
  [-0.05, 1.45, 1],
];
const FACES = [
    [0, 1, 2],
    [1, 3, 2],
    [2, 3, 4],
  ],
  TAIL = [
    [-0.1, 0, 0],
    [-0.62, 0.14, 0],
    [-0.62, -0.14, 0],
  ];

/** A skein of cranes that crosses the view while the visitor circles over the old land. */
export function createBirds(light) {
  const u = { time: uniform(0), aspect: uniform(1.6), strength: uniform(0) },
    l = light.u,
    corners = [];
  for (const side of [1, -1]) {
    for (const face of FACES) for (const i of face) corners.push([WING[i][0], WING[i][1] * side, WING[i][2]]);
  }
  corners.push(...TAIL);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners.flat(), 3));
  geometry.instanceCount = COUNT;

  const material = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    toneMapped: false,
  });
  const lift = varying(float(0)),
    depth = varying(float(0));
  material.vertexNode = Fn(() => {
    const n = float(instanceIndex),
      side = fract(n.mul(0.5)).mul(4).sub(1),
      rank = n.add(1).mul(0.5).floor();
    const odd = hash(n.add(3)),
      way = fract(u.time.div(CROSSING)),
      beat = sin(u.time.mul(odd.mul(1.1).add(6.2)).add(odd.mul(40)));
    // metres before the eye: they come in low from the left and leave to the right, farther away
    const ahead = vec3(0.9, 0.1, -0.42),
      across = vec3(0.42, 0.02, 0.9);
    const leader = vec3(-34, -7, -36).add(ahead.mul(way.mul(120)));
    const place = leader.sub(ahead.mul(rank.mul(2.5).add(odd))).add(across.mul(side.mul(rank.mul(1.5).add(odd.mul(0.8)))));
    const sway = sin(u.time.mul(0.9).add(rank.mul(0.6))).mul(0.5);
    const wing = positionGeometry,
      up = wing.z.mul(beat.mul(0.62).add(0.14));
    const at = place
      .add(ahead.mul(wing.x))
      .add(across.mul(wing.y))
      .add(vec3(0, up.add(sway), 0))
      .toVar();
    lift.assign(up);
    depth.assign(smoothstep(-25, -110, at.z));
    const reach = at.z.negate().mul(0.325);
    return vec4(at.x.div(reach.mul(u.aspect)), at.y.div(reach), 0, 1);
  })();
  material.colorNode = mix(l.shade.mul(0.34), l.light.mul(0.95), smoothstep(-0.3, 0.7, lift))
    .mul(l.power)
    .add(l.haze.mul(depth.mul(0.25)));
  material.opacityNode = u.strength.mul(depth.mul(0.45).oneMinus());
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 15;
  return { mesh, u };
}
