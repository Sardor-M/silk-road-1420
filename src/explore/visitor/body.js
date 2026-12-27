import * as THREE from 'three/webgpu';
import { clamp, damp } from '../../actors/camel/math.js';

const X = new THREE.Vector3(1, 0, 0),
  Z = new THREE.Vector3(0, 0, 1);
const STAND = 0.62; // share of a step during which the foot stays on the ground
const REST = { L: 0.18, R: 0.13 }; // metres each foot stands ahead of the hip when nobody walks
const SIT = { drop: 0.7, thigh: 1.42, knee: 2.62 };
const SEATED_THIGH = new THREE.Quaternion().setFromAxisAngle(X, -SIT.thigh);
/** How far the hips come down to sit cross-legged, and which way each bone then points in the body's space, for the left leg. */
export const CROSSED_DROP = 0.83;
const CROSSED = { thigh: [0.62, -0.1, 0.78], shin: { L: [-0.93, -0.1, -0.22], R: [-0.95, 0.02, 0.12] }, foot: [-0.8, -0.3, 0.52] };
const DOWN = new THREE.Vector3(0, -1, 0),
  way = new THREE.Vector3();
const q = new THREE.Quaternion();

/** Legs that walk as fast as the ground passes below, and that fold when you sit down. */
export function createBody(bones) {
  const home = {};
  for (const name of ['pelvis', 'spine', 'thighL', 'thighR']) home[name] = bones[name].position.clone();
  const legs = [
    ['L', 0],
    ['R', 0.5],
  ].map(([side, offset]) => {
    const [thigh, shin, foot] = ['thigh', 'shin', 'foot'].map((n) => bones[n + side]);
    return { side, offset, thigh, shin, foot, upper: shin.position.length(), lower: foot.position.length() };
  });
  let stride = 0;

  /** phase counts steps in pairs, 0..1. Returns how far this foot is ahead of the hip and how high it is lifted, 0..1. */
  function footAt(phase) {
    const p = ((phase % 1) + 1) % 1;
    if (p < STAND) return { ahead: 0.5 - p / STAND, lift: 0 };
    const k = (p - STAND) / (1 - STAND);
    return { ahead: -0.5 + k * k * (3 - 2 * k), lift: Math.sin(Math.PI * k) };
  }

  /** Two bones reach for the ankle in the plane they swing in; the lean is taken at the hip. */
  function reach({ thigh, shin, foot, upper, lower }, ahead, aside, lift, drop) {
    const down = Math.min(upper + lower - 0.003, 0.845 - drop) - lift;
    const d = clamp(Math.hypot(ahead, aside, down), 0.35, upper + lower - 0.002);
    const knee = Math.acos(clamp((upper ** 2 + d ** 2 - lower ** 2) / (2 * upper * d), -1, 1));
    const bend = Math.PI - Math.acos(clamp((upper ** 2 + lower ** 2 - d ** 2) / (2 * upper * lower), -1, 1));
    const swing = -Math.atan2(ahead, down) - knee;
    thigh.quaternion.setFromAxisAngle(Z, Math.atan2(aside, down)).multiply(q.setFromAxisAngle(X, swing));
    shin.quaternion.setFromAxisAngle(X, bend);
    foot.quaternion.setFromAxisAngle(X, -(swing + bend) + lift * 1.5 * (ahead < 0 ? 1 : -0.6));
  }

  function crossLegs() {
    bones.pelvis.position.copy(home.pelvis);
    bones.pelvis.position.y -= CROSSED_DROP;
    bones.pelvis.quaternion.identity();
    bones.spine.quaternion.setFromAxisAngle(X, 0.1);
    for (const { side, thigh, shin, foot } of legs) {
      const point = (bone, [x, y, z]) => bone.quaternion.setFromUnitVectors(DOWN, way.set(side === 'L' ? x : -x, y, z).normalize());
      point(thigh, CROSSED.thigh);
      point(shin, CROSSED.shin[side]);
      point(foot, CROSSED.foot);
      foot.quaternion.premultiply(q.copy(shin.quaternion).invert());
      shin.quaternion.premultiply(q.copy(thigh.quaternion).invert());
    }
  }

  return {
    crossLegs,
    /** walk: { phase, speed, forward, side } as the body sees it. sit: 0..1. sink: extra bend of the knees in metres. */
    update(dt, { phase, speed, forward, side, sit = 0, sink = 0 }) {
      stride = damp(stride, Math.min(1.15, 0.42 + speed * 0.27) * Math.min(1, speed / 0.35), 8, dt);
      const drop = 0.016 + stride * 0.035 + sink;
      bones.pelvis.position.copy(home.pelvis);
      bones.pelvis.position.y -= drop + sit * (SIT.drop - drop);
      const twist = Math.sin(phase * Math.PI * 2) * 0.05 * stride;
      bones.pelvis.quaternion.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, twist * forward);
      bones.spine.quaternion
        .setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -twist * 1.6 * forward)
        .multiply(q.setFromAxisAngle(X, sit * 0.03));
      for (const leg of legs) {
        const { ahead, lift } = footAt(phase + leg.offset),
          reachBy = ahead * stride * 0.62,
          still = 1 - Math.min(1, stride / 0.4);
        reach(leg, reachBy * forward + REST[leg.side] * still, reachBy * side, lift * 0.11 * Math.min(1, stride * 1.6), drop);
        if (!sit) continue;
        const outward = leg.side === 'L' ? 1 : -1;
        leg.thigh.quaternion.slerp(q.setFromAxisAngle(Z, outward * 0.1).multiply(SEATED_THIGH), sit);
        leg.shin.quaternion.slerp(q.setFromAxisAngle(X, SIT.knee), sit);
        leg.foot.quaternion.slerp(q.setFromAxisAngle(X, 0.9), sit);
      }
    },
  };
}
