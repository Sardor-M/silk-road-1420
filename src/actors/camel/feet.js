import { clamp, fract, line, smooth, wrapAngle } from './math.js';

/** How the stride changes with speed (m/s): its length, the share of it each foot spends in the air, and the lift. */
const STRIDE = line([
  [0, 0.85],
  [0.5, 1.15],
  [1.9, 1.88],
  [3.5, 2.75],
  [5.2, 3.55],
]);
const AIR = line([
  [0, 0.24],
  [0.5, 0.3],
  [1.9, 0.42],
  [3.5, 0.56],
  [5.2, 0.655],
]);
const LIFT = line([
  [0, 0.06],
  [0.5, 0.09],
  [1.9, 0.15],
  [5.2, 0.3],
]);
/** Camels pace: both legs of one side go together. At a walk the front foot leaves a little after the hind one. */
const LAG = line([
  [0, 0.16],
  [1.9, 0.12],
  [3.5, 0.05],
  [5.2, 0.03],
]);
/** Feet land nearer under the body than they leave it. */
const BACKSET = 0.055;
/** The furthest a foot is set down in front of its place under the body. */
const AHEAD = 0.45;
const TURN_ARM = 0.8; // metres a foot travels per radian when turning on the spot

/**
 * Decides where each foot stands. A planted foot keeps its place in the world exactly;
 * only a foot in the air moves. The phase runs on distance covered, never on time.
 */
export class Feet {
  constructor(offsets, heightAt, onStep) {
    this.heightAt = heightAt;
    this.onStep = onStep;
    this.phase = 0.96;
    this.still = 0;
    this.effort = 0;
    this.list = offsets.map((o) => ({
      ...o,
      x: 0,
      y: 0,
      z: 0,
      fromX: 0,
      fromZ: 0,
      fromPitch: 0,
      yaw: 0,
      fromYaw: 0,
      air: false,
      s: 0,
      slow: 0,
      lift: 0,
      last: 0,
      pitch: 0,
      ahead: 0,
    }));
  }

  home(f, b, out) {
    const s = Math.sin(b.heading),
      c = Math.cos(b.heading);
    out.x = b.x + f.ox * c + f.oz * s;
    out.z = b.z - f.ox * s + f.oz * c;
    return out;
  }

  place(b) {
    for (const f of this.list) {
      this.home(f, b, f);
      f.yaw = b.heading;
      f.y = this.heightAt(f.x, f.z);
      f.air = false;
      f.lift = f.pitch = 0;
      f.last = this.cycle(f, 0);
    }
  }

  cycle(f, speed) {
    return fract(this.phase + (f.side > 0 ? 0 : 0.5) + (f.front ? -LAG(speed) : 0));
  }

