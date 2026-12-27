import { clamp, damp, smooth, wrapAngle } from '../actors/camel/math.js';
import { curve, EYES_UP, filmOf } from './film.js';
import { getLanguage } from '../ui/text.js';

const EVERY = 0.02; // seconds between two checks of the way
const AROUND = 42; // checks before and after which a way already makes room
const PASSES = 6; // room made for one thing can lead into the next, so the way is checked again
const MIST = { density: 0.009, first: 2.4, last: 2 }; // thin air at the ends of a flight that comes from the place before
const HEADSTART = 0.7; // seconds during which keys that are still held do not end the flight

/** The guided flight of a place. Its file holds way and look, keys of [seconds, x, y, z], and say, the captions. */
export async function createTour(ctx, space, state) {
  const { Vector3 } = ctx.THREE,
    film = await filmOf(ctx.place.id);
  const way = curve(film.way),
    look = curve(film.look),
    seconds = film.way.at(-1)[0];
  const end = way(seconds, new Vector3()),
    drift = way(seconds - 0.05, new Vector3())
      .sub(end)
      .multiplyScalar(-20);
  const ahead = look(seconds, new Vector3()).sub(end),
    gaze = { yaw: 0, pitch: 0 };
  const at = new Vector3(),
    before = new Vector3(),
    aim = new Vector3(),
    away = new Vector3();
  const captions = ctx.params.hud ? film.say : [];
  let t = 0,
    pace = 1,
    held = false,
    since = 0,
    lifts = null,
    spoken = null,
    facing = 0,
    onward = false;
  let joining = { left: 0, seconds: 1, hump: 0 };

  /** Where a wall has been put in the way since it was drawn up, the way bends over or under it. */
  function clearTheWay() {
    const room = (_, i) => {
      const { x, y, z } = whereAt(Math.min(seconds, i * EVERY), at),
        least = Math.max(y, space.floor(x, z));
      if (space.free(x, least, z)) return least - y;
      const up = space.above(x, least, z) - y,
        down = space.beneath(x, least, z) - y;
      return Math.abs(down) < up ? down : up;
    };
    const around = (list, i) => list.slice(Math.max(0, i - AROUND), i + AROUND + 1);
    lifts = Array.from({ length: Math.ceil(seconds / EVERY) + 1 }, () => 0);
    for (let pass = 0; pass < PASSES; pass++) {
      const needed = lifts.map(room);
      if (!needed.some(Boolean)) return;
      const widest = needed.map((_, i) => around(needed, i).reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0));
      lifts = lifts.map((lift, i) => lift + around(widest, i).reduce((sum, v) => sum + v, 0) / around(widest, i).length);
    }
  }

  function liftAt(time) {
    if (!lifts) return 0;
    const i = clamp(time / EVERY, 0, lifts.length - 1),
      a = Math.floor(i),
      b = Math.min(lifts.length - 1, a + 1);
    return lifts[a] + (lifts[b] - lifts[a]) * (i - a);
  }

  /** Beyond its last moment a flight that leads onward goes on as it was. */
  function whereAt(time, out) {
    if (time > seconds) out.copy(end).addScaledVector(drift, time - seconds);
    else way(time, out);
    out.y += liftAt(time);
    return out;
  }

  function speak() {
    const line = captions.find((c) => t >= c.at && t < c.at + c.for) ?? null;
    if (line === spoken) return;
    spoken = line;
    ctx.events.emit('guide', line && line[getLanguage()]);
  }

  /** Turns the head toward what the flight wants to show. */
  function watch(dt) {
    if (t <= seconds) look(t, aim).sub(state.position);
    else aim.copy(ahead);
    const yaw = Math.atan2(aim.x, aim.z),
      pitch = Math.atan2(aim.y - EYES_UP, Math.hypot(aim.x, aim.z));
    facing += wrapAngle(yaw - facing) * (1 - Math.exp(-3.2 * dt));
    gaze.yaw = wrapAngle(facing - state.heading);
    gaze.pitch = damp(gaze.pitch, clamp(pitch, -0.95, 0.8), 3.2, dt);
  }

  return {
    seconds,
    gaze,
    get progress() {
      return Math.min(1, t / seconds);
    },
    get onward() {
      return onward;
    },
    /** How thick the mist is through which the flight comes in and goes. */
    get mist() {
      const first = film.fromMist ? 1 - smooth(0, MIST.first, t) : 0,
        last = onward ? smooth(seconds - MIST.last, seconds, t) : 0;
      return MIST.density * Math.max(first, last);
    },
    get done() {
      return t >= seconds;
    },
    /** What the visitor asked for. True as soon as they want to fly themselves. */
    get left() {
      return since > HEADSTART && ctx.input.state.fly.taken;
    },
    /**
     * where: the carpet's own place when it is in the air already, otherwise null and the flight begins with a cut.
     * leads: true when another place follows, then it never slows down at its end.
     */
    begin(where, leads) {
      onward = leads;
      if (t >= seconds) t = 0;
      since = 0;
      held = false;
      pace = 1;
      if (space.ready) clearTheWay();
      whereAt(t, at);
      if (where) {
        away.subVectors(where, at);
        const far = away.length();
        joining = { left: 1, seconds: clamp(far / 24, 1.2, 7), hump: far > 12 ? Math.min(24, far * 0.25) : 0 };
      } else {
        joining.left = 0;
        state.position.copy(at);
        whereAt(t + 0.1, before).sub(at);
        state.heading = Math.atan2(before.x, before.z);
        state.speed = Math.hypot(before.x, before.z) / 0.1;
        state.rise = before.y / 0.1;
        state.turn = state.bank = 0;
        look(t, aim).sub(at);
        facing = Math.atan2(aim.x, aim.z);
        gaze.pitch = Math.atan2(aim.y - EYES_UP, Math.hypot(aim.x, aim.z));
      }
    },
    hold(on) {
      held = on;
    },
    quiet() {
      if (spoken) {
        spoken = null;
        ctx.events.emit('guide', null);
      }
    },
    update(dt) {
      if (dt <= 0) return;
      if (!lifts && space.ready) clearTheWay();
      since += dt;
      pace = damp(pace, held ? 0 : 1, 2.5, dt);
      before.copy(state.position);
      // the start waits a little for a carpet that comes from far away
      t = Math.min(onward ? Infinity : seconds, t + dt * pace * (1 - 0.6 * joining.left));
      whereAt(t, at);
      if (joining.left > 0) {
        joining.left = Math.max(0, joining.left - dt / joining.seconds);
        const k = smooth(0, 1, joining.left);
        at.addScaledVector(away, k);
        at.y = space.above(at.x, at.y + joining.hump * 4 * k * (1 - k), at.z);
      }
      state.position.copy(at);
      settle(dt);
      watch(dt);
      speak();
    },
  };

  function settle(dt) {
    const dx = at.x - before.x,
      dz = at.z - before.z,
      run = Math.hypot(dx, dz),
      old = state.heading;
    if (run / dt > 0.8) state.heading += wrapAngle(Math.atan2(dx, dz) - state.heading) * (1 - Math.exp(-5 * dt));
    state.turn = damp(state.turn, (state.heading - old) / dt, 5, dt);
    state.speed = damp(state.speed, run / dt, 6, dt);
    state.rise = damp(state.rise, (at.y - before.y) / dt, 4, dt);
    state.bank = damp(state.bank, clamp(-state.turn * (0.1 + state.speed * 0.006), -0.26, 0.26), 3, dt);
    state.low = 1 - smooth(1.2, 9, at.y - ctx.heightAt(at.x, at.z));
    state.distance += run;
  }
}
