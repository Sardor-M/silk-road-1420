import { Vector3 } from 'three/webgpu';
import { createCompany } from './company.js';
import { giveFace, liveFaces } from './faces.js';
import { dice } from './dice.js';
import { idlesOf } from './jobs.js';
import { damp, turnTo, wrap } from './motion.js';
import { clearOfPosts, pointOn } from './places.js';

const HURRY = 1.75,
  ELBOW_ROOM = 0.85,
  SIDESTEP_FROM = 2.4;
/** A carpet this low sweeps over the hats: people clear its line, in time and no faster than legs can run. */
const SWEEP = { height: 3.6, reach: 42, wide: 1.5, seconds: 1.9, run: 3.4 };
/** Radius of a body on its way, and of one in a wide robe that steps out of the way and should not brush the wall. */
const BODY = 0.3,
  ROBE = 0.46;
/** How far to the side somebody has to stand so that the camel gets past. */
const CLEAR = 1.3;
const CHASE = { from: 7, fromAir: 18, to: 16, seconds: 24, most: 3 };

/**
 * How people move about and what they make of the camel. Walkers follow their path, keep apart
 * and step off the camel's line early. Those who stand and can move do the same, then come back.
 */
export function createBehaviour({ ctx, people, crowd, clips, staged, kept }) {
  const r = dice(77),
    { collision } = ctx,
    around = [...(ctx.place?.people?.keepClear ?? []), ...kept];
  const heightAt = (x, z) => ctx.heightAt(x, z);
  const movers = people.filter((p) => !p.fixed && !p.puppet);
  for (const p of people) {
    Object.assign(p, {
      clip: null,
      fade: 1,
      travelled: 0,
      attention: 0,
      lookYaw: 0,
      lookPitch: 0,
      speed: 0,
      mood: 0,
      calm: 0,
      side: 0,
      attentive: r.chance(0.85),
      friendly: r(),
      eyes: new Vector3(p.x, 1.5, p.z),
      distance: 0,
      company: null,
      speaking: false,
      partner: people.find((q) => q !== p && Math.hypot(q.x - p.x, q.z - p.z) < 1.7) ?? null,
    });
    giveFace(p, r);
    crowd.play(p, p.clipFirst, p.phase);
  }
  const company = createCompany({ people, crowd, clips, r, ground: ({ x, z }) => heightAt(x, z) }),
    { visitor } = company;

  // those who cannot step aside are solid, but never trap the rider
  const colliders = people.filter((p) => p.fixed && !p.raised).map((p) => ({ type: 'circle', x: p.x, z: p.z, r: 0.34, full: 0.34 }));

  /** The carpet as people judge it, in the same terms as the camel. */
  function sweep(p, carpet, sin, cos) {
    const dx = p.x - carpet.position.x,
      dz = p.z - carpet.position.z,
      ahead = dx * sin + dz * cos,
      across = dx * cos - dz * sin;
    const reach = Math.min(SWEEP.reach, 3 + carpet.speed * SWEEP.seconds);
    if (ahead < -1 || ahead > reach || Math.abs(across) > SWEEP.wide) return null;
    return { ahead, across, urgency: 1 - Math.max(0, ahead - 2) / reach, wide: SWEEP.wide };
  }

  /** What people have to make way for: the camel, or the carpet when it flies low. */
  function threat() {
    const { player } = ctx,
      ridden = ctx.rider?.state;
    if (!staged && player?.flying) {
      const low = player.position.y - ctx.heightAt(player.position.x, player.position.z) < SWEEP.height;
      return low && player.speed > 1.5 ? { state: player, judge: sweep } : null;
    }
    return ridden && !(ridden.lie > 0.5) ? { state: ridden, judge: danger } : null;
  }

  /** The camel as people judge it: how far ahead or behind, how far to the side, how soon. */
  function danger(p, camel, sin, cos) {
    const dx = p.x - camel.position.x,
      dz = p.z - camel.position.z;
    const ahead = dx * sin + dz * cos,
      across = dx * cos - dz * sin;
    const reach = 2.6 + Math.max(0, camel.speed) * 2.7,
      wide = 1.55 + Math.max(0, camel.speed) * 0.1;
    if (ahead < -1.9 || ahead > reach || Math.abs(across) > wide) return null;
    return { ahead, across, urgency: 1 - Math.max(0, ahead - 2.2) / reach, wide };
  }

  function walkTo(p, x, z, pace, dt) {
    const dx = x - p.x,
      dz = z - p.z,
      d = Math.hypot(dx, dz),
      way = Math.atan2(dx, dz);
    p.speed = damp(p.speed, Math.min(pace, d * 2.2), 5, dt);
    if (d > 0.05) turnTo(p, p.heading + wrap(way - p.heading) * Math.min(1, 7 * dt), 4.2, dt);
    // walk where the body faces, slower while still turning
    const turning = Math.max(0.15, Math.cos(wrap(way - p.heading)));
    p.vx = Math.sin(p.heading) * p.speed * turning;
    p.vz = Math.cos(p.heading) * p.speed * turning;
    return d;
  }

  function keepApart(p) {
    let px = 0,
      pz = 0;
    for (const q of people) {
      if (q === p || Math.abs(q.x - p.x) > 1 || Math.abs(q.z - p.z) > 1) continue;
      const dx = p.x - q.x,
        dz = p.z - q.z,
        d = Math.hypot(dx, dz) || 0.01,
        min = p.child || q.child ? 0.5 : 0.66;
      if (d < min) {
        px += (dx * (min - d)) / d;
        pz += (dz * (min - d)) / d;
      } else if (p.speed > 0.3 && q !== p.lead && p !== q.lead && dx * p.vx + dz * p.vz < 0) {
        // pass on one side
        px += (p.vz / p.speed) * 0.1;
        pz -= (p.vx / p.speed) * 0.1;
      }
    }
    p.vx += px * 3;
    p.vz += pz * 3;
  }

  /** Makes way for a visitor on foot. */
  function giveWay(p) {
    const dx = p.x - visitor.x,
      dz = p.z - visitor.z,
      d = Math.hypot(dx, dz);
    if (!visitor.onFoot || p.company || d > ELBOW_ROOM || d < 0.01 || visitor.speed < 0.2) return;
    const push = ((ELBOW_ROOM - d) / d) * 4;
    p.vx += dx * push;
    p.vz += dz * push;
    p.settled = false;
  }

  /** Walkers curve around a visitor in their way, on the side where they already are. */
  function sidestep(p) {
    const dx = visitor.x - p.x,
      dz = visitor.z - p.z,
      sin = Math.sin(p.heading),
      cos = Math.cos(p.heading);
    const ahead = dx * sin + dz * cos,
      across = dx * cos - dz * sin;
    if (!visitor.onFoot || ahead < -0.2 || ahead > SIDESTEP_FROM) {
      p.passing = 0;
      return;
    }
    if (Math.abs(across) > ELBOW_ROOM) return;
    p.passing ||= across > 0 ? -1 : 1;
    p.vx += cos * p.passing * 0.8;
    p.vz -= sin * p.passing * 0.8;
  }

  function step(p, dt) {
    const ox = p.x,
      oz = p.z;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    if (!p.raised && (p.fleeing || p.calm > 0 || p.touching || (frame + p.id) % 4 === 0)) {
      p.girth = damp(p.girth ?? BODY, p.fleeing || p.calm > 0 ? ROBE : BODY, 3, dt);
      p.touching = collision.resolve(p, p.girth);
    }
    if (!p.raised) clearOfPosts(p, around);
    p.travelled += (p.x - ox) * Math.sin(p.heading) + (p.z - oz) * Math.cos(p.heading);
  }

  const spot = { x: 0, z: 0 };
  /** How far out from the camel's line somebody can stand on one side, up to `most` metres, before a wall is in the way. */
  function roomBeside(risk, camel, sin, cos, side, most) {
    const from = side * risk.across;
    for (let out = Math.max(0, from); out < most; out += 0.3) {
      spot.x = camel.position.x + sin * risk.ahead + cos * (out + 0.3) * side;
      spot.z = camel.position.z + cos * risk.ahead - sin * (out + 0.3) * side;
      if (collision.resolve(spot, ROBE)) return out;
    }
    return most;
  }
  /** The nearer side, unless a wall leaves no room there and the way across is still open. */
  function sideFor(risk, camel, sin, cos, most) {
    const near = Math.abs(risk.across) < 0.25 ? (r.chance(0.5) ? 1 : -1) : Math.sign(risk.across);
    const here = roomBeside(risk, camel, sin, cos, near, most);
    if (here >= CLEAR || risk.ahead < 1.5 + Math.max(0, camel.speed) * 0.6) return [near, here];
    const there = roomBeside(risk, camel, sin, cos, -near, most);
    return there > here ? [-near, there] : [near, here];
  }

  function flee(p, risk, camel, sin, cos, dt) {
    const most = risk.wide + 0.55;
    // do not change your mind halfway, but look again now and then how much room there is
    if (!p.side) [p.side, p.room] = sideFor(risk, camel, sin, cos, most);
    else if ((frame + p.id) % 6 === 0) p.room = roomBeside(risk, camel, sin, cos, p.side, most);
    p.calm = 1.6;
    p.fleeing = true;
    p.settled = false;
    const out = Math.min(most, p.room) * p.side,
      hurry = risk.urgency > 0.55 || camel.speed > 2.6;
    if (p.room < most && risk.across * p.side > p.room - 0.15) {
      // the wall is at your back: stand still and let the camel pass
      p.speed = damp(p.speed, 0, 10, dt);
      turnTo(p, Math.atan2(-cos * p.side, sin * p.side), 6, dt);
      crowd.play(p, p.props.length ? p.clipFirst : 'stand');
      return;
    }
    const x = camel.position.x + sin * (risk.ahead + 0.7) + cos * out,
      z = camel.position.z + cos * (risk.ahead + 0.7) - sin * out;
    crowd.play(p, clips[p.clipFirst].stride && !hurry ? p.clipFirst : 'hurry', p.phase);
    walkTo(p, x, z, hurry ? Math.min(SWEEP.run, HURRY + camel.speed * 0.25) : 1.2, dt);
    if (Math.abs(risk.across) < 1.0 && risk.ahead < 2.4) {
      // never underfoot
      p.vx += cos * p.side * 1.3;
      p.vz -= sin * p.side * 1.3;
    }
  }

  function calmDown(p, dt) {
    p.calm -= dt;
    p.speed = damp(p.speed, 0, 6, dt);
    p.vx = Math.sin(p.heading) * p.speed;
    p.vz = Math.cos(p.heading) * p.speed;
    if (p.speed < 0.25) crowd.play(p, p.props.length ? p.clipFirst : p.friendly > 0.72 && p.seenOnce ? 'wave' : 'stand');
    if (p.calm <= 0) {
      p.side = 0;
      p.fleeing = false;
    }
  }

  let chasing = 0;
  /** Children run along with a visitor for a while. */
  function chase(p, dt) {
    if (!p.child || p.walks || !(visitor.onFoot || visitor.low)) return false;
    const d = Math.hypot(visitor.x - p.x, visitor.z - p.z),
      fromHome = Math.hypot(visitor.x - p.home.x, visitor.z - p.home.z);
    if (!p.chase) {
      p.tired = Math.max(0, (p.tired ?? 0) - dt);
      const tooFar = d > (visitor.low ? CHASE.fromAir : CHASE.from);
      if (chasing >= CHASE.most || p.tired || tooFar || visitor.speed < 0.5 || p.friendly < 0.25) return false;
      p.chase = CHASE.seconds;
      chasing++;
    }
    p.chase -= dt;
    if (p.chase <= 0 || fromHome > CHASE.to) {
      p.chase = 0;
      p.tired = 30;
      chasing--;
      return false;
    }
    p.settled = false;
    p.warmth = 0.8;
    if (d > 2.4 || (p.speed > 0.4 && d > 1.7)) {
      crowd.play(p, p.speed > 1.5 ? 'run' : 'walk', p.phase);
      walkTo(p, visitor.x + Math.sin(p.seed * 40), visitor.z + Math.cos(p.seed * 40), Math.min(3.0, 0.8 + d * 0.7), dt);
    } else {
      p.speed = damp(p.speed, 0, 8, dt);
      turnTo(p, Math.atan2(visitor.x - p.x, visitor.z - p.z), 4, dt);
      crowd.play(p, p.friendly > 0.6 ? 'laugh' : 'wave');
    }
    return true;
  }

  function stayHome(p, dt) {
    const d = Math.hypot(p.home.x - p.x, p.home.z - p.z);
    if (d > 0.22 && !p.settled) {
      crowd.play(p, 'walk');
      walkTo(p, p.home.x, p.home.z, 1.05, dt);
      return;
    }
    p.settled = true;
    p.speed = 0;
    turnTo(p, p.home.heading, 2, dt);
    if (!p.mood) crowd.play(p, p.idle ?? p.clipFirst);
  }

  /** People do not stand in one attitude all day. */
  function shiftWeight(p, dt) {
    const idles = idlesOf(p.clipFirst);
    if (!idles || p.props.length || p.walks || p.pacing) return;
    p.restless = (p.restless ?? r.range(3, 16)) - dt;
    if (p.restless > 0) return;
    p.restless = r.range(8, 22);
    p.idle = r.pick(idles);
    if (p.fixed && !p.mood && !p.company) crowd.play(p, p.idle);
  }

  function move(p, coming, sin, cos, dt) {
    p.vx = p.vz = 0;
    const risk = coming && !p.raised ? coming.judge(p, coming.state, sin, cos) : null;
    if (risk) flee(p, risk, coming.state, sin, cos, dt);
    else if (p.calm > 0) calmDown(p, dt);
    else if (p.company) company.keepCompany(p, dt);
    else if (p.walks) follow(p, dt);
    else if (p.pacing) pace(p, dt);
    else if (!chase(p, dt)) stayHome(p, dt);
    if (p.speed > 0.05 || p.fleeing) keepApart(p);
    if (p.walks && !p.company) sidestep(p);
    giveWay(p);
    step(p, dt);
  }

  let frame = 0,
    stuck = 0;
  function update(dt, t) {
    if (dt <= 0) return;
    frame++;
    company.see(ctx, staged);
    const near = threat(),
      sin = near ? Math.sin(near.state.heading) : 0,
      cos = near ? Math.cos(near.state.heading) : 1;
    for (const p of movers) move(p, near, sin, cos, dt);
    for (const p of people) {
      if (p.puppet) {
        if (!p.hidden && !p.hero) company.notice(p, dt);
        continue;
      }
      if (p.fixed) {
        if (p.company) company.keepCompany(p, dt);
        else if (p.turned) {
          turnTo(p, p.home.heading, 2, dt);
          p.turned = Math.abs(wrap(p.home.heading - p.heading)) > 0.02;
        }
      }
      if (p.treadmill) p.travelled += p.treadmill * p.height * dt; // test line-ups walk on the spot
      if (!staged) shiftWeight(p, dt);
      company.notice(p, dt);
      const ground = heightAt(p.x, p.z);
      p.y = p.raised || p.lift ? ground + p.lift : damp(p.y || ground, ground, 10, dt);
    }
    liveFaces(people, dt, t, r);
    if (near?.judge === danger && !visitor.onFoot) letThrough(near.state, dt);
  }

  /** A rider held by somebody who cannot move is let through. */
  function letThrough(camel, dt) {
    stuck = camel.blocked && Math.abs(camel.speed) < 0.7 ? stuck + dt : Math.max(0, stuck - dt * 0.3);
    for (const c of colliders) {
      const close = Math.hypot(c.x - camel.position.x, c.z - camel.position.z) < 1.7;
      if (close && stuck > 1.2) c.r = 0;
      else if (!close) c.r = c.full;
    }
  }

  function follow(p, dt) {
    crowd.play(p, p.clipFirst);
    if (p.lead && !p.lead.fleeing) {
      // companions keep level with each other
      p.s = p.lead.s - 0.12 * p.way;
      p.way = p.lead.way;
    } else p.s += p.pace * dt * p.way * Math.min(1, p.speed / p.pace + 0.25);
    const end = p.path.length - 0.5;
    if (p.s > end) p.way = -1;
    else if (p.s < 0.5) p.way = 1;
    p.s = Math.max(0.5, Math.min(end, p.s));
    const at = pointOn(p.path, p.s + 1.3 * p.way);
    const goal = clearOfPosts({ x: at.x + at.dz * p.aside, z: at.z - at.dx * p.aside }, around);
    const d = walkTo(p, goal.x, goal.z, 9, dt);
    p.speed = Math.min(p.speed, p.pace * Math.max(0.55, Math.min(1.35, d / 1.3)));
    if (d > 3.5) rejoin(p);
  }

  /** Somebody driven off the path picks it up at the nearest point. */
  function rejoin(p) {
    let least = Infinity;
    for (let s = 0; s < p.path.length; s += 1) {
      const q = pointOn(p.path, s),
        d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < least) {
        least = d;
        p.s = s;
      }
    }
  }

  /** Porters go back and forth beside their spot. */
  function pace(p, dt) {
    p.leg ??= 1;
    const far = p.leg > 0 ? p.pacing : 0;
    crowd.play(p, p.clipFirst);
    if (walkTo(p, p.home.x + Math.sin(p.home.heading) * far, p.home.z + Math.cos(p.home.heading) * far, 1, dt) < 0.5) p.leg = -p.leg;
    p.speed = Math.max(p.speed, 0.6);
  }

  return { update, colliders, company };
}