  /** b: { x, z, heading, speed, turn }, moved and turned: this frame's travel. */
  update(dt, b, moved, turned) {
    const speed = Math.abs(b.speed),
      effort = speed + Math.abs(b.turn) * TURN_ARM;
    this.effort = effort;
    const air = AIR(effort),
      travel = Math.abs(moved) + Math.abs(turned) * TURN_ARM;
    const dir = Math.sign(b.speed || 1);
    // short quick steps when turning, and when going backwards
    const stride = STRIDE(effort) * (effort > 0.01 ? (speed + 0.62 * (effort - speed)) / effort : 1) * (dir > 0 ? 1 : 0.66);
    const dPhase = travel / stride;
    this.phase += dPhase;
    const cycleTime = effort > 0.05 ? stride / effort : 1.4;
    const stand = Math.min(1.1, cycleTime * (1 - air));
    this.still = effort < 0.06 ? this.still + dt : 0;

    const goal = (this._goal ??= {}),
      home = (this._home ??= {}),
      later = (this._later ??= {});
    const reach = Math.min(0.66, (stride * (1 - air)) / 2 + BACKSET + 0.1); // no leg goes further back than this
    let flying = 0;
    for (const f of this.list) {
      const now = this.cycle(f, effort),
        due = now < f.last && now < air && dPhase > 0;
      f.last = now;
      this.home(f, b, home);
      const s = Math.sin(b.heading),
        c = Math.cos(b.heading);
      f.ahead = (f.x - home.x) * s + (f.z - home.z) * c;
      const behind = -f.ahead * dir,
        off = Math.hypot(f.x - home.x, f.z - home.z);
      const late = effort > 0.06 && off > reach && (behind > 0 || off > 0.8);
      if (!f.air && ((due && (behind > -0.12 || speed < 0.3)) || late)) this.raise(f, 0);
      if (f.air) {
        // a stride already begun is always finished, even if the camel stops
        const rate = f.slow ? dt / f.slow : Math.max(dPhase / air, dt / 0.62);
        f.s = Math.min(1, f.s + rate);
        const left = (1 - f.s) * (f.slow || Math.min(0.62, cycleTime * air)),
          mid = f.slow ? 0 : left + stand / 2,
          back = f.slow ? 0 : (dir > 0 ? BACKSET : 0.17) * Math.min(1, speed);
        later.heading = b.heading + b.turn * mid;
        const h = b.heading + b.turn * mid * 0.5;
        later.x = b.x + Math.sin(h) * (b.speed * mid - back);
        later.z = b.z + Math.cos(h) * (b.speed * mid - back);
        this.home(f, later, goal);
        const k = f.s * f.s * (3 - 2 * f.s);
        f.x = f.fromX + (goal.x - f.fromX) * k;
        f.z = f.fromZ + (goal.z - f.fromZ) * k;
        const over = Math.max(0, (f.x - home.x) * s + (f.z - home.z) * c - AHEAD); // while speeding up the aim runs ahead of the leg
        f.x -= over * s;
        f.z -= over * c;
        f.yaw = f.fromYaw + wrapAngle(later.heading - f.fromYaw) * k;
        const up = f.slow ? 0.05 : LIFT(effort) * (f.front ? 1.1 : 0.85);
        f.lift = up * Math.sin(Math.PI * Math.pow(f.s, 0.85));
        f.y = this.heightAt(f.x, f.z) + f.lift;
        // the foot trails toe-down, then flattens before it lands
        const trail = Math.min(1.05, 0.25 + effort * 0.26) * (f.slow ? 0.4 : 1);
        f.pitch =
          f.fromPitch * (1 - smooth(0, 0.35, f.s)) +
          trail * Math.sin(Math.PI * Math.min(1, f.s * 1.25)) -
          0.12 * smooth(0.7, 0.92, f.s) * (1 - smooth(0.92, 1, f.s));
        if (f.s >= 1) {
          f.air = false;
          f.lift = 0;
          f.pitch = 0;
          f.y = this.heightAt(f.x, f.z);
          this.onStep?.({ x: f.x, z: f.z, speed, heading: b.heading });
        } else flying++;
      } else {
        // heel peels off as the leg falls behind
        f.pitch = smooth(0.12, 0.7, -f.ahead) * 0.85;
      }
    }
    // standing: shuffle stray feet home, one at a time
    if (this.still > 0.2 && !flying) {
      let worst = null,
        far = 0.07;
      for (const f of this.list) {
        this.home(f, b, home);
        const d = Math.hypot(f.x - home.x, f.z - home.z);
        if (d > far) {
          far = d;
          worst = f;
        }
      }
      if (worst) this.raise(worst, clamp(0.35 + far * 0.5, 0.35, 0.6));
      else this.phase = 0.985; // the next departure starts at once
    }
    if (this.still > 0.2) for (const f of this.list) f.last = this.cycle(f, 0);
  }

  raise(f, slow) {
    f.air = true;
    f.s = 0;
    f.slow = slow;
    f.fromX = f.x;
    f.fromZ = f.z;
    f.fromPitch = f.pitch;
    f.fromYaw = f.yaw;
  }
}
