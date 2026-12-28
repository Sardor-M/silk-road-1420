import { TAU, around, clamp, ease, headingOf, mix, smooth, turnTo } from './motion.js';

/**
 * walk and fly in metres a second, beat in wing beats a second, glide: share of the time with still wings.
 * wary: metres at which it walks off, and at which it flies. hop: moves in jumps. up: height of its rounds in the air.
 * neck: how far it is stretched ahead in flight.
 */
const KINDS = {
  pigeon: { walk: 0.32, fly: 9, beat: 6.5, glide: 0.25, wary: [3.6, 2.1], up: 6, step: 0.075 },
  sparrow: { walk: 0.5, fly: 8, beat: 13, glide: 0.3, wary: [3.4, 2.5], up: 3, step: 0.06, hop: true },
  myna: { walk: 0.42, fly: 9, beat: 7.5, glide: 0.15, wary: [3.8, 2.4], up: 5, step: 0.1 },
  hoopoe: { walk: 0.3, fly: 6.5, beat: 5.5, glide: 0.35, wary: [5, 3.6], up: 3, step: 0.06, crest: true },
  hen: { walk: 0.34, fly: 3, beat: 9, glide: 0, wary: [2.4, 0], up: 0.6, step: 0.16 },
  rooster: { walk: 0.32, fly: 3, beat: 9, glide: 0, wary: [2.0, 0], up: 0.6, step: 0.2 },
  stork: { walk: 0.45, fly: 8, beat: 2.3, glide: 0.75, wary: [7, 5], up: 14, step: 0.42, neck: 1.0 },
  swallow: { walk: 0.1, fly: 11, beat: 6.5, glide: 0.5, wary: [4, 3], up: 5, step: 0.02 },
};
/** A carpet out of the sky frightens birds this many times further off. */
const SWOOP = 3.6;
const SIDES = [
  ['L', 1],
  ['R', -1],
];

/** Shows open wings when open is 1, and the folded pair when it is 0. */
export function setWings(a, open, lift, bend) {
  const seen = open > 0.02 ? mix(0.35, 1, open) : 0;
  for (const [L, side] of SIDES) {
    a.size(`wing${L}`, seen, seen, seen);
    a.size(`fold${L}`, open > 0.5 ? 0 : 1);
    a.turn(`wing${L}`, 0, side * (1 - open) * 1.2, side * lift);
    a.turn(`hand${L}`, 0, side * (1 - open) * 0.6, side * bend);
  }
}

class Bird {
  constructor(animal, kind, flock, random) {
    Object.assign(this, { animal, kind, flock, random });
    this.home = { x: animal.x, z: animal.z };
    this.phase = random() * TAU;
    this.wait = random() * 3;
    Object.assign(this, {
      mode: 'stand',
      open: 0,
      pace: 0,
      peck: 0,
      alarm: 0,
      look: 0,
      lookAt: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      turn: random() < 0.5 ? 1 : -1,
    });
  }

  takeOff(from) {
    const { animal: a, kind, random } = this;
    const away = headingOf(a.x - from.x, a.z - from.z) + (random() - 0.5) * 0.9;
    this.mode = 'air';
    this.age = 0;
    this.stay = 7 + random() * 6;
    this.vx = Math.sin(away) * kind.fly * 0.35;
    this.vz = Math.cos(away) * kind.fly * 0.35;
    this.vy = 2.4;
    this.ring = 6 + random() * 5;
    this.goal = around(random, this.home.x, this.home.z, this.flock.r);
  }

  onGround(dt, eye, reach, fright) {
    const { animal: a, kind, random } = this,
      dx = a.x - eye.x,
      dz = a.z - eye.z,
      away = Math.hypot(dx, dz);
    const scared = away < kind.wary[0] * fright && Math.abs(eye.y - a.y) < 4 * fright;
    if (scared && kind.wary[1] && away < (kind.wary[1] + this.phase * 0.12) * fright) return this.takeOff(eye);
    if (scared && this.mode !== 'flee') {
      this.mode = 'flee';
      this.wait = 0.8 + random();
      this.want = headingOf(dx, dz) + (random() - 0.5) * 1.2;
    }
    this.wait -= dt;
    if (this.wait < 0) this.choose();
    const goes = this.mode === 'walk' || this.mode === 'flee',
      speed = goes ? kind.walk * (this.mode === 'flee' ? 1.9 : 1) * reach : 0;
    this.pace += (speed - this.pace) * ease(dt, 7);
    if (goes) a.heading += clamp(turnTo(a.heading, this.want), -5 * dt, 5 * dt);
    const x = a.x + Math.sin(a.heading) * this.pace * dt,
      z = a.z + Math.cos(a.heading) * this.pace * dt;
    if (this.flock.free(x, z)) {
      a.x = x;
      a.z = z;
    } else {
      this.want = a.heading + 2.2;
      this.wait = Math.min(this.wait, 0.7);
    }
    a.y = this.flock.heightAt(a.x, a.z);
    this.phase += ((this.pace * dt) / kind.step) * Math.PI;
    this.groundPose(dt);
    return undefined;
  }

