import { clamp, damp, lerp, smooth, wrapAngle } from '../actors/camel/math.js';
import { SOFT } from './ranges.js';

const CRUISE = 12,
  FAST = 24,
  RUSH = 34,
  SLOWEST = 3; // metres a second
const PICK_UP = 13; // how quickly W and S change the pace, metres a second squared
const TURN = [1.45, 0.72]; // radians a second, hovering and at full rush
const CLIMB = 17,
  SINK = 13; // metres a second
const AHEAD = 1.9; // seconds the carpet looks ahead
const STREET = 13; // metres above the ground below which it would rather go round than over
const FEELERS = [0.13, -0.13, 0.28, -0.28, 0.46, -0.46, 0.8, -0.8, 1.3, -1.3];
const CLOSE = 0.7; // seconds before a wall at which the carpet no longer waits for you to turn
const UNREAD = 48; // metres it stays up while nobody knows yet what is solid
const DUCK = 0.2; // metres it can dip within one small step
const BACK = 12,
  BACKWARD = 6; // metres it remembers, and how fast it backs out of a dead end
const DEEP = 2; // metres it sinks on the spot to get under something
const HEADROOM = 2.35; // metres above the feet of somebody below

/**
 * How the carpet moves. It glides ahead by itself, goes over whatever is in its way, keeps to a street or an arch while it is low,
 * and comes back to the height it was given. steer: 1 left .. -1 right, climb and lift: 1 up .. -1 down.
 */
