import * as THREE from 'three/webgpu';
import { cameraPosition, float, positionWorld, smoothstep, uniform, uv } from 'three/tsl';

/** Metres from the eye at which these take over: the sun's own shadow maps are too coarse there for a slender animal. */
const FROM = 45,
  FULL = 110;

/** Soft shadows on the ground for a herd that is seen from far above. */
export function createHerdShade(ctx, count, air) {
  const strength = uniform(0),
    m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, color: 0x0a0806 }),
    away = positionWorld.sub(cameraPosition).length();
  m.opacityNode = smoothstep(1, 0.35, uv().sub(0.5).length().mul(2))
    .mul(smoothstep(FROM, FULL, away))
    .mul(air.sunlit())
    .mul(strength)
    .mul(float(0.8));
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m, count);
  mesh.userData.moves = true;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  const M = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler(),
    p = new THREE.Vector3(),
    k = new THREE.Vector3();
  let turn = 0,
    long = 1;
  return {
    mesh,
    /** Reads where the sun stands, once a frame. */
    begin() {
      const { x, y, z } = ctx.sky.uniforms.sunDir.value;
      turn = Math.atan2(-x, -z);
      long = Math.min(3, (0.8 * Math.hypot(x, z)) / Math.max(0.1, y));
      strength.value = Math.min(1, ctx.sky.values.sunIntensity / 3);
    },
    put(i, x, y, z, size) {
      const reach = (long / 2) * size;
      M.compose(
        p.set(x + Math.sin(turn) * reach, y + 0.07, z + Math.cos(turn) * reach),
        q.setFromEuler(e.set(0, turn, 0)),
        k.set(1.5 * size, 1, (long + 1.4) * size),
      );
      mesh.setMatrixAt(i, M);
    },
    done() {
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