  choose() {
    const { animal: a, random, home, flock } = this,
      pick = random();
    if (pick < 0.45) {
      this.mode = 'peck';
      this.wait = 1.2 + random() * 3;
    } else if (pick < 0.8) {
      const goal = around(random, home.x, home.z, flock.r);
      this.mode = 'walk';
      this.want = headingOf(goal.x - a.x, goal.z - a.z);
      this.wait = 0.8 + random() * 2.2;
    } else {
      this.mode = 'stand';
      this.wait = 0.8 + random() * 2.5;
    }
  }

  groundPose(dt) {
    const { animal: a, kind, random } = this,
      t = this.phase,
      moving = clamp(this.pace / kind.walk);
    this.open = Math.max(0, this.open - dt * 5);
    this.beat = (this.beat ?? 0) + dt;
    const jab =
      this.mode === 'peck' ? Math.max(0, Math.sin(this.beat * 7.5 + this.turn)) ** 0.6 * (Math.sin(this.beat * 1.1) > -0.4 ? 1 : 0.2) : 0;
    this.peck += (jab - this.peck) * ease(dt, 16);
    if (random() < dt * 1.4) this.lookAt = (random() - 0.5) * 1.8;
    this.look += (this.lookAt * (1 - this.peck) - this.look) * ease(dt, 18);
    // the head stays still in the air while the body walks under it, then jumps ahead
    const nod = moving * ((t / Math.PI) % 1 < 0.7 ? ((t / Math.PI) % 1) / 0.7 - 0.5 : 0.5 - (((t / Math.PI) % 1) - 0.7) / 0.3);
    const lean = this.peck * 0.62;
    a.pitch = lean;
    a.roll = kind.hop ? 0 : Math.sin(t) * 0.04 * moving;
    a.turn('neck', this.peck * 0.75 + nod * 0.32, this.look * 0.4);
    a.turn('head', this.peck * 0.35 - nod * 0.32, this.look * 0.7);
    a.turn('tail', -0.05 - lean * 0.4);
    a.size('tail', 1, 1, 1);
    for (const [L, side] of SIDES) {
      const swing = kind.hop ? Math.sin(t) * 0.35 : Math.sin(t) * side * 0.55;
      const lift = Math.max(0, kind.hop ? Math.cos(t) : Math.cos(t) * side);
      a.turn(`leg${L}`, swing * moving - lean);
      a.turn(`foot${L}`, (lift * 0.9 - swing) * moving);
    }
    if (kind.hop) a.y += Math.abs(Math.sin(t)) * 0.022 * moving;
    if (kind.crest) this.raiseCrest();
    setWings(a, this.open, 0.5, 0);
  }

  raiseCrest() {
    this.animal.size('head', 1, this.mode === 'flee' ? 1.1 : 1, 1);
  }

  inAir(dt) {
    const { animal: a, kind, home, flock } = this;
    this.age += dt;
    const down = this.age > this.stay,
      ground = flock.heightAt(a.x, a.z);
    let gx, gy, gz;
    if (down) {
      gx = this.goal.x;
      gz = this.goal.z;
      gy = flock.heightAt(gx, gz) + 0.05;
    } else {
      const at = headingOf(a.x - home.x, a.z - home.z) + this.turn * 0.9;
      gx = home.x + Math.sin(at) * this.ring;
      gz = home.z + Math.cos(at) * this.ring;
      gy = ground + kind.up * (0.7 + 0.3 * Math.sin(this.age * 0.7 + this.phase));
    }
    const dx = gx - a.x,
      dy = gy - a.y,
      dz = gz - a.z,
      far = Math.hypot(dx, dy, dz) || 1;
    const speed = down ? clamp(far * 1.5, 0.9, kind.fly) : kind.fly * clamp(0.4 + this.age * 0.6),
      k = ease(dt, down ? 4.5 : 1.9);
    this.vx += ((dx / far) * speed - this.vx) * k;
    this.vy += ((dy / far) * speed - this.vy) * k;
    this.vz += ((dz / far) * speed - this.vz) * k;
    a.x += this.vx * dt;
    a.y = Math.max(ground, a.y + this.vy * dt);
    a.z += this.vz * dt;
    if (down && far < 0.16) {
      this.mode = 'stand';
      this.wait = 0.6;
      a.y = ground;
      this.pace = 0;
      return;
    }
    const flat = Math.hypot(this.vx, this.vz);
    const turn = flat > 0.3 ? clamp(turnTo(a.heading, headingOf(this.vx, this.vz)), -6 * dt, 6 * dt) : 0;
    a.heading += turn;
    this.bank = mix(this.bank ?? 0, clamp((-turn / Math.max(dt, 1e-3)) * 0.35, -1, 1), ease(dt, 5));
    this.flightPose(dt, down ? smooth(1 - far / 3) : 0);
  }

