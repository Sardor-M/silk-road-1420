import * as THREE from 'three/webgpu';
import { instancedBufferAttribute, positionGeometry, sin, vec3 } from 'three/tsl';
import { flier } from './birdShapes.js';

const COUNT = 23,
  HEIGHT = 74,
  SPEED = 11;
/** From the north-east, over the river, away to the south-west, and round again after ROUND metres. */
const HEADING = -2.25,
  ROUND = 1100;

/** Cranes on their way south, a wavering V very high up. */
export function createCranes(now, r) {
  const shape = new THREE.BufferGeometry().copy(flier({ long: 0.95, wing: 1.1, chord: 0.3, neck: 0.42, legs: 0.42 }));
  const material = new THREE.MeshStandardNodeMaterial({ color: 0x2a2624, side: THREE.DoubleSide, roughness: 0.9 });
  const phases = Float32Array.from({ length: COUNT }, () => r() * 6),
    out = positionGeometry.x.abs();
  const beat = sin(now.mul(4.6).add(instancedBufferAttribute(new THREE.InstancedBufferAttribute(phases, 1))));
  material.positionNode = positionGeometry.add(vec3(0, out.mul(beat).mul(0.42).add(out.mul(0.1)), 0));
  const object = new THREE.InstancedMesh(shape, material, COUNT);
  object.frustumCulled = false;

  const matrix = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    size = new THREE.Vector3(1, 1, 1);
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), HEADING),
    sn = Math.sin(HEADING),
    cs = Math.cos(HEADING);
  return {
    object,
    update(t) {
      const way = ((t * SPEED + 330) % ROUND) - 350;
      for (let i = 0; i < COUNT; i++) {
        const arm = i % 2 ? 1 : -1,
          back = Math.ceil(i / 2);
        const side = arm * back * 2.3 + 0.6 * Math.sin(t * 0.5 + i);
        const along = way - back * (arm > 0 ? 2.6 : 3.2) - 0.8 * Math.sin(t * 0.37 + i * 1.7);
        at.set(-150 + sn * along + cs * side, HEIGHT + 1.4 * Math.sin(t * 0.4 + i * 0.5), 40 + cs * along - sn * side);
        object.setMatrixAt(i, matrix.compose(at, turn, size));
      }
      object.instanceMatrix.needsUpdate = true;
    },
  };
}
