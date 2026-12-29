import * as THREE from 'three/webgpu';
import { damp, smooth } from '../../actors/camel/math.js';
import { FINGERS, HOLDS } from './poses.js';

const DEGREE = Math.PI / 180;
const DIGITS = ['index', 'middle', 'ring', 'little', 'thumb'];
const FAN = { index: 1, middle: 0.2, ring: -0.6, little: -1.2 };
const NAIL_SIDE = new THREE.Vector3(0.62, 0.7, -0.34).normalize();
const Z = new THREE.Vector3(0, 0, 1),
  Y = new THREE.Vector3(0, 1, 0);
const FOREARM = 0.26;
const ARM_REACH = 0.74;
const LONGER = 0.45; // how much a sleeve grows on a stretched arm, to end at the shoulder
const ARM = { near: 0.9, most: 1.6 }; // metres from the eyes at which a sleeve begins to grow with the reach, and by how much at most
const PALM = new THREE.Vector3(0, 0, 0.09),
  FINGERTIP = new THREE.Vector3(-0.012, 0.025, 0.185);

const q = new THREE.Quaternion(),
  q2 = new THREE.Quaternion(),
  euler = new THREE.Euler(),
  m = new THREE.Matrix4();
const v = new THREE.Vector3(),
  elbow = new THREE.Vector3(),
  along = new THREE.Vector3();
const up = new THREE.Vector3(),
  across = new THREE.Vector3();

/** One arm. side: 1 left, -1 right. Everything is kept as seen from the eyes, so a held hand stays put when you look around. */
class Arm {
  constructor(bones, side) {
    const letter = side > 0 ? 'L' : 'R';
    this.side = side;
    this.fore = bones[`fore${letter}`];
    this.hand = bones[`hand${letter}`];
    this.digits = DIGITS.map((name) => [1, 2, 3].map((i) => bones[`${name}${i}${letter}`]));
    this.axes = this.digits.map((chain, i) => {
      const way = chain[1].position.clone().normalize();
      const palm = DIGITS[i] === 'thumb' ? NAIL_SIDE.clone().negate() : new THREE.Vector3(-1, 0, 0);
      palm.x *= side;
      return way.cross(palm).normalize();
    });
    this.hand.matrixAutoUpdate = false;
    this.at = new THREE.Vector3();
    this.turn = new THREE.Quaternion();
    this.from = { at: new THREE.Vector3(), turn: new THREE.Quaternion() };
    this.goal = { at: new THREE.Vector3(), turn: new THREE.Quaternion() };
    this.fingers = { ...FINGERS.loose };
    this.sway = new THREE.Vector3();
    this.pose = HOLDS.hang;
    this.k = 1;
    this.time = 1;
  }

  /** Starts moving to another pose. */
  to(pose, time = 0.5) {
    if (this.pose === pose) return;
    this.from.at.copy(this.at);
    this.from.turn.copy(this.turn);
    this.pose = pose;
    this.k = 0;
    this.time = time;
  }

  /** Where the pose wants the hand, seen from the eyes. */
  aim(frame) {
    const { pose, side, goal } = this;
    if (pose.space === 'grip') {
      goal.at.copy(pose.point);
      goal.turn.copy(pose.turn);
      frame.toEyes(goal);
      return;
    }
    const [pitch, yaw, roll] = pose.turn;
    q.setFromEuler(euler.set(pitch * DEGREE, yaw * side * DEGREE, roll * side * DEGREE, 'YXZ'));
    if (pose.space === 'world') {
      // the hand comes from your side of the thing, so it turns with you
      goal.turn.copy(frame.bodyTurn).multiply(q);
      const contact = pose.contact === 'finger' ? FINGERTIP : PALM;
      v.copy(contact);
      v.x *= side;
      goal.at.copy(pose.point).sub(v.applyQuaternion(goal.turn));
      const reach = v.copy(goal.at).sub(frame.shoulder(side));
      if (reach.length() > ARM_REACH) goal.at.copy(frame.shoulder(side)).add(reach.setLength(ARM_REACH));
      frame.toEyes(goal);
      return;
    }
    goal.at.set(pose.at[0] * side, pose.at[1], pose.at[2]);
    goal.turn.copy(q);
    if (pose.space === 'body') {
      const swing = pose === HOLDS.hang ? frame.swing * side : 0;
      goal.at.z += swing * 0.16;
      goal.at.y += Math.abs(swing) * 0.025;
      frame.bodyToEyes(goal);
    }
  }

