import { LAYOUT } from '../../layout.js';
import { WIND } from '../air.js';
import { onRoad } from '../plan.js';
import { clamp01, lerp, smoothstep, noise2 } from '../../../../world/landscape/noise.js';

/**
 * The story of the storm as one number, `at`:
 *   0..1  the wall of dust comes nearer     1  it reaches the rider
 *   1..2  inside                            2  it lets go
 *   2..3  the air clears and the wall moves away behind
 * Riding along the road moves it on, and time helps: nobody waits for it, misses it or is trapped in it. It runs
 * backward only before a carpet that outruns it, and a jump (reset, a shared link) sets it anew from the place.
 */
const { arrives, gone } = LAYOUT.storm;
const GUST = 15; // seconds from one gust to the next
/** The front runs a little slower than a carpet at full speed, so somebody in the air can race it. */
const FRONT = 24;
/** The longest that the front can still be outrun: beyond this moment the visitor is in the dust. */
const CAUGHT = 1.05;
/** Metres from the rider to the wall, by `at`. */
const DISTANCE = [
  [0, 7600],
  [0.25, 4700],
  [0.45, 2900],
  [0.62, 1750],
  [0.76, 950],
  [0.87, 430],
  [0.95, 140],
  [1, 10],
  [1.05, -160],
];
const DUST = [0.47, 0.285, 0.14],
  CLEARING = [1.12, 0.96, 0.72];

const curve = (points, x) => {
  let i = 1;
  while (i < points.length - 1 && points[i][0] < x) i++;
  const [a, u] = points[i - 1],
    [b, v] = points[i],
    t = clamp01((x - a) / (b - a));
  return Math.exp(lerp(Math.log(u + 200), Math.log(v + 200), t)) - 200;
};

/** The moment at which the wall stands this many metres away. */
function momentOf(distance) {
  let early = 0,
    late = CAUGHT;
  for (let i = 0; i < 22; i++) {
    const middle = (early + late) / 2;
    if (curve(DISTANCE, middle) > distance) early = middle;
    else late = middle;
  }
  return (early + late) / 2;
}

export function createStorm(ctx, visitor) {
  let held = ctx.params.storm;
  let at = 0,
    inside = 0,
    closing = 0,
    clock = 0,
    night = ctx.sky.time === 'night' ? 1 : 0,
    told = { out: -1 };

  /** Where the storm is for somebody who has ridden this far at a walk. */
  const byRoad = (along) => (along < arrives ? along / arrives : along < gone ? 1 + (along - arrives) / 190 : 3);

  /** In the air the wall is a real thing with a speed of its own: fly at it, or race it. */
  function race(dt, along) {
    const gap = curve(DISTANCE, at),
      { x, y } = visitor.velocity,
      toward = -(x * WIND.x + y * WIND.y),
      awake = gap < 900 ? 1 : smoothstep(120, 260, along);
    const next = gap - ((FRONT + 0.12 * Math.max(0, gap)) * awake + toward) * dt;
    at = Math.max(momentOf(next), Math.min(1.01, along / arrives));
  }

  function advance(dt) {
    const { position: p, jumped, flying } = visitor,
      { along } = onRoad(p.x, p.z),
      speed = Math.min(14, visitor.velocity.length());
    if (jumped) {
      at = Math.max(0, byRoad(along));
      inside = Math.max(0, at - 1) * 85;
      return;
    }
    if (flying && at < CAUGHT - 0.002) return race(dt, along);
    if (at < 1) {
      // while somebody lingers the wall comes on by itself, but only near the cistern does it come all the way
      const most = lerp(0.42, 1.01, smoothstep(170, 300, along));
      at = Math.max(at, along / arrives, Math.min(most, at + dt / 210));
    } else if (at < 2) {
      inside += dt;
      at += dt * (0.0066 + 0.0021 * speed + 0.018 * smoothstep(60, 95, inside));
      at = Math.max(at, 1 + (along - arrives - 60) / (gone - arrives - 60));
    } else at = Math.min(3, at + dt * (0.01 + 0.006 * speed));
  }

  function weather(dt, t) {
    const into = smoothstep(0.93, 1.04, at),
      out = smoothstep(1.86, 2.12, at),
      gust = 0.5 + 0.4 * noise2(t / 6.5, 3.1, 5) + 0.2 * noise2(t / 1.9, 9.1, 6);
    // inside, gust after gust shuts the view for some seconds; the middle one is the worst
    clock = at > 1 && at < 2 ? clock + dt : 0;
    const phase = clock % GUST,
      heavy = 0.72 + 0.28 * smoothstep(1.2, 1.4, at) * (1 - smoothstep(1.62, 1.8, at));
    closing = into * (1 - smoothstep(1.76, 1.92, at)) * heavy * smoothstep(1.5, 5, phase) * (1 - smoothstep(10.5, 13.5, phase));
    const dust = at < 1.86 ? Math.max(0.05 * smoothstep(0.6, 0.93, at), into * 0.93) : lerp(0.93, 0, smoothstep(1.86, 2.2, at));
    const wind =
      lerp(0.26, 0.55, smoothstep(0.55, 0.93, at)) * (1 - into) +
      into * lerp(0.72 + 0.14 * gust + 0.14 * closing, 0.3, smoothstep(1.9, 2.5, at));
    const dark = ctx.sky.time === 'night' ? 1 : 0;
    night += Math.max(-dt / 5, Math.min(dt / 5, dark - night));
    if (Math.abs(out - told.out) > 0.02 || Math.abs(night - told.night) > 0.02)
      told = { out, night, color: DUST.map((v, i) => lerp(v, CLEARING[i], out) * (1 - 0.7 * night)) };
    ctx.sky.setWeather({ dust, wind, color: told.color });
  }

  return {
    get at() {
      return at;
    },
    /** 0..1: the sky is hidden by dust. */
    get closed() {
      return smoothstep(0.95, 1.06, at) * (1 - smoothstep(1.8, 2.15, at));
    },
    /** 0..1: how far a gust has closed the view. */
    get closing() {
      return closing;
    },
    /** 0..1: the rider is in the dust. */
    get inside() {
      return smoothstep(0.97, 1.05, at) * (1 - smoothstep(1.82, 2.0, at));
    },
    /** 0..1: the sun has gone down toward the evening, unseen. */
    get turned() {
      return smoothstep(1.35, 1.7, at);
    },
    /** 0..1: the clean golden light after the storm. */
    get gold() {
      return smoothstep(1.88, 2.2, at);
    },
    /** 0 by day, 1 at night: dust under the moon does not glow. */
    get night() {
      return night;
    },
    /** Metres to the front of the wall, minus once it has passed. When it has gone by, the same wall moves away behind. */
    get distance() {
      return at < 1.5 ? curve(DISTANCE, at) : 0;
    },
    get behind() {
      return at > 1.95 ? lerp(350, 6500, clamp01((at - 1.95) / 1.05)) : 0;
    },
    /** How hard sand is blowing over the ground, 0..1. */
    get blowing() {
      return smoothstep(0.86, 1.0, at) * (1 - smoothstep(1.92, 2.25, at));
    },
    /** Keeps the storm at one moment, or with null lets it go on. */
    hold(v) {
      held = v;
    },
    update(dt, t) {
      if (held !== null) at = held;
      else advance(dt);
      weather(dt, t);
    },
  };
}
