import { bendLeg } from './skeleton.js';
import { TAU, around, clamp, ease, headingOf, mix, smooth, turnTo } from './motion.js';

/**
 * walk in metres a second, stride in metres. graze: turns of neck and head that bring the mouth to the ground.
 * sit: pitch, and how far it sinks. lie: how far it sinks.
 */
const KINDS = {
  sheep: { walk: 0.55, stride: 0.62, graze: [1.42, 0.1], lie: 0.3, does: ['graze', 'graze', 'stand', 'walk'], shy: 1.7 },
  goat: { walk: 0.65, stride: 0.66, graze: [1.45, 0.05], lie: 0.3, does: ['graze', 'stand', 'walk', 'walk'], shy: 1.3 },
  donkey: { walk: 0.8, stride: 0.98, graze: [1.25, 0.12], does: ['stand', 'stand', 'graze'], shy: 0 },
  dog: { walk: 0.95, stride: 0.62, graze: [0.95, 0.1], sit: [-0.62, 0.135], lie: 0.24, does: ['stand', 'walk', 'sit', 'lie'], shy: 0.9 },
  cat: {
    walk: 0.5,
    stride: 0.3,
    graze: [0.8, 0.1],
    sit: [-0.66, 0.072],
    lie: 0.11,
    does: ['sit', 'sit', 'stand', 'walk', 'lie'],
    shy: 1.4,
  },
};
const LEGS = [
  ['arm', 'shin', 'hoof', 'L', 0.25],
  ['arm', 'shin', 'hoof', 'R', 0.75],
  ['thigh', 'shank', 'heel', 'L', 0],
  ['thigh', 'shank', 'heel', 'R', 0.5],
];
/** Share of a step in which the foot stands on the ground. */
const STANCE = 0.64;
const bent = [0, 0];

export class Beast {
  constructor(animal, kind, plan, heightAt, random) {
    Object.assign(this, { animal, kind, plan, heightAt, random, x0: animal.x, z0: animal.z });
    this.legs = LEGS.map(([a, b, c, L, phase]) => {
      const at = (name) => animal.skeleton.pivots[animal.skeleton.index[name + L]];
      return { names: [a + L, b + L, c + L], hip: at(a), knee: at(b), foot: at(c), front: a === 'arm', phase };
    });
    Object.assign(this, {
      step: random(),
      pace: 0,
      down: 0,
      sit: 0,
      lie: 0,
      wait: random() * 6,
      time: random() * 50,
      look: 0,
      lookUp: 0,
      glance: 0,
      ear: [0, 0],
      want: animal.heading,
    });
    this.doing = plan.doing ?? 'stand';
  }

  choose() {
    const { random, plan, kind, animal: a } = this;
    if (plan.doing && plan.doing !== 'roam') {
      this.doing = plan.doing;
      this.wait = 9;
      return;
    }
    this.doing = kind.does[Math.floor(random() * kind.does.length)];
    this.wait = this.doing === 'walk' ? 2 + random() * 4 : 5 + random() * 11;
    if (this.doing === 'walk') this.headFor(around(random, this.x0, this.z0, plan.r ?? 3), a);
  }

  headFor(goal, a) {
    this.goal = goal;
    this.want = headingOf(goal.x - a.x, goal.z - a.z);
  }

  update(dt, eye) {
    const { animal: a, kind, random, plan } = this,
      dx = eye.x - a.x,
      dz = eye.z - a.z,
      away = Math.hypot(dx, dz);
    this.time += dt;
    this.wait -= dt;
    if (this.wait < 0) this.choose();
    const free = !plan.doing || plan.doing === 'roam';
    if (free && kind.shy && away < kind.shy && this.doing !== 'walk') {
      this.doing = 'walk';
      this.wait = 2.2;
      this.headFor({ x: a.x - (dx / away) * 3 + random() - 0.5, z: a.z - (dz / away) * 3 + random() - 0.5 }, a);
    }
    if (this.goal && this.doing === 'walk') {
      if (Math.hypot(this.goal.x - a.x, this.goal.z - a.z) < 0.4) this.wait = 0;
      else this.want = headingOf(this.goal.x - a.x, this.goal.z - a.z);
    }
    const settled = this.sit + this.lie < 0.1;
    this.pace += ((this.doing === 'walk' && settled ? kind.walk : 0) - this.pace) * ease(dt, 3);
    if (this.pace > 0.02) {
      a.heading += clamp(turnTo(a.heading, this.want), -1.5 * dt, 1.5 * dt);
      const x = a.x + Math.sin(a.heading) * this.pace * dt,
        z = a.z + Math.cos(a.heading) * this.pace * dt;
      if ((plan.free ?? (() => true))(x, z)) {
        a.x = x;
        a.z = z;
      } else this.wait = 0;
    }
    a.y = this.heightAt(a.x, a.z);
    this.step += (this.pace * dt) / kind.stride;
    const still = 1 - clamp(this.pace / 0.2);
    this.down += ((this.doing === 'graze' ? still : 0) - this.down) * ease(dt, 1.8);
    this.sit += ((this.doing === 'sit' ? still : 0) - this.sit) * ease(dt, 2.5);
    this.lie += ((this.doing === 'lie' ? still : 0) - this.lie) * ease(dt, 2);
    this.watch(dt, away, turnTo(a.heading, headingOf(dx, dz)), eye.y - a.y);
    this.pose(dt);
  }

