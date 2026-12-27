import * as THREE from 'three/webgpu';
import { Fn, attribute, cos, instancedBufferAttribute, positionGeometry, positionLocal, positionPrevious, sin, vec3 } from 'three/tsl';

/** Copies of one animal. Each has a place, a heading, and its own step (how far it is through a stride). */
export function troop(geometry, count, front, { swing = 0.42, flap = 0 } = {}) {
  const step = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2).setUsage(THREE.DynamicDrawUsage),
    s = instancedBufferAttribute(step),
    info = attribute('info', 'vec4');
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.95 });
  m.colorNode = attribute('color', 'vec3');
  geometry.computeBoundingSphere();
  const mesh = new THREE.InstancedMesh(geometry, m, count);
  m.positionNode = Fn((builder) => {
    const down = info.y.sub(positionGeometry.y).max(0),
      side = info.x.sign(),
      late = info.x.abs().sub(1).mul(2),
      a = sin(s.x.add(side.mul(1.5708)).add(late))
        .mul(s.y)
        .mul(swing);
    const lift = cos(s.x.add(side.mul(1.5708)).add(late))
        .max(0)
        .mul(s.y)
        .mul(0.12)
        .mul(down.min(0.6)),
      wing = info.z;
    // the instance's own turn has been applied already, so the swing is turned the same way
    const move = vec3(0, lift.add(wing.mul(wing).mul(0.16)).add(wing.mul(sin(s.x)).mul(flap)), down.mul(a)),
      facing = instancedBufferAttribute(yaw);
    const whole = vec3(move.z.mul(facing.x), move.y, move.z.mul(facing.y)).toVar();
    if (builder.needsPreviousData()) positionPrevious.addAssign(whole);
    return positionLocal.add(whole);
  })();
  const yaw = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2).setUsage(THREE.DynamicDrawUsage);
  front.swallow(m);
  mesh.userData.moves = true; // nothing solid for the carpet
  mesh.frustumCulled = false;
  mesh.receiveShadow = false;
  const M = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler(0, 0, 0, 'YXZ'),
    p = new THREE.Vector3(),
    k = new THREE.Vector3();
  return {
    mesh,
    count,
    put(i, x, y, z, heading, scale, stride, amount, roll = 0) {
      mesh.setMatrixAt(i, M.compose(p.set(x, y, z), q.setFromEuler(e.set(0, heading, roll)), k.setScalar(scale)));
      step.setXY(i, stride, amount);
      yaw.setXY(i, Math.sin(heading), Math.cos(heading));
    },
    done() {
      mesh.instanceMatrix.needsUpdate = step.needsUpdate = yaw.needsUpdate = true;
    },
  };
}
