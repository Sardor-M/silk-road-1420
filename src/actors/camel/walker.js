import * as THREE from 'three/webgpu';
import { Skeleton } from './skeleton.js';
import { Feet } from './feet.js';
import { Leg } from './leg.js';
import { Kneel } from './kneel.js';
import { Moods } from './moods.js';
import { TAU, X, Y, Z, Spring, clamp, damp, fract, line, smooth, wrapAngle } from './math.js';

const ROLL = line([
  [0, 0],
  [0.5, 0.02],
  [1.9, 0.04],
  [5.2, 0.055],
]);
const SWAY = line([
  [0, 0],
  [0.5, 0.02],
  [1.9, 0.034],
  [5.2, 0.042],
]);
const BOB = line([
  [0, 0],
  [1.9, 0.02],
  [3.0, 0.006],
  [5.2, -0.046],
]); // a walk vaults over the standing legs, a run bounces off them
const DROP = line([
  [0, 0],
  [0.6, 0.042],
  [1.9, 0.05],
  [5.2, 0.085],
]);
const LIE = 0.81; // how far the trunk comes down when the camel lies
const NECKS = ['neck1', 'neck2', 'neck3', 'neck4', 'neck5'];
const FORWARD = [0.3, 0.24, 0.18, 0.14, 0.14]; // how a nod is shared along the neck

const q = new THREE.Quaternion(),
  r = new THREE.Quaternion(),
  v = new THREE.Vector3();
const turnXYZ = (out, x, y, z) => out.setFromAxisAngle(Y, y).multiply(q.setFromAxisAngle(X, x)).multiply(q.setFromAxisAngle(Z, z));

/** A camel that walks. Give it a place, heading and speed every frame; everything else follows. */
export class Walker {
  /** @param root object whose children are the bones; it is moved to the camel's place */
  constructor(root, { heightAt, onStep, size = 1, calm = 1 }) {
    this.root = root;
    this.size = size;
    this.heightAt = heightAt;
    this.sk = new Skeleton(root);
    this.legs = ['L', 'R'].flatMap((s) => [new Leg(this.sk, 'h', s), new Leg(this.sk, 'f', s)]);
    this.feet = new Feet(
      this.legs.map((l) => ({ ...l.offset, ox: l.offset.ox * size, oz: l.offset.oz * size })),
      heightAt,
      onStep,
    );
    this.moods = new Moods(calm);
    this.kneel = new Kneel(this, LIE);
    this.go = 0;
    this.prev = null;
    this.bend = 0;
    this.gazeYaw = 0;
    this.lean = 0;
    this.accel = 0;
    this.lastSpeed = 0;
    this.t = Math.random() * 50;
    this.sink = 0;
    this.springs = {
      humpF: [new Spring(2.6, 0.2), new Spring(2.4, 0.18)],
      humpR: [new Spring(2.4, 0.2), new Spring(2.2, 0.18)],
      bagL: [new Spring(1.3, 0.16), new Spring(1.5, 0.18)],
      bagR: [new Spring(1.25, 0.16), new Spring(1.45, 0.18)],
      bell: [new Spring(1.15, 0.05), new Spring(1.05, 0.05)],
      fringe: [new Spring(1.8, 0.14), new Spring(1.7, 0.14)],
      breast: [new Spring(1.7, 0.12), new Spring(1.6, 0.12)],
      mane: [new Spring(1.3, 0.16), new Spring(1.2, 0.16)],
      beard: [new Spring(1.6, 0.18), new Spring(1.5, 0.18)],
      tail: [new Spring(0.9, 0.25), new Spring(0.8, 0.22)],
    };
    this.motion = { x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0 };
  }

  /** state: { position, heading, speed, turn, lie? } where lie runs from 0, standing, to 1, lying on folded legs */
  update(state, dt) {
    const { position: p, heading, turn = 0 } = state,
      prev = this.prev,
      size = this.size;
    this.t += dt;
    if (!prev || Math.hypot(p.x - prev.x, p.z - prev.z) > 1.5) {
      this.prev = { x: p.x, z: p.z, heading };
      this.feet.place({ x: p.x, z: p.z, heading });
    }
    const moved = (p.x - this.prev.x) * Math.sin(heading) + (p.z - this.prev.z) * Math.cos(heading),
      turned = wrapAngle(heading - this.prev.heading);
    this.prev.x = p.x;
    this.prev.z = p.z;
    this.prev.heading = heading;
    const speed = dt > 0 ? damp(this.lastSpeed, moved / dt, 14, dt) : this.lastSpeed;
    if (dt > 0) this.accel = damp(this.accel, (speed - this.lastSpeed) / dt, 6, dt);
    this.lastSpeed = speed;
    this.feet.update(dt, { x: p.x, z: p.z, heading, speed: state.speed, turn }, moved, turned);

    this.root.position.copy(p);
    this.root.rotation.set(0, heading, 0);
    this.root.scale.setScalar(size);
    this.go = damp(this.go, this.feet.effort, 5, dt);
    this.lie = state.lie ?? 0;
    if (this.lie > 0) this.kneel.pose(this.lie);
    else {
      this.kneel.end();
      this.moveTrunk(dt, turn, heading);
      this.moveLegs(p, heading);
    }
    this.moveHead(dt, turn);
    this.moveLoose(dt);
  }

