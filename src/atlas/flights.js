import { SPOTS } from './areas.js';
import { stretch } from './road.js';
import { BEARINGS } from './arrivals.js';

const clamp = (v) => Math.min(1, Math.max(0, v)),
  mix = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const turnTo = (from, to) => from + ((((to - from) % 360) + 540) % 360) - 180;

/** Kilometres from the ground at which the clouds have closed. Nearer than this the satellite picture would look coarse. */
const LOWEST = 7.5;

/** The part of a flight after which it circles, if the place below is not ready yet. */
const HOLD = { down: 0.78, along: 0.72, across: 0.76 };
/** Thin mist while the map and the place show through each other, and how much of the map is seen, at the end of a flight. */
const MIST = 0.5;
const parting = (u, from) => ({
  veil: MIST * smooth(from - 0.08, mix(from, 1, 0.4), u) * smooth(1, mix(from, 1, 0.6), u),
  shown: smooth(1, from, u),
});

/**
 * Down from wherever the visitor looks to the clouds over a place. at(u) for u 0..1 gives the eye and what time has done:
 * year 0..1, front (kilometres of land already changed), veil 0..1, hour 0..1 and days raced through.
 */
export function flightDown(start, id) {
  const end = SPOTS[id],
    bearing = turnTo(start.bearing, BEARINGS[id]),
    first = start.distance;
  return {
    seconds: 5.8 + 0.5 * Math.max(0, Math.log(first / 400)),
    hold: HOLD.down,
    at(u) {
      const e = u * u * (1.75 - 0.75 * u),
        distance = first * (LOWEST / first) ** e,
        left = (distance - LOWEST) / (first - LOWEST);
      const near = 1 - left ** 1.5; // above 1 the place moves to the middle of the screen while it grows
      const steep = mix(start.tilt, 63, smooth(0, 0.45, u));
      return {
        lon: mix(start.lon, end.lon, near),
        lat: mix(start.lat, end.lat, near),
        distance,
        tilt: mix(steep, 24, smooth(0.45, 1, u)),
        bearing: mix(start.bearing, bearing, smooth(0.1, 0.95, u)),
        year: 0.93 * clamp((u - 0.04) / 0.96) ** 0.9,
        front: 6 * 700 ** clamp((u - 0.27) / 0.45) - 7,
        ...parting(u, 0.85),
        hour: smooth(0.3, 0.8, u),
        days: 3 * smooth(0.12, 0.78, u),
      };
    },
  };
}

/** A way along the road: at(k) for k 0..1 gives [lon, lat]. */
function wayAlong(from, to) {
  const line = stretch(from, to),
    lengths = [0];
  for (let i = 1; i < line.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot((line[i][0] - line[i - 1][0]) * 0.76, line[i][1] - line[i - 1][1]));
  }
  const at = (k) => {
    const want = k * lengths.at(-1),
      i = Math.max(
        1,
        lengths.findIndex((l) => l >= want),
      ),
      t = (want - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    return [0, 1].map((n) => mix(line[i - 1][n], line[i][n], clamp(t)));
  };
  return { at, course: (Math.atan2((SPOTS[to].lon - SPOTS[from].lon) * 0.76, SPOTS[to].lat - SPOTS[from].lat) * 180) / Math.PI };
}

/** Low over the land of 1420 from one place to the next, while the days of the ride go by. */
export function flightAlong(from, to, days) {
  const { at: along, course } = wayAlong(from, to),
    last = turnTo(course, BEARINGS[to]);
  return {
    seconds: 7,
    hold: HOLD.along,
    at(u) {
      const [lon, lat] = along(smooth(-0.12, 1, u));
      const distance = mix(34, 78, smooth(0, 0.45, u)) * (LOWEST / 78) ** smooth(0.5, 1.02, u);
      return {
        lon,
        lat,
        distance,
        tilt: mix(25, 32, smooth(0, 0.5, u)),
        bearing: mix(course, last, smooth(0.45, 1, u)),
        year: 1,
        front: 1e5,
        shown: parting(u, 0.85).shown,
        veil: Math.max(1 - smooth(0, 0.22, u), parting(u, 0.85).veil),
        hour: smooth(0.2, 0.85, u),
        days: days * smooth(0.12, 0.85, u),
      };
    },
  };
}

/** The height and slant at which the map takes over from a place and hands over to the next: the horizon stays where it was. */
const LOW = { distance: 15, tilt: 13 };

/**
 * The flight of the tour, up from the carpet's own course, along the road and down to the course of the next flight.
 *   start    the eye if it is over the map already; otherwise the flight begins in the place and the map shows through
 *   leaving, arriving   compass directions of both flights over the places
 */
export function flightAcross({ from, to, days, leaving, arriving }, start = null) {
  const { at: along, course } = wayAlong(from, to),
    [lon0, lat0] = along(0);
  const first = start ?? { lon: lon0, lat: lat0, bearing: leaving, ...LOW };
  const ahead = turnTo(first.bearing, course),
    last = turnTo(ahead, arriving);
  return {
    seconds: 7.7,
    hold: HOLD.across,
    at(u) {
      const [lon, lat] = along(mix(u, smooth(0, 1, u), 0.6)),
        left = smooth(0.5, 0, u),
        end = parting(u, 0.84);
      const rise = mix(Math.log(first.distance), Math.log(70), smooth(-0.06, 0.46, u));
      return {
        lon: lon + (first.lon - lon0) * left,
        lat: lat + (first.lat - lat0) * left,
        distance: Math.exp(rise + Math.log(LOW.distance / 70) * smooth(0.46, 1.04, u)),
        tilt: mix(mix(first.tilt, 31, smooth(0, 0.42, u)), LOW.tilt, smooth(0.55, 1, u)),
        bearing: mix(mix(first.bearing, ahead, smooth(0.02, 0.5, u)), last, smooth(0.5, 0.98, u)),
        year: 1,
        front: 1e5,
        shown: start ? end.shown : Math.min(smooth(0, 0.13, u), end.shown),
        veil: start ? end.veil : Math.max(end.veil, MIST * smooth(0, 0.07, u) * smooth(0.24, 0.09, u)),
        hour: smooth(0.2, 0.8, u),
        days: days * smooth(0.12, 0.8, u),
      };
    },
  };
}

/** Up out of a place, back to today and to the whole road. */
export function flightUp(id, view) {
  const from = SPOTS[id],
    to = view.overview(),
    tilt = view.naturalTilt(to.distance),
    bearing = turnTo(0, BEARINGS[id]);
  return {
    seconds: 5.5,
    at(u) {
      const e = smooth(-0.1, 1, u),
        distance = 16 * (to.distance / 16) ** e,
        near = 1 - (1 - distance / to.distance) / (1 - 16 / to.distance);
      return {
        lon: mix(from.lon, to.lon, near),
        lat: mix(from.lat, to.lat, near),
        distance,
        tilt: mix(38, tilt, smooth(0, 0.8, u)),
        bearing: mix(bearing, 0, smooth(0, 0.8, u)),
        year: 1 - smooth(0.1, 0.8, u),
        front: 6 * 700 ** clamp((0.8 - u) / 0.6) - 7,
        veil: 1 - smooth(0, 0.3, u),
        shown: 1,
        hour: 1 - smooth(0.05, 0.6, u),
        days: 0,
      };
    },
  };
}
