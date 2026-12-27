import * as THREE from 'three/webgpu';
import {
  attribute,
  cos,
  faceDirection,
  float,
  normalGeometry,
  positionGeometry,
  sin,
  transformNormalToView,
  varying,
  vec3,
} from 'three/tsl';
import { KINDS } from './kinds.js';

const MOST = { reed: 420, other: 40 };
const PARTS = [
  ['position', 3],
  ['normal', 3],
  ['color', 3],
  ['flex', 2],
];

/** One kind of plant with real leaves, for whatever stands close to the eye. */
export function createReal(name, { sway, lit }) {
  const plant = KINDS[name].near(),
    reed = name.startsWith('reed'),
    most = reed ? MOST.reed : MOST.other;
  const g = new THREE.InstancedBufferGeometry();
  for (const [part, size] of PARTS) g.setAttribute(part, new THREE.Float32BufferAttribute(plant[part], size));
  g.setIndex(plant.index);
  const place = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const more = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('place', place);
  g.setAttribute('more', more);
  g.instanceCount = 0;

  const at = attribute('place', 'vec4'),
    own = attribute('more', 'vec2'),
    s = sin(own.x),
    c = cos(own.x),
    flex = attribute('flex', 'vec2');
  const turn = (v) => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s)));
  const material = new THREE.MeshStandardNodeMaterial({ name: `river ${name}`, side: THREE.DoubleSide, roughness: 0.78 });
  material.positionNode = turn(positionGeometry).mul(at.w).add(at.xyz).add(sway(at.xyz, flex.x));
  material.normalNode = transformNormalToView(varying(turn(normalGeometry)))
    .normalize()
    .mul(faceDirection);
  lit(material, attribute('color', 'vec3').mul(varying(own.y)), {
    high: varying(positionGeometry.y.div(plant.height)),
    through: varying(flex.y),
    deep: float(reed ? 0.5 : KINDS[name].width * 0.7),
  });
  const mesh = new THREE.Mesh(g, material);
  // it stays in the scene with nobody in it, so that its shader is ready before the first plant comes near
  Object.assign(mesh, { name, frustumCulled: false, receiveShadow: true });

  let count = 0;
  return {
    mesh,
    get full() {
      return count >= most;
    },
    clear() {
      count = 0;
    },
    add(p) {
      place.array.set([p.x, p.y, p.z, p.size], count * 4);
      more.array.set([p.turn, p.tone], count * 2);
      count++;
    },
    done() {
      g.instanceCount = count;
      place.needsUpdate = more.needsUpdate = true;
    },
  };
}
