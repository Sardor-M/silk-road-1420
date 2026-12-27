import * as THREE from 'three/webgpu';
import { X, Y, Z, clamp } from './math.js';

const a = new THREE.Vector3(),
  f = new THREE.Vector3(),
  e = new THREE.Vector3(),
  roll = new THREE.Quaternion(),
  bend = new THREE.Quaternion();
const angle = (y, z) => Math.atan2(z, -y); // 0 straight down, positive forward

const FOLD = {
  front: [
    [0.205, 0.25, 0.3],
    [0.195, 0.075, 0.745],
    [0.215, 0.08, 0.33],
  ],
  hind: [
    [0.27, 0.34, -0.51],
    [0.25, 0.085, -0.9],
    [0.27, 0.08, -0.45],
  ],
};

/** One leg: shoulder or hip, elbow or stifle, knee or hock, and the foot. */
export class Leg {
  constructor(sk, kind, side) {
    const names = kind === 'f' ? ['Up', 'Elbow', 'Knee', 'Foot'] : ['Up', 'Stifle', 'Hock', 'Foot'];
    this.sk = sk;
    this.front = kind === 'f';
    this.side = side === 'L' ? 1 : -1;
    this.names = names.map((n) => kind + n + side);
    const [A, E, K, F] = this.names.map((n) => sk.rest[n]);
    this.restX = Math.atan2(F.x - A.x, A.y - F.y);
    this.restSwing = angle(F.y - A.y, F.z - A.z);
    this.upper = new THREE.Vector3().subVectors(E, A);
    this.l1 = Math.hypot(K.y - E.y, K.z - E.z);
    this.l2 = Math.hypot(F.y - K.y, F.z - K.z);
    this.r1 = angle(K.y - E.y, K.z - E.z);
    this.r2 = angle(F.y - K.y, F.z - K.z);
    this.ankle = F.y;
    this.dx = F.x - A.x;
    this.toe = 0.14; // from the ankle to the ball of the foot
    this.offset = { ox: F.x, oz: F.z, front: this.front, side: this.side };
    this.glide = this.front ? 0.24 : 0.12;
    this.miss = 0; // how far the foot is from where it should be
  }

  /** target: sole under the ankle, model space. pitch > 0 lifts the heel, yaw turns the toes. */
  reach(target, pitch, yaw) {
    const sk = this.sk,
      [up, elbow, knee, foot] = this.names,
      joint = sk.bones[up].position;
    joint.copy(sk.local[up]);
    sk.solve(up);
    const A = sk.at[up],
      c = Math.cos(pitch),
      s = Math.sin(pitch);
    const ahead = this.toe + this.ankle * s - this.toe * c; // the heel lifts around the ball of the foot
    f.set(target.x + ahead * Math.sin(yaw), target.y + this.ankle * c + this.toe * s, target.z + ahead * Math.cos(yaw));
    // lean the whole leg sideways, then work in its own plane
    a.subVectors(f, A);
    const lean = Math.atan2(a.x, -a.y) - this.restX;
    roll.setFromAxisAngle(Z, lean);
    a.applyQuaternion(bend.copy(roll).invert());
    const swing = angle(a.y, a.z) - this.restSwing;
    // the shoulder blade glides along the ribs, and the hip a little, which lengthens the step
    const glide = clamp(swing * this.glide, -this.glide * 0.55, this.glide * 0.55),
      dip = -Math.abs(glide) * 0.28;
    joint.z += glide;
    joint.y += dip;
    sk.solve(up);
    a.z -= glide;
    a.y -= dip;
    const max = this.l1 + this.l2 - 0.0015;
    let share = this.front ? 0.5 : 0.46,
      th = 0,
      d = 0;
    const lift = clamp((max - Math.hypot(a.y, a.z) + 0.3) * 0.5, 0, 0.25);
    for (let i = 0; i < 9; i++) {
      th = swing * share + (this.front ? 1 : 0.9) * Math.max(0, lift - 0.05) * 0.5;
      e.copy(this.upper).applyAxisAngle(X, -th);
      d = Math.hypot(a.y - e.y, a.z - e.z);
      if (d <= max) break;
      share += 0.16;
    }
    this.miss = Math.max(0, d - max);
    d = Math.min(d, max);
    const base = angle(a.y - e.y, a.z - e.z);
    const k1 = Math.acos(clamp((this.l1 * this.l1 + d * d - this.l2 * this.l2) / (2 * this.l1 * d), -1, 1));
    const k2 = Math.acos(clamp((this.l2 * this.l2 + d * d - this.l1 * this.l1) / (2 * this.l2 * d), -1, 1));
    const dir = this.front ? 1 : -1; // knees point forward, hocks point back
    const turn = (name, th_) => sk.face(name, bend.setFromAxisAngle(X, -th_).premultiply(roll));
    turn(up, th);
    turn(elbow, base + dir * k1 - this.r1);
    turn(knee, base - dir * k2 - this.r2);
    sk.face(foot, bend.setFromAxisAngle(X, pitch).premultiply(roll.setFromAxisAngle(Y, yaw)));
  }

  /** Folds the leg under a camel that lies down. FOLD holds the joints' places, left side, model space. */
  fold() {
    const sk = this.sk,
      [up, elbow, knee, foot] = this.names,
      places = FOLD[this.front ? 'front' : 'hind'];
    sk.bones[up].position.copy(sk.local[up]);
    sk.solve(up);
    [
      [up, elbow],
      [elbow, knee],
      [knee, foot],
    ].forEach(([bone, next], i) => {
      f.fromArray(places[i]);
      f.x *= this.side;
      a.copy(sk.local[next]).normalize();
      sk.face(bone, bend.setFromUnitVectors(a, f.sub(sk.at[bone]).normalize()));
      sk.solve(next);
    });
    sk.face(foot, bend.setFromAxisAngle(X, this.front ? 2.75 : 0)); // forefeet turn their soles up
  }
}