  /** Lies still on folded legs. place: { position, heading } */
  sit(place, dt) {
    const { sk, moods } = this,
      b = sk.bones,
      m = this.motion;
    this.t += dt;
    this.root.position.copy(place.position);
    this.root.rotation.set(0, place.heading, 0);
    this.root.scale.setScalar(this.size);
    m.roll = moods.shift * 0.018;
    m.pitch = 0.015;
    m.y = 0.004 * Math.sin(this.t * 1.1);
    b.spine.position.copy(sk.local.spine).add(v.set(0, m.y - LIE, 0));
    turnXYZ(b.spine.quaternion, m.pitch, 0, m.roll);
    sk.solve('root', 'spine', 'pelvis', 'chest', 'saddle');
    this.legs.forEach((leg) => leg.fold());
    this.moveHead(dt, 0);
    this.moveLoose(dt);
  }

  moveTrunk(dt, turn, heading) {
    const { sk, go, feet } = this,
      b = sk.bones,
      s = Math.sin(this.t * 0.55),
      idle = 1 - smooth(0.1, 0.8, go);
    // 0 when the left legs carry the weight best, half a turn later the right ones do
    const beat = (fract(feet.phase) - 0.69) * TAU,
      side = Math.cos(beat),
      twice = Math.cos(beat * 2);
    const shift = this.moods.shift * idle;
    const roll = ROLL(go) * Math.cos(beat - 0.35) + shift * 0.028;
    const x = SWAY(go) * side + shift * 0.045;
    // sink a little when a leg would otherwise be stretched, or stands in a dip
    const dip = Math.max(0, ...feet.list.map((f) => (f.air ? 0 : this.root.position.y - f.y)));
    this.sink = damp(this.sink, Math.min(0.14, Math.max(...this.legs.map((l) => l.miss)) * 2.2 + (dip * 0.9) / this.size), 14, dt);
    const y = BOB(go) * twice - DROP(go) - this.sink - Math.abs(shift) * 0.008 + 0.003 * s * idle;
    // follow the slope of the ground between front and hind feet
    const g = (oz) => this.heightAt(this.root.position.x + Math.sin(heading) * oz, this.root.position.z + Math.cos(heading) * oz);
    this.slope = damp(this.slope ?? 0, Math.atan2(g(0.45) - g(-0.85), 1.3), 6, dt);
    const pitch = -this.slope * 0.8 + 0.012 * Math.sin(beat * 2 + 0.7) * smooth(0.3, 1.9, go) - clamp(this.accel, -3, 3) * 0.01;
    this.bend = damp(this.bend, turn, 4, dt);
    this.lean = damp(this.lean, clamp(turn * this.lastSpeed, -4, 4) * 0.012, 4, dt);
    const m = this.motion;
    if (dt > 0) {
      const vx = (x - m.x) / dt,
        vy = (y - m.y) / dt;
      m.ax = damp(m.ax, (vx - m.vx) / dt, 30, dt);
      m.ay = damp(m.ay, (vy - m.vy) / dt, 30, dt);
      m.vx = vx;
      m.vy = vy;
    }
    m.x = x;
    m.y = y;
    m.roll = roll;
    m.pitch = pitch;

    b.spine.position.copy(sk.local.spine).add(v.set(x, y, 0));
    turnXYZ(b.spine.quaternion, pitch, 0, roll - this.lean);
    const twist = 0.03 * Math.sin(beat) * smooth(0.2, 1.9, go);
    turnXYZ(b.pelvis.quaternion, 0, -this.bend * 0.1 + twist, -roll * 0.25);
    turnXYZ(b.chest.quaternion, 0, this.bend * 0.1 - twist, -roll * 0.15);
    sk.solve('root', 'spine', 'pelvis', 'chest', 'saddle');
  }

  moveLegs(p, heading) {
    const s = Math.sin(heading),
      c = Math.cos(heading),
      k = 1 / this.size;
    this.legs.forEach((leg, i) => {
      const f = this.feet.list[i],
        dx = f.x - p.x,
        dz = f.z - p.z;
      v.set((dx * c - dz * s) * k, (f.y - p.y) * k, (dx * s + dz * c) * k);
      leg.reach(v, f.pitch - this.slope, wrapAngle(f.yaw - heading));
    });
  }