  /** Looks at the visitor who comes near, or somewhere else now and then. */
  watch(dt, away, side, height) {
    const { random, animal: a } = this,
      sees = away < 6 && Math.abs(side) < 1.9 && this.down < 0.5;
    if (random() < dt * 0.25) this.glance = (random() - 0.5) * 1.5;
    this.look += ((sees ? clamp(side, -1.25, 1.25) : this.glance) * (1 - this.down) - this.look) * ease(dt, sees ? 3 : 1.5);
    this.lookUp += ((sees ? clamp((height - a.tall) / Math.max(1, away), -0.3, 0.5) : 0) - this.lookUp) * ease(dt, 2.5);
    for (const i of [0, 1]) {
      if (random() < dt * 0.6) this.ear[i] = 1;
      this.ear[i] = Math.max(0, this.ear[i] - dt * 2.4);
    }
  }

  pose() {
    const { animal: a, kind, time: t } = this,
      moving = clamp(this.pace / kind.walk),
      { down } = this;
    const [sitPitch, sitSink] = kind.sit ?? [0, 0],
      breath = Math.sin(t * 1.7) * 0.004 * (1 - moving);
    const pitch = sitPitch * smooth(this.sit),
      sink = (sitSink * smooth(this.sit) + (kind.lie ?? 0) * smooth(this.lie)) * a.scale;
    a.pitch = pitch;
    a.roll = Math.sin(this.step * TAU) * 0.018 * moving;
    a.y += -sink + Math.sin(this.step * TAU * 2) * 0.008 * moving * a.scale;
    a.size('chest', 1 + breath, 1 + breath * 1.5, 1);
    const chew = down > 0.5 ? Math.sin(t * 5.5) * 0.035 : 0,
      nod = Math.sin(this.step * TAU * 2 + 0.6) * 0.05 * moving;
    a.turn(
      'neck',
      kind.graze[0] * smooth(down) + nod - this.lookUp * 0.4 - pitch * 0.55,
      this.look * 0.45 + Math.sin(t * 0.5) * 0.25 * down,
    );
    a.turn('head', kind.graze[1] * smooth(down) + chew - this.lookUp * 0.5 - pitch * 0.45, this.look * 0.55, chew * 0.6);
    ['earL', 'earR'].forEach((ear, i) => {
      const side = i ? -1 : 1,
        flick = Math.sin(this.ear[i] * 14) * this.ear[i] * 0.45;
      a.turn(ear, flick * 0.4, side * (flick + Math.sin(t * 0.3 + i * 2) * 0.12), side * flick * 0.5);
    });
    const swish = Math.sin(t * 2.1) * Math.max(0, Math.sin(t * 0.37)) * 0.5;
    a.turn('tail', pitch * -0.6, swish * 0.3, swish * 0.4);
    a.turn('brush', 0, swish * 0.5, swish * 0.8);
    this.walkLegs(pitch, sink / a.scale, moving);
  }

  walkLegs(pitch, sink, moving) {
    const { animal: a, kind } = this,
      c = Math.cos(-pitch),
      s = Math.sin(-pitch),
      lying = smooth(this.lie),
      sitting = kind.sit ? smooth(this.sit) : 0;
    for (const leg of this.legs) {
      const q = (((this.step + leg.phase) % 1) + 1) % 1,
        stands = q < STANCE,
        k = stands ? q / STANCE : (q - STANCE) / (1 - STANCE);
      const reach = kind.stride * STANCE * 0.5 * moving,
        lift = stands ? 0 : Math.sin(k * Math.PI) * 0.1 * kind.stride * moving;
      const dz =
        (stands ? mix(reach, -reach, k) : mix(-reach, reach, smooth(k))) +
        (leg.front ? lying * 0.1 * kind.stride + leg.hip[1] * -s + leg.hip[2] * (c - 1) : (lying * 0.04 - sitting * 0.1) * kind.stride);
      // a sitting animal lays its hind feet flat on the ground, from the heel to the toes
      const flat = leg.front ? 0 : sitting;
      // where the foot should be, seen from a body that is tilted and lowered
      const wy = leg.foot[1] * (1 - flat * 0.7) + lift + sink,
        wz = leg.foot[2] + dz,
        y = wy * c - wz * s,
        z = wy * s + wz * c;
      bendLeg(leg.hip, leg.knee, leg.foot, y - leg.foot[1], z - leg.foot[2], bent);
      a.turn(leg.names[0], bent[0]);
      a.turn(leg.names[1], bent[1]);
      a.turn(leg.names[2], -(bent[0] + bent[1]) - pitch - flat * 1.25 + (stands ? 0 : Math.sin(k * Math.PI) * 0.6 * moving));
    }
  }
}

/**
 * Animals on four legs. plan: { kind, x, z, count, r (how far they go), heading, doing, size, bright, free(x, z) }
 * doing: 'roam' or one thing for good: 'stand', 'graze', 'sit', 'lie'.
 */
export function createBeasts(zoo, plan, heightAt, random) {
  const { kind, x, z, count = 1, r = 3 } = plan;
  const beasts = Array.from({ length: count }, () => {
    const at = count > 1 ? around(random, x, z, r) : { x, z };
    const animal = zoo.add(kind, {
      ...at,
      y: heightAt(at.x, at.z),
      heading: plan.heading ?? random() * TAU,
      scale: (plan.size ?? 1) * mix(0.93, 1.06, random()),
      bright: (plan.bright ?? 1) * mix(0.75, 1.2, random()),
      warmth: random(),
    });
    return new Beast(animal, KINDS[kind], plan, heightAt, random);
  });
  return {
    beasts,
    update(dt, eye) {
      for (const b of beasts) b.update(dt, eye);
    },
  };
}
