import { clamp } from '../actors/camel/math.js';
import { patiently } from '../core/download.js';

const FILMS = import.meta.glob('./tours/*.js');
const MOMENT = 0.05; // seconds over which a speed is measured
export const EYES_UP = 0.9; // metres from the carpet to the eyes
const WIDER = { usual: 9, calm: 3 }; // degrees the view opens at full rush

export const widerAt = (speed, calm = false) => (calm ? WIDER.calm : WIDER.usual) * clamp(speed / 34, 0, 1) ** 2;

export const filmOf = async (id) => (await patiently(FILMS[`./tours/${id}.js`])).default;

/** A smooth curve through keys [seconds, x, y, z], as fast between two of them as their times say. */
export function curve(keys) {
  const slope = (i, c) => {
    const a = keys[Math.max(0, i - 1)],
      b = keys[Math.min(keys.length - 1, i + 1)];
    return (b[c] - a[c]) / (b[0] - a[0]);
  };
  return (t, out) => {
    const i = clamp(
        keys.findLastIndex((key) => key[0] <= t),
        0,
        keys.length - 2,
      ),
      a = keys[i],
      b = keys[i + 1],
      span = b[0] - a[0];
    const k = (t - a[0]) / span,
      kk = k * k,
      kkk = kk * k;
    const at = (c) =>
      a[c] * (2 * kkk - 3 * kk + 1) +
      b[c] * (3 * kk - 2 * kkk) +
      slope(i, c) * span * (kkk - 2 * kk + k) +
      slope(i + 1, c) * span * (kkk - kk);
    return out.set(at(1), at(2), at(3));
  };
}

/**
 * How the guided flight of a place begins and ends, for whoever carries the eye there and on from there. Both are
 * { position: [x, y, z] of the carpet, heading, speed over the ground, rise, yaw and pitch of the eyes, wider: degrees more view }.
 * Heading 0 looks toward +z, a quarter turn toward +x; yaw is the absolute direction of the eyes in the same measure.
 */
export async function endsOf(id) {
  const film = await filmOf(id),
    way = curve(film.way),
    look = curve(film.look),
    last = film.way.at(-1)[0];
  const place = () => ({
    set(x, y, z) {
      return Object.assign(this, { x, y, z });
    },
  });
  const read = (t, from) => {
    const at = way(t, place()),
      a = way(from, place()),
      b = way(from + MOMENT, place()),
      aim = look(t, place());
    const dx = b.x - a.x,
      dz = b.z - a.z,
      ax = aim.x - at.x,
      az = aim.z - at.z,
      speed = Math.hypot(dx, dz) / MOMENT;
    return {
      position: [at.x, at.y, at.z],
      heading: Math.atan2(dx, dz),
      speed,
      rise: (b.y - a.y) / MOMENT,
      yaw: Math.atan2(ax, az),
      pitch: Math.atan2(aim.y - at.y - EYES_UP, Math.hypot(ax, az)),
      wider: widerAt(speed),
    };
  };
  return { begin: read(0, 0), end: read(last, last - MOMENT) };
}