export function createFlight(ctx, space, range) {
  const { Vector3 } = ctx.THREE;
  const state = {
    flying: true,
    onFoot: false,
    position: new Vector3(),
    heading: 0,
    speed: 0,
    turn: 0,
    distance: 0,
    pace: CRUISE,
    rise: 0,
    rush: 0,
    bank: 0,
    blocked: 0,
    low: 0,
  };
  const p = state.position;
  let level = 0,
    crowd = [],
    look = 0,
    aside = 0,
    coming = false,
    escape = null,
    retreat = 0;
  const trail = []; // where it came from, the last point first

  /** Heads of people and backs of camels near by. The carpet leaves them their hats. */
  function watchCrowd(dt) {
    if ((look -= dt) > 0) return;
    look = 0.2;
    const near = (q) => Math.abs(q.x - p.x) < 45 && Math.abs(q.z - p.z) < 45;
    const people = (ctx.modules.people?.people ?? []).filter(near).map((q) => ({ x: q.x, z: q.z, top: (q.y ?? 0) + HEADROOM }));
    const beasts = [...(ctx.place.caravan?.resting ?? []), ctx.rider.state.position].filter(near);
    crowd = [...people, ...beasts.map((q) => ({ x: q.x, z: q.z, top: ctx.heightAt(q.x, q.z) + HEADROOM + 0.9 }))];
  }

  function floorAt(x, z) {
    let floor = space.floor(x, z);
    for (const q of crowd) {
      const away = Math.hypot(q.x - x, q.z - z);
      if (away >= 3.4) continue;
      const over = lerp(q.top, space.floor(x, z), smooth(1.9, 3.4, away));
      // under an awning there may be no room above their heads
      if (over > floor && space.free(x, over, z)) floor = over;
    }
    return floor;
  }

  /** How far the way is open in a direction, at this height, up to `reach`. */
  function openWay(heading, reach) {
    const sin = Math.sin(heading),
      cos = Math.cos(heading);
    for (let s = 1; s < reach; s += 0.9) {
      const x = p.x + sin * s,
        z = p.z + cos * s,
        y = Math.max(p.y, floorAt(x, z));
      if (!space.free(x, y, z) && y - space.beneath(x, y, z) > DEEP) return s;
    }
    return reach;
  }

  /** What the way ahead asks for: a climbing speed, a turn to one side, and a share of the speed. */
  function plan(steer, rise) {
    const reach = 3.5 + state.speed * AHEAD,
      going = Math.max(state.speed, 4),
      asked = { rise, aside: 0, share: 1 };
    const height = p.y - ctx.heightAt(p.x, p.z);
    let up = -Infinity,
      down = Infinity,
      first = reach,
      ceiling = false;
    for (let s = 0.8; s < reach; s += 0.8) {
      const t = s / going,
        bend = state.heading + state.turn * t * 0.5;
      const x = p.x + Math.sin(bend) * s,
        z = p.z + Math.cos(bend) * s,
        floor = floorAt(x, z),
        y = Math.max(p.y + rise * t, floor);
      if (floor > p.y + rise * t) up = Math.max(up, (floor - p.y) / t);
      if (space.free(x, y, z)) continue;
      const over = space.above(x, y, z) + 0.4,
        under = space.beneath(x, y, z),
        dip = y - under < 2.6 && y - under < over - y;
      if (first === reach) {
        first = s;
        ceiling = dip;
      }
      if (dip) down = Math.min(down, (under - 0.1 - p.y) / t);
      else up = Math.max(up, (over - p.y) / t);
    }
    if (first < reach && height < STREET && !ceiling && up > 2.5 && (Math.abs(steer) < 0.6 || first < going * CLOSE)) {
      const ways = FEELERS.map((angle) => ({ angle, open: openWay(state.heading + angle, reach) }));
      const best = ways.reduce((a, b) => (b.open > a.open + 2 ? b : a));
      if (best.open > Math.min(reach - 1, first + 4)) {
        asked.aside = Math.sign(best.angle) * (0.55 + 1.4 * Math.abs(best.angle));
        return asked;
      }
    }
    // what comes first decides: down under an awning, or up over a wall
    if (ceiling) asked.rise = Math.max(-SINK, Math.min(rise, down));
    else asked.rise = Math.max(rise, up);
    if (asked.rise > CLIMB) {
      asked.share = Math.max(0.12, CLIMB / asked.rise);
      asked.rise = CLIMB;
    }
    return asked;
  }

  /** Past the edge of the place, how hard the carpet turns back, -1..1. */
  function homeward() {
    const x = clamp(p.x, range.minX, range.maxX),
      z = clamp(p.z, range.minZ, range.maxZ),
      past = Math.hypot(p.x - x, p.z - z);
    if (past < 0.5) return 0;
    const off = wrapAngle(Math.atan2((range.minX + range.maxX) / 2 - p.x, (range.minZ + range.maxZ) / 2 - p.z) - state.heading);
    return clamp(off * 1.6, -1, 1) * smooth(0, SOFT * 0.4, past);
  }

  /** One small step. Slides along what it meets; what is above stays above. */
  function step(dx, dy, dz) {
    const x = clamp(p.x + dx, Math.min(p.x, range.minX - SOFT), Math.max(p.x, range.maxX + SOFT));
    const z = clamp(p.z + dz, Math.min(p.z, range.minZ - SOFT), Math.max(p.z, range.maxZ + SOFT));
    const y = Math.max(p.y + dy, floorAt(x, z));
    const flat = Math.max(p.y, space.floor(x, z));
    const onward = [
      [x, y, z],
      [x, flat, z],
      [x, Math.min(y, p.y) - DUCK, z],
      [x, y + 0.5, z],
    ];
    const tries = [...onward, [p.x, y, z], [x, y, p.z], [p.x, p.y, z], [x, p.y, p.z]];
    const fits = ([a, b, c]) => b >= space.floor(a, c) - 0.01 && space.free(a, b, c);
    if (!onward.some(fits) && y - space.beneath(x, y, z) < DEEP && fits([p.x, p.y - DUCK, p.z])) {
      p.y -= DUCK;
      return true;
    }
    const free = tries.findIndex(fits);
    if (free < 0) {
      // squeezed: up is the way out, unless there is a ceiling
      const over = space.above(p.x, p.y, p.z);
      if (over > p.y) p.y = Math.min(over, p.y + 0.25);
      return false;
    }
    p.set(...tries[free]);
    return free < onward.length;
  }

  /** The most open direction; loath: metres of open way that a turn of one radian must be worth. */
  function openSide(loath) {
    const angles = Array.from({ length: 16 }, (_, i) => wrapAngle((i / 16) * Math.PI * 2));
    const worth = angles.map((angle) => openWay(state.heading + angle, 25) - Math.abs(angle) * loath);
    return angles[worth.indexOf(Math.max(...worth))];
  }

  /** Turns along the wall it brushes. In a dead end it makes up its mind once and turns round, whatever is pressed. */
  function wayOut(dt) {
    if (escape && ((escape.left -= dt) < 0 || Math.abs(wrapAngle(escape.heading - state.heading)) < 0.25)) escape = null;
    if (!escape && state.blocked > 0.6) escape = { heading: state.heading + openSide(1), left: 2.5 };
    if (escape) return clamp(wrapAngle(escape.heading - state.heading) * 3, -2.4, 2.4);
    return state.blocked > 0.12 ? clamp(openSide(7) * 2.5, -1.6, 1.6) : 0;
  }

  /** Between walls you can only steer as far as there is room. */
  function roomToSteer(steer) {
    if (Math.abs(steer) < 0.05 || p.y - ctx.heightAt(p.x, p.z) > STREET) return steer;
    const reach = 2 + state.speed * CLOSE,
      open = openWay(state.heading + Math.sign(steer) * 0.3, reach);
    return steer * smooth(0.35, 1, open / reach);
  }

  function setPace(dt, { faster, slower, rush }) {
    if (faster) state.pace = Math.min(FAST, Math.max(state.pace, SLOWEST) + PICK_UP * dt);
    else if (slower) state.pace = Math.max(0, state.pace - PICK_UP * dt);
    else if (state.pace < SLOWEST) state.pace = 0;
    state.rush = damp(state.rush, rush ? 1 : 0, rush ? 2.4 : 1.4, dt);
  }

  function update(dt, controls, gentle = 1) {
    if (dt <= 0) return;
    watchCrowd(dt);
    setPace(dt, controls);
    if (retreat > 0) {
      backOut(dt);
      return;
    }
    const { steer, climb, lift } = controls,
      wanted = lerp(state.pace, Math.max(state.pace, RUSH), state.rush) * gentle;
    const quick = clamp(state.speed / RUSH, 0, 1),
      given = climb * (3.5 + 0.42 * state.speed) + lift * 8;
    if (Math.abs(given) > 0.3) {
      level = p.y + given * 0.35;
      coming = false;
    }
    level = clamp(level, space.ready ? floorAt(p.x, p.z) : space.bottom + UNREAD, space.bottom + range.high);
    const rise = clamp((level - p.y) * (coming ? 0.35 : 1.5), -Math.min(SINK, 3 + state.speed * 0.5), CLIMB * 0.7);
    const way = plan(steer, Math.abs(given) > 0.3 ? given : rise);

    aside = damp(aside, way.aside, 6, dt);
    const back = homeward(),
      out = wayOut(dt);
    const turn = (roomToSteer(steer) * (1 - Math.abs(back)) + back + aside + out) * lerp(...TURN, quick) * gentle;
    state.turn = damp(state.turn, escape ? out : clamp(turn, -1.6, 1.6), escape ? 7 : 3.8, dt);
    state.heading += state.turn * dt;
    state.speed = damp(state.speed, wanted * way.share, way.share < 0.8 ? 4.5 : 1.3, dt);
    state.rise = damp(state.rise, way.rise, way.rise > state.rise + 3 ? 9 : 4.5, dt);
    state.bank = damp(state.bank, clamp(-state.turn * (0.1 + 0.16 * quick), -0.26, 0.26), 3.2, dt);
    travel(dt);
    state.low = 1 - smooth(1.2, 9, p.y - ctx.heightAt(p.x, p.z));
  }

  /** Remembers a point every metre. */
  function remember() {
    if (trail.length && p.distanceToSquared(trail[0]) < 1) return;
    trail.unshift(p.clone());
    if (trail.length > BACK) trail.pop();
  }

  /** Backs out the way it came, turning round meanwhile. */
  function backOut(dt) {
    const to = trail[0],
      away = p.distanceTo(to),
      run = BACKWARD * dt;
    if (away > 0.05) {
      const heading = Math.atan2(to.x - p.x, to.z - p.z);
      state.turn = damp(state.turn, clamp(wrapAngle(heading - state.heading) * 3, -2.4, 2.4), 7, dt);
      state.heading += state.turn * dt;
    }
    p.lerp(to, Math.min(1, run / Math.max(away, 0.001)));
    if (away <= run) trail.shift();
    retreat -= run;
    state.speed = damp(state.speed, SLOWEST, 4, dt);
    state.rise = damp(state.rise, 0, 4, dt);
    if (retreat <= 0 || !trail.length) {
      retreat = state.blocked = 0;
      escape = null;
      level = p.y;
    }
  }

  function travel(dt) {
    const run = state.speed * dt,
      n = Math.max(1, Math.ceil(Math.max(run, Math.abs(state.rise * dt)) / 0.35));
    const from = { x: p.x, z: p.z };
    let clear = true;
    for (let i = 0; i < n; i++) {
      clear = step((Math.sin(state.heading) * run) / n, (state.rise * dt) / n, (Math.cos(state.heading) * run) / n) && clear;
    }
    const moved = Math.hypot(p.x - from.x, p.z - from.z);
    state.distance += moved;
    if (!clear) state.speed = Math.min(state.speed, moved / dt + 4);
    state.blocked = !clear && moved < run * 0.4 ? state.blocked + dt : Math.max(0, state.blocked - dt * 2);
    if (state.blocked < 0.1) remember();
    if (state.blocked > 1.3 && trail.length > 2) retreat = BACK * 0.8;
  }

  return {
    state,
    update,
    floorAt,
    /** Comes down in a long glide to so many metres above the ground, unless the visitor wants something else. */
    settle(height) {
      level = height;
      coming = true;
    },
    rise(by) {
      level = p.y + by;
    },
    /** Takes the carpet over from another hand, as fast and as high as it goes. */
    adopt() {
      level = p.y;
      coming = false;
      Object.assign(state, { pace: Math.max(state.speed, CRUISE), rush: 0, blocked: 0 });
    },
    /** Puts the carpet somewhere, already gliding. */
    launch(at, heading, speed = CRUISE) {
      p.copy(at);
      level = p.y;
      coming = false;
      Object.assign(state, { heading, speed, pace: Math.max(speed, CRUISE), turn: 0, rise: 0, rush: 0, bank: 0, blocked: 0 });
      crowd = [];
      look = 0;
      aside = 0;
      escape = null;
      retreat = trail.length = 0;
    },
  };
}
