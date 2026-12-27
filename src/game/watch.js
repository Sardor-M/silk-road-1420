import { gameWord } from './words.js';

const MOST = 3,
  FORGET = 14; // stars of alarm, and seconds until one of them fades while nobody chases you
const COMES_FROM = 26,
  PACE = 4.75; // metres behind you, metres a second
const CAUGHT = { camel: 2.7, foot: 1.7 },
  LOST = { far: 46, seconds: 7 };
const FINE = 15,
  NEAR = 2.5;
const BUMP = { reach: 1.5, speed: 4.2, rest: 2.5 };

/** The town guard. Galloping into people and breaking their pots makes them angry; at three stars the guards run after you. */
export function createWatch(ctx, { cast, nav, hear }) {
  let alarm = 0,
    fading = 0,
    chase = null,
    bumped = 0;

  /** How far it is to walk; endless if a wall is in between. */
  function length(from, to) {
    let at = from,
      metres = 0;
    for (const p of nav.way(from, to)) {
      metres += Math.hypot(p.x - at.x, p.z - at.z);
      at = p;
    }
    return Math.hypot(to.x - at.x, to.z - at.z) < NEAR ? metres : Infinity;
  }
  function call() {
    const { x, z } = ctx.player.position,
      back = ctx.player.heading + Math.PI;
    const guards = cast.guards.slice(0, 2).filter((p, i) => {
      for (const far of [COMES_FROM, 18, 34]) {
        for (const turn of [0, 0.7, -0.7, 1.5, -1.5]) {
          const a = back + turn + i * 0.3,
            at = { x: x + Math.sin(a) * far, z: z + Math.cos(a) * far };
          if (!nav.free(at) || length(at, ctx.player.position) > far * 1.5) continue;
          cast.place(p, at.x, at.z, a + Math.PI);
          return true;
        }
      }
      return false;
    });
    if (!guards.length) {
      alarm = 0;
      return;
    }
    chase = { guards, away: 0, near: 0, least: 0 };
    ctx.explore.tools.sound('drumLow', { at: ctx.player.position, level: 2.4 });
    hear.alarm(gameWord('alarm'));
  }
  function end(words) {
    for (const p of chase.guards) cast.hide(p);
    chase = null;
    alarm = 0;
    hear.alarm(words);
  }
  function hunt(dt) {
    const { player } = ctx;
    let least = Infinity;
    for (const p of chase.guards) {
      const d = Math.hypot(p.x - player.position.x, p.z - player.position.z);
      least = Math.min(least, d);
      if (d > 1.3) cast.send(p, player.position, PACE, dt);
      else cast.rest(p, dt);
    }
    const reach = player.onFoot ? CAUGHT.foot : CAUGHT.camel,
      stuck = least > reach && Math.abs(least - chase.least) < dt * 0.1;
    chase.least = least;
    chase.away = least > LOST.far || player.flying || stuck ? chase.away + dt : 0;
    chase.near = least < reach && !player.flying ? chase.near + dt : 0;
    if (chase.away > LOST.seconds) end(gameWord('free'));
    else if (chase.near > 0.7) end(gameWord('fined')(hear.fine(FINE)));
  }
  /** Whoever gallops into somebody scares the whole street. */
  function bump(dt) {
    bumped = Math.max(0, bumped - dt);
    const { position: p, speed, heading } = ctx.rider.state;
    if (bumped || speed < BUMP.speed || ctx.player !== ctx.rider.state) return;
    const x = p.x + Math.sin(heading) * 1.4,
      z = p.z + Math.cos(heading) * 1.4;
    for (const q of ctx.modules.people?.people ?? []) {
      if (q.puppet || Math.abs(q.x - x) > BUMP.reach || Math.abs(q.z - z) > BUMP.reach || Math.hypot(q.x - x, q.z - z) > BUMP.reach)
        continue;
      bumped = BUMP.rest;
      api.offend(1);
      return;
    }
  }

  const api = {
    /** 0 to 3, in whole stars. */
    get alarm() {
      return Math.ceil(alarm);
    },
    get guards() {
      return chase?.guards ?? [];
    },
    offend(by) {
      if (chase) {
        chase.away = 0;
        return;
      }
      alarm = Math.min(MOST, alarm + by);
      fading = FORGET;
      if (alarm >= MOST) call();
      else if (alarm >= MOST - 1 && alarm - by < MOST - 1) hear.alarm(gameWord('careful'));
    },
    update(dt) {
      if (chase) hunt(dt);
      else if (alarm > 0 && (fading -= dt) <= 0) {
        alarm = Math.max(0, alarm - 1);
        fading = FORGET;
      }
      bump(dt);
    },
  };
  return api;
}