  /** landing: 0 in full flight, 1 just above the ground, body upright, tail spread and feet out. */
  flightPose(dt, landing) {
    const { animal: a, kind } = this;
    this.open = Math.min(1, this.open + dt * 7);
    const start = clamp(1 - this.age * 0.8),
      effort = Math.max(start, landing, clamp(this.vy * 0.4));
    this.rest = mix(this.rest ?? 0, effort < 0.15 && Math.sin(this.age * 1.3 + this.turn * 2) < kind.glide * 2 - 1 ? 1 : 0, ease(dt, 6));
    this.phase += dt * kind.beat * TAU * (1 + effort * 0.25);
    const beat = Math.sin(this.phase),
      power = (0.62 + effort * 0.45) * (1 - this.rest * 0.94);
    a.pitch = -0.12 - clamp(this.vy * 0.06, -0.35, 0.4) - landing * 0.75 - start * 0.45;
    a.roll = this.bank;
    a.turn('neck', (kind.neck ?? 0.35) + landing * 0.5);
    a.turn('head', 0.1 + landing * 0.25);
    a.turn('tail', landing * 0.55 + start * 0.3);
    a.size('tail', 1 + Math.max(landing, start) * 1.6, 1, 1);
    for (const [L] of SIDES) {
      const tuck = 1 - Math.max(landing, start * 0.6);
      a.turn(`leg${L}`, tuck * 1.25 - landing * 0.5);
      a.turn(`foot${L}`, tuck * 0.35);
    }
    setWings(a, this.open, beat * power + 0.14, Math.sin(this.phase - 0.9) * power * 0.6 - 0.05);
  }

  update(dt, eye, fright) {
    if (this.mode === 'air') this.inAir(dt);
    else this.onGround(dt, eye, 1, fright);
  }
}

/** Birds that feed on the ground and go up when somebody comes close. plan: { kind, x, z, r, count, tame, free(x, z) } */
export function createFlock(zoo, plan, heightAt, random, onBurst) {
  const { kind, x, z, r = 1.5, count = 6, tame = false, free = () => true } = plan,
    flock = { r, heightAt, free };
  const nature = tame ? { ...KINDS[kind], wary: [0, 0] } : KINDS[kind];
  const birds = Array.from({ length: count }, () => {
    let at = around(random, x, z, r);
    for (let i = 0; i < 8 && !free(at.x, at.z); i++) at = around(random, x, z, r);
    const animal = zoo.add(kind, {
      ...at,
      y: heightAt(at.x, at.z),
      heading: random() * TAU,
      scale: mix(0.93, 1.07, random()),
      bright: mix(0.78, 1.15, random()),
      warmth: random(),
    });
    const bird = new Bird(animal, nature, flock, random);
    bird.home = { x, z };
    return bird;
  });
  let up = false;
  return {
    birds,
    update(dt, eye, swooping) {
      const flying = birds.some((b) => b.mode === 'air' && b.age < 0.35),
        fright = swooping ? SWOOP : 1;
      if (flying && !up) onBurst?.({ x, y: heightAt(x, z) + 1, z });
      up = flying;
      for (const b of birds) {
        // one bird going up takes most of the others with it
        if (flying && b.kind.wary[1] && b.mode !== 'air' && random() < dt * 7) b.takeOff(eye);
        b.update(dt, eye, fright);
      }
    },
  };
}

/** Birds that stay in the air: swallows hunting low, storks and rooks turning high. plan: { kind, x, y, z, r, count } */
export function createFliers(zoo, plan, random) {
  const { kind, x, y, z, r = 20, count = 5 } = plan,
    k = KINDS[kind],
    quick = k.fly / r;
  const birds = Array.from({ length: count }, () => {
    const animal = zoo.add(kind, { x, y, z, scale: mix(0.95, 1.05, random()), bright: mix(0.9, 1.1, random()) });
    const bird = new Bird(animal, k, null, random);
    return Object.assign(bird, {
      age: 9 + random() * 50,
      open: 1,
      at: random() * TAU,
      wide: mix(0.55, 1, random()),
      high: random() * TAU,
      side: random() < 0.75 ? 1 : -1,
    });
  });
  const place = (b, t) => {
    const a = b.at + (t * quick * b.side) / b.wide,
      wave = kind === 'swallow' ? 1 : 0.25;
    return [
      x + Math.sin(a) * r * b.wide + Math.sin(a * 2.7 + b.high) * r * 0.22 * wave,
      y + Math.sin(a * 1.9 + b.high) * wave * Math.min(y * 0.45, 3.5),
      z + Math.cos(a) * r * b.wide + Math.cos(a * 2.3 + b.high) * r * 0.22 * wave,
    ];
  };
  return {
    birds,
    update(dt) {
      for (const b of birds) {
        b.age += dt;
        const { animal: a } = b,
          [px, py, pz] = place(b, b.age),
          [qx, qy, qz] = place(b, b.age + 0.08);
        const heading = headingOf(qx - px, qz - pz),
          turn = turnTo(a.heading, heading);
        a.x = px;
        a.y = py;
        a.z = pz;
        a.heading = heading;
        b.vy = (qy - py) / 0.08;
        b.bank = mix(b.bank ?? 0, clamp((-turn / Math.max(dt, 1e-3)) * 0.55, -1.1, 1.1), ease(dt, 4));
        b.flightPose(dt, 0);
      }
    },
  };
}
