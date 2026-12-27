import * as THREE from 'three/webgpu';
import { X, Y, Z, Spring, clamp, damp, smooth } from './math.js';

const q = new THREE.Quaternion(),
  r = new THREE.Quaternion();
const a = new THREE.Vector3(),
  b = new THREE.Vector3(),
  c = new THREE.Vector3(),
  pole = new THREE.Vector3();
const m0 = new THREE.Matrix4(),
  m1 = new THREE.Matrix4(),
  ex = new THREE.Vector3(),
  ey = new THREE.Vector3();

/** Rotation that carries one pair of directions (main, helper) onto another. */
function align(out, fromMain, fromHelp, toMain, toHelp) {
  const basis = (m, main, help) => {
    ex.copy(main).normalize();
    ey.crossVectors(help, ex).normalize();
    return m.makeBasis(ex, ey, c.crossVectors(ex, ey));
  };
  basis(m0, fromMain, fromHelp);
  basis(m1, toMain, toHelp);
  return out.setFromRotationMatrix(m1.multiply(m0.transpose()));
}

/** Where the hands are held, model space, left side. In the saddle view they are raised into the picture. */
const HOLD = { behind: [0.115, 2.235, 0.175], saddle: [0.165, 2.5, 0.4] };
const NARROW = 0.106; // on an upright phone the hands move together, or they would leave the picture
/** Pitch, yaw and roll of the left hand in the saddle view, in degrees: half turned over, as reins are held. */
const GRIP = [6, -12, 60];
const DEGREE = Math.PI / 180,
  euler = new THREE.Euler();
const EYE = [0, 2.8, -0.2];
/** With nobody in the saddle the reins lie over its front. */
const LAID = [0.07, 2.02, 0.1];
const TAKE_UP = 1.1; // seconds from sitting down to holding the reins ready

/** The rider: sways a beat behind the camel, holds the reins, and carries the camera seat. */
export class Passenger {
  constructor(walker, seat) {
    this.walker = walker;
    this.sk = walker.sk;
    this.seat = seat;
    this.view = 'saddle';
    this.k = 0;
    this.empty = false;
    this.taken = 1;
    this.lag = [new Spring(1.1, 0.45), new Spring(1.3, 0.5)];
    this.eye = new THREE.Vector3(...EYE);
    this.steer = 0;
    this.nod = 0;
    this.hands = { L: new THREE.Vector3(), R: new THREE.Vector3() };
    /** Where the traveller's own hands belong in the saddle view: wrist and turn in the camel's space. */
    this.holds = {
      L: { at: new THREE.Vector3(), turn: new THREE.Quaternion() },
      R: { at: new THREE.Vector3(), turn: new THREE.Quaternion() },
    };
  }

  update(dt, turn, aspect = 1.6) {
    const { sk, walker: w } = this,
      bones = sk.bones,
      m = w.motion;
    this.k = damp(this.k, this.view === 'saddle' ? 0 : 1, 9, dt);
    const roll = this.lag[0].step(-m.roll * 0.75, dt),
      pitch = this.lag[1].step(-m.pitch * 0.6 + clamp(w.accel, -3, 3) * 0.03, dt);
    const ease = 0.1 * smooth(2.4, 5, w.go);
    this.steer = damp(this.steer, turn, 5, dt);
    this.taken = this.empty ? 0 : Math.min(1, this.taken + dt / TAKE_UP);
    const set = (name, x, y, z) => {
      bones[name].quaternion.setFromAxisAngle(Y, y).multiply(q.setFromAxisAngle(X, x)).multiply(q.setFromAxisAngle(Z, z));
      sk.solve(name);
    };
    set('hips', pitch * 0.3, 0, roll * 0.3);
    set('waist', pitch * 0.5 + ease + 0.04, this.steer * 0.06, roll * 0.6);
    set('ribs', pitch * 0.3 + ease * 0.4, this.steer * 0.1, roll * 0.5);
    set('skull', -pitch * 0.6 - ease - 0.03, this.steer * 0.3 + w.moods.yaw * 0.12, -roll * 0.6);

    for (const [side, s] of [
      ['L', 1],
      ['R', -1],
    ]) {
      const from = HOLD.saddle,
        to = HOLD.behind,
        k = this.k,
        hand = this.hands[side];
      const apart = NARROW + (from[0] - NARROW) * smooth(0.45, 1.3, aspect);
      hand.set(s * (apart + (to[0] - apart) * k), from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k);
      // the hand on the inside of a turn draws back
      const pull = clamp(this.steer * s, -1, 1);
      hand.z -= pull * 0.05;
      hand.y += pull * 0.018 + m.y * 0.4;
      hand.x += m.x * 0.6 + this.steer * 0.012;
      hand.y += 0.006 * Math.sin(w.t * 1.1 + s);
      const lying = 1 - smooth(0.4, 1, this.taken);
      if (lying > 0) hand.lerp(a.set(s * LAID[0], LAID[1], LAID[2]), lying);
      if (w.lie > 0) sk.carry('saddle', hand, hand);
      this.hold(side, s, hand, pull);
      this.arm(side, s, hand);
    }
    // the eye follows the seat, much more softly than the body does
    a.set(EYE[0] + m.x * 0.7 - m.roll * 0.3, EYE[1] + m.y * 0.75, EYE[2]);
    if (w.lie > 0) sk.carry('saddle', a, a);
    this.eye.lerp(a, dt > 0 ? 1 - Math.exp(-dt * 12) : 1);
    this.seat.position.copy(this.eye);
    this.seat.rotation.set(0, 0, m.roll * 0.2);
  }

  /** The wrist gives with every step, and turns with the hand that draws back. */
  hold(side, s, hand, pull) {
    const { at, turn } = this.holds[side],
      { sk, walker: w } = this;
    const give = w.motion.y * 130 + 1.2 * Math.sin(w.t * 0.9 + s);
    const [pitch, yaw, roll] = GRIP;
    euler.set((pitch + give - pull * 7) * DEGREE, (yaw + pull * 9) * s * DEGREE, (roll - pull * 8) * s * DEGREE, 'YXZ');
    at.copy(hand);
    turn.setFromEuler(euler);
    if (w.lie > 0) turn.premultiply(sk.turn.saddle);
  }

  arm(side, s, hand) {
    const sk = this.sk,
      up = `arm${side}`,
      fore = `fore${side}`,
      end = `hand${side}`;
    sk.solve(up);
    const A = sk.at[up],
      l1 = sk.local[fore].length(),
      l2 = sk.local[end].length();
    a.subVectors(hand, A);
    const d = Math.min(a.length(), l1 + l2 - 0.002);
    a.normalize();
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d),
      out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    pole.set(s * 0.55, -1, -0.25);
    pole.addScaledVector(a, -pole.dot(a)).normalize();
    const elbow = b.copy(A).addScaledVector(a, along).addScaledVector(pole, out);
    const upDir = new THREE.Vector3().subVectors(elbow, A),
      foreDir = new THREE.Vector3().subVectors(hand, elbow),
      help = pole.clone();
    const restHelp = c.set(s * 0.55, -1, -0.25).clone();
    sk.face(up, align(r, sk.local[fore], restHelp, upDir, help));
    sk.face(fore, align(r, sk.local[end], restHelp, foreDir, help));
    // fists stay level, thumbs up, turned a little inward
    sk.face(end, align(r, sk.local[end], Y, foreDir.set(-s * 0.22, 0.02 + 0.25 * this.k, 1), Y));
  }
}
