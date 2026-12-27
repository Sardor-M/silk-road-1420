import { TAU, clamp, damp, random, smooth } from './math.js';

/** Small living habits: chewing, blinking, ear flicks, glances, tail swishes, shifting weight. */
export class Moods {
  constructor(calm = 1) {
    this.calm = calm;
    this.t = random(0, 30);
    this.yaw = this.nod = this.tilt = this.shift = this.jaw = this.chew = this.tail = this.tailTip = 0;
    this.lid = 0.5;
    this.ears = { L: 0, R: 0 };
    this.flick = { L: 9, R: 9 };
    this.look = { yaw: 0, nod: 0, tilt: 0, until: 2 };
    this.weight = { side: 0.4, until: 4 };
    this.watch = null; // a direction to keep looking in, or null for glances of its own
    this.next = { blink: 2, earL: 1.5, earR: 3, tail: 3, chew: 4 };
    this.blink = this.swish = 9;
    this.chewing = true;
  }

  update(dt, speed) {
    this.t += dt;
    const t = this.t,
      n = this.next,
      idle = 1 - smooth(0.2, 1.2, speed);
    if (t > this.look.until) {
      const far = Math.random() < 0.55;
      this.look = {
        yaw: far ? random(-0.95, 0.95) : random(-0.2, 0.2),
        nod: random(-0.1, 0.16),
        tilt: random(-0.1, 0.1),
        until: t + random(2.5, 6.5) * this.calm,
      };
    }
    this.yaw = damp(this.yaw, this.watch ?? this.look.yaw, 1.7, dt);
    this.nod = damp(this.nod, this.look.nod * idle, 1.4, dt);
    this.tilt = damp(this.tilt, this.look.tilt, 1.6, dt);
    if (t > this.weight.until) this.weight = { side: -Math.sign(this.weight.side) * random(0.5, 1), until: t + random(5, 11) };
    this.shift = damp(this.shift, this.weight.side, 1.1, dt);

    // the lower jaw grinds sideways, in bouts
    if (t > n.chew) {
      this.chewing = !this.chewing;
      n.chew = t + (this.chewing ? random(6, 14) : random(2, 6));
    }
    this.grind = damp(this.grind ?? 0, this.chewing ? 1 : 0, 2, dt);
    const c = t * TAU * 1.15;
    this.jaw = this.grind * (0.045 + 0.045 * Math.sin(c));
    this.chew = this.grind * 0.075 * Math.cos(c);

    // heavy lids, slow blinks
    if (t > n.blink) {
      this.blink = 0;
      n.blink = t + random(2.2, 6.5);
    }
    this.blink += dt;
    const open = this.blink < 0.55 ? 1 - Math.sin(Math.PI * clamp(this.blink / 0.55, 0, 1)) : 1;
    this.lid = 0.5 * open + 0.02 * Math.sin(t * 0.3);

    for (const k of ['L', 'R']) {
      if (t > n[`ear${k}`]) {
        this.flick[k] = 0;
        n[`ear${k}`] = t + random(1.5, 7);
      }
      const f = (this.flick[k] += dt);
      this.ears[k] = damp(
        this.ears[k],
        f < 0.45 ? Math.sin((f / 0.45) * Math.PI * 3) * (1 - f / 0.45) : 0.12 * Math.sin(t * 0.4 + (k === 'L' ? 0 : 2)),
        26,
        dt,
      );
    }
    if (t > n.tail) {
      this.swish = 0;
      n.tail = t + random(3, 9);
    }
    this.swish += dt;
    const w = this.swish < 1.8 ? Math.sin((this.swish / 1.8) * Math.PI * 4) * (1 - this.swish / 1.8) : 0;
    this.tail = damp(this.tail, w, 12, dt);
    this.tailTip = damp(this.tailTip, w, 5, dt);
  }
}