  moveHead(dt, turn) {
    const { sk, go, feet, moods, motion: m } = this,
      b = sk.bones;
    moods.update(dt, go);
    const run = smooth(2.4, 5, go),
      walk = smooth(0.2, 1.6, go) * (1 - 0.4 * run);
    // the neck swings against the body, twice a stride, and reaches forward in a run
    const beat = (fract(feet.phase) - 0.69) * TAU * 2;
    const nod =
      0.075 * walk * Math.sin(beat + 0.5) +
      0.1 * run * Math.sin(beat + 1.2) +
      0.3 * run +
      moods.nod +
      0.012 * Math.sin(this.t * 0.55) * (1 - walk);
    const wantYaw = clamp(turn * 0.62, -0.75, 0.75) + moods.yaw * (1 - 0.55 * walk);
    this.gazeYaw = damp(this.gazeYaw, wantYaw, 3.2, dt);
    NECKS.forEach((n, i) => {
      turnXYZ(b[n].quaternion, nod * FORWARD[i] - (i === 0 ? m.pitch : 0), this.gazeYaw * (0.12 + i * 0.035), i === 0 ? -m.roll * 0.7 : 0);
      sk.solve(n);
    });
    // the head stays level whatever the neck does
    turnXYZ(r, 0.05 + moods.tilt - 0.1 * run + 0.02 * walk * Math.sin(beat), this.gazeYaw * 1.05, -m.roll * 0.25 + this.gazeYaw * 0.06);
    sk.face('head', r);

    turnXYZ(b.jaw.quaternion, moods.jaw, moods.chew * 0.6, moods.chew);
    for (const [k, s] of [
      ['L', 1],
      ['R', -1],
    ]) {
      const ear = moods.ears[k],
        back = 0.75 * run;
      turnXYZ(b[`ear${k}`].quaternion, -back - ear * 0.5, s * (ear * 0.9 - back * 0.3), s * ear * 0.35);
      turnXYZ(b[`lid${k}`].quaternion, -moods.lid * 0.35, 0, s * moods.lid);
    }
    turnXYZ(b.tail1.quaternion, -0.35 * run, moods.tail * 0.35, moods.tail * 0.55);
  }

  moveLoose(dt) {
    const { sk, springs, motion: m } = this,
      b = sk.bones;
    const side = -m.ax * 9,
      up = m.ay * 9,
      back = this.accel * 6;
    const swing = (name, stiff, gain, level = 1) => {
      const [sx, sz] = springs[name];
      const x = sx.step(-m.pitch * level, dt, (up * 0.35 + back) * gain),
        z = sz.step(-m.roll * level, dt, side * gain);
      turnXYZ(b[name].quaternion, clamp(x, -stiff, stiff), 0, clamp(z, -stiff, stiff));
      return z;
    };
    swing('humpF', 0.16, 0.9, 0.5);
    swing('humpR', 0.16, 0.9, 0.5);
    swing('fringe', 0.4, 1);
    swing('breast', 0.4, 1);
    swing('mane', 0.35, 0.8);
    swing('beard', 0.3, 0.6);
    // bags can swing out but not into the ribs
    const [lx, lz] = springs.bagL,
      [rx, rz] = springs.bagR;
    turnXYZ(
      b.bagL.quaternion,
      clamp(lx.step(-m.pitch, dt, up * 0.4 + back), -0.2, 0.2),
      0,
      clamp(lz.step(-m.roll + 0.03, dt, side), -0.015, 0.3),
    );
    turnXYZ(
      b.bagR.quaternion,
      clamp(rx.step(-m.pitch, dt, up * 0.4 + back), -0.2, 0.2),
      0,
      clamp(rz.step(-m.roll - 0.03, dt, side), -0.3, 0.015),
    );
    const before = springs.bell[1].v;
    swing('bell', 0.6, 1.3);
    if (before * springs.bell[1].v < 0 && Math.abs(springs.bell[1].x + m.roll) > 0.06)
      this.onBell?.(Math.min(1, Math.abs(springs.bell[1].x + m.roll) / 0.35));
    const [tx, tz] = springs.tail;
    const ts = tz.step(-m.roll, dt, side),
      tp = tx.step(0, dt, up * 0.4);
    turnXYZ(b.tail2.quaternion, tp, 0, ts + this.moods.tailTip * 0.5);
    turnXYZ(b.tail3.quaternion, tp, 0, ts + this.moods.tailTip * 0.7);
  }
}
