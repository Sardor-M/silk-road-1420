import * as THREE from 'three/webgpu';
import {
  Fn,
  attribute,
  cameraPosition,
  cos,
  float,
  instancedDynamicBufferAttribute,
  max,
  mix,
  mx_noise_float,
  normalGeometry,
  positionGeometry,
  positionLocal,
  positionPrevious,
  positionWorld,
  sin,
  smoothstep,
  transformNormalToView,
  varyingProperty,
  vec2,
  vec3,
} from 'three/tsl';
import { saigaBody } from './saigaBody.js';

/** Turns a point (y, z) about a pivot; what hangs below it swings toward +z. */
const swing = (p, pivot, angle) => {
  const d = p.sub(pivot);
  return vec2(d.x.mul(cos(angle)).add(d.y.mul(sin(angle))), d.y.mul(cos(angle)).sub(d.x.mul(sin(angle)))).add(pivot);
};

/** The whole herd in one draw: every animal has its own place, step, pace and lowered or lifted head. */
export function saigaHerd(count, front, air) {
  // one buffer for all, because a pipeline takes only eight: place in the stride, how hard it runs, how far the head is
  // down, 1 without horns, then sine and cosine of the heading and the size
  const own = new THREE.InstancedInterleavedBuffer(new Float32Array(count * 8), 8);
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92 }),
    normal = varyingProperty('vec3', 'vSaigaNormal');

  m.positionNode = Fn((builder) => {
    const g = instancedDynamicBufferAttribute(own, 'vec4', 8, 0),
      f = instancedDynamicBufferAttribute(own, 'vec4', 8, 4),
      limb = attribute('limb', 'vec4'),
      hip = attribute('hip', 'vec4'),
      beat = g.x.add(limb.x);
    const p = vec2(positionGeometry.y, positionGeometry.z).toVar(),
      turned = float(0).toVar();
    // the lower leg folds while the leg comes forward
    const fold = max(cos(beat), 0).mul(g.y.mul(1.25)).mul(limb.w).mul(hip.z),
      below = smoothstep(0.035, -0.035, p.x.sub(limb.y));
    p.assign(swing(p, limb.yz, fold.mul(below)));
    turned.addAssign(fold.mul(below));
    const reach = sin(beat)
      .mul(g.y)
      .mul(0.72)
      .mul(hip.z)
      .mul(smoothstep(0.7, 0.5, positionGeometry.y));
    p.assign(swing(p, hip.xy, reach));
    turned.addAssign(reach);
    // neck and head go down to the grass, or stretch forward at full speed
    const neck = smoothstep(0.24, 0.5, positionGeometry.z).mul(hip.z.oneMinus()),
      down = neck.mul(
        g.z
          .mul(-1.42)
          .add(g.y.mul(-0.22))
          .add(sin(g.x.add(1)).mul(g.y).mul(0.07)),
      );
    p.assign(swing(p, vec2(0.68, 0.27), down));
    turned.addAssign(down);
    // the back rocks and bends with every leap
    const rock = sin(g.x.add(0.6)).mul(g.y).mul(0.1);
    p.assign(swing(p, vec2(0.66, 0), rock));
    turned.addAssign(rock);
    p.x.addAssign(
      p.y
        .mul(p.y)
        .mul(cos(g.x.add(0.6)))
        .mul(g.y)
        .mul(-0.22),
    );

    const horn = hip.w.mul(g.w),
      side = mix(positionGeometry.x, 0.02, horn),
      move = mix(vec3(side.sub(positionGeometry.x), p.x.sub(positionGeometry.y), p.y.sub(positionGeometry.z)), vec3(0, -0.2, 0), horn);
    const n = swing(vec2(normalGeometry.y, normalGeometry.z), vec2(0), turned);
    const level = (x, z) => vec2(x.mul(f.y).add(z.mul(f.x)), z.mul(f.y).sub(x.mul(f.x)));
    const nl = level(normalGeometry.x, n.y),
      ml = level(move.x, move.z).mul(f.z),
      whole = vec3(ml.x, move.y.mul(f.z), ml.y).toVar();
    normal.assign(vec3(nl.x, n.x, nl.y));
    if (builder.needsPreviousData()) positionPrevious.addAssign(whole);
    return positionLocal.add(whole);
  })();
  const strands = mx_noise_float(positionGeometry.mul(vec3(150, 150, 26))).mul(0.2),
    coat = mx_noise_float(positionGeometry.mul(vec3(24, 24, 9)))
      .mul(0.24)
      .add(strands)
      .add(1);
  // against sunlit ground far animals would sink into its colour
  const far = smoothstep(40, 120, positionWorld.sub(cameraPosition).length());
  m.colorNode = attribute('color', 'vec3').mul(coat).mul(far.mul(-0.6).add(1));
  m.normalNode = transformNormalToView(normal.normalize());
  m.receivedShadowNode = Fn(([shadow]) => shadow.mul(air.sunlit()));
  front.swallow(m);

  const mesh = new THREE.InstancedMesh(saigaBody(), m, count);
  // it is never in one place, so the carpet must not take it for something solid
  mesh.userData.moves = true;
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  const M = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler(0, 0, 0, 'YXZ'),
    p = new THREE.Vector3(),
    k = new THREE.Vector3();
  return {
    mesh,
    put(i, { x, y, z, heading, size, stride, pace, head, hornless, roll }) {
      mesh.setMatrixAt(i, M.compose(p.set(x, y, z), q.setFromEuler(e.set(0, heading, roll)), k.setScalar(size)));
      own.array.set([stride, pace, head, hornless, Math.sin(heading), Math.cos(heading), size], i * 8);
    },
    done() {
      mesh.instanceMatrix.needsUpdate = own.needsUpdate = true;
    },
  };
}