  update(dt, frame) {
    this.k = Math.min(1, this.k + dt / this.time);
    this.aim(frame);
    const e = smooth(0, 1, this.k),
      arc = Math.sin(Math.PI * e) * 0.03;
    this.at.lerpVectors(this.from.at, this.goal.at, e);
    this.at.y -= arc;
    this.turn.slerpQuaternions(this.from.turn, this.goal.turn, e);
    // held hands lag a little behind a quick look
    const held = this.pose.space === 'eye' ? 1 : 0;
    this.sway.x = damp(this.sway.x, held * frame.lookSpeed.x * 0.012, 9, dt);
    this.sway.y = damp(this.sway.y, held * (frame.lookSpeed.y * 0.012 + frame.bob), 9, dt);
    this.place(frame);
    this.bend(dt);
  }

  place({ eyes, elbow: elbowAt, rootInverse, stretch }) {
    v.copy(this.at).add(this.sway).applyMatrix4(eyes);
    elbowAt(this.side, v, elbow);
    q.setFromRotationMatrix(eyes).multiply(this.turn);
    along.subVectors(v, elbow).normalize();
    // the forearm rolls half as far as the hand does
    up.set(0, 1, 0).applyQuaternion(q);
    up.addScaledVector(Y, 0.6).addScaledVector(along, -up.dot(along)).normalize();
    across.crossVectors(up, along).normalize();
    up.crossVectors(along, across);
    q2.setFromRotationMatrix(m.makeBasis(across, up, along));
    // a hand far from the eyes would show the open end of the sleeve
    const far = this.pose.space === 'eye' ? (this.at.length() - ARM.near) / FOREARM : 0,
      long = 1 + Math.max(LONGER * stretch, Math.min(ARM.most, Math.max(0, far))),
      { fore, hand } = this;
    fore.scale.z = long;
    fore.position
      .copy(v)
      .addScaledVector(along, -FOREARM * long)
      .applyMatrix4(rootInverse);
    // the hand keeps its shape at the end of the longer sleeve
    v.copy(hand.position);
    v.z *= long;
    hand.matrix.compose(v, hand.quaternion.copy(q2).invert().multiply(q), hand.scale).premultiply(m.makeScale(1, 1, 1 / long));
    fore.quaternion.setFromRotationMatrix(rootInverse).multiply(q2);
  }

  bend(dt) {
    const want = FINGERS[this.pose.fingers],
      now = this.fingers,
      k = dt > 0 ? 1 - Math.exp(-dt * 9) : 1;
    for (const key of [...DIGITS, 'across', 'spread']) {
      now[key] = Array.isArray(want[key])
        ? want[key].map((w, i) => now[key][i] + (w - now[key][i]) * k)
        : now[key] + (want[key] - now[key]) * k;
    }
    this.digits.forEach((chain, i) => {
      const name = DIGITS[i],
        axis = this.axes[i];
      chain.forEach((bone, j) => bone.quaternion.setFromAxisAngle(axis, now[name][j] * DEGREE));
      if (name === 'thumb') chain[0].quaternion.premultiply(q.setFromAxisAngle(Z, now.across * this.side * DEGREE));
      else chain[0].quaternion.premultiply(q.setFromAxisAngle(across.set(1, 0, 0), -now.spread * FAN[name] * DEGREE));
    });
  }
}

/** Both hands. They hang at your sides until something asks for them. */
export function createHands(bones) {
  const arms = { left: new Arm(bones, 1), right: new Arm(bones, -1) };
  const each = (fn) => Object.values(arms).forEach(fn);
  return {
    left: arms.left,
    right: arms.right,
    /** which: 'left', 'right' or 'both'. pose: a name in HOLDS or a pose of your own. */
    to(which, pose, time) {
      const goal = typeof pose === 'string' ? HOLDS[pose] : pose;
      if (which === 'both') each((arm) => arm.to(goal, time));
      else arms[which].to(goal, time);
    },
    /** A pose in front of the eyes, given by what the palm touches: call at(x, y, z), seen from the eyes, whenever that moves. */
    contact(which, { fingers, turn }) {
      const { side } = arms[which],
        pose = { space: 'eye', at: [0, 0, 0], turn, fingers };
      const [pitch, yaw, roll] = turn,
        lean = new THREE.Quaternion();
      lean.setFromEuler(euler.set(pitch * DEGREE, yaw * side * DEGREE, roll * side * DEGREE, 'YXZ'));
      const offset = new THREE.Vector3(-0.024 * side, 0, 0.085).applyQuaternion(lean);
      return {
        pose,
        at(x, y, z) {
          pose.at[0] = (x - offset.x) * side;
          pose.at[1] = y - offset.y;
          pose.at[2] = z - offset.z;
        },
      };
    },
    rest(time = 0.6) {
      each((arm) => arm.to(HOLDS.hang, time));
    },
    /** Reaches for a point in the world. contact: 'palm' or 'finger'. turn as in poses.js. */
    reach(which, point, { fingers = 'soft', contact = 'palm', turn = [20, 0, 62], time = 0.55 } = {}) {
      arms[which].to({ space: 'world', point: point.clone(), contact, turn, fingers }, time);
    },
    update(dt, frame) {
      each((arm) => arm.update(dt, frame));
    },
  };
}
