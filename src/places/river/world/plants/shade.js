import * as THREE from 'three/webgpu';
import { attribute, cos, float, positionGeometry, sin, vec3 } from 'three/tsl';
import { random } from '../../../../world/landscape/noise.js';

const STALKS = 9,
  MOST = 9000;

/** A handful of narrow upright triangles in a circle one metre wide and one metre high. */
function handful() {
  const r = random(5),
    corner = [];
  for (let i = 0; i < STALKS; i++) {
    const a = i * 2.4,
      out = 0.5 * Math.sqrt((i + 0.5) / STALKS),
      turn = r() * Math.PI,
      wide = 0.055 + r() * 0.03;
    const x = Math.cos(a) * out,
      z = Math.sin(a) * out,
      dx = Math.cos(turn) * wide,
      dz = Math.sin(turn) * wide,
      high = 0.72 + 0.28 * r();
    corner.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x * 1.2, high, z * 1.2);
  }
  return new THREE.Float32BufferAttribute(corner, 3);
}

/** Shadows of the reeds. Cut-out pictures are slow to draw into shadow maps, plain triangles are not, and nobody sees the difference. */
export function createShade({ sway }) {
  const g = new THREE.InstancedBufferGeometry(),
    place = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  const size = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
  for (const a of [place, size]) a.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', handful());
  g.setAttribute('place', place);
  g.setAttribute('size', size);
  const at = attribute('place', 'vec4'),
    scale = attribute('size', 'vec3'),
    p = positionGeometry,
    s = sin(scale.z),
    c = cos(scale.z);
  const material = new THREE.MeshBasicNodeMaterial({ name: 'river reed shade', side: THREE.DoubleSide });
  material.positionNode = vec3(p.x.mul(c).add(p.z.mul(s)).mul(scale.x), p.y.mul(scale.y), p.z.mul(c).sub(p.x.mul(s)).mul(scale.x))
    .add(at.xyz)
    .add(sway(at.xyz, p.y.pow(float(1.7))));
  const mesh = new THREE.Mesh(g, material);
  Object.assign(mesh, { name: 'reed shade', frustumCulled: false, castShadow: true });
  let count = 0;
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    g.instanceCount = camera.isOrthographicCamera ? count : 0;
  };
  return {
    mesh,
    clear() {
      count = 0;
    },
    /** shade: width and height in metres of what a plant of this kind puts between the sun and the ground. */
    add(plant, [wide, high]) {
      if (count >= MOST) return;
      place.array.set([plant.x, plant.y, plant.z, 0], count * 4);
      size.array.set([wide * plant.size, high * plant.size, plant.turn], count * 3);
      count++;
    },
    done() {
      for (const a of [place, size]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, count * a.itemSize);
        a.needsUpdate = true;
      }
    },
  };
}
