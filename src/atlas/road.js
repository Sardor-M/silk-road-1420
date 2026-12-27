import { SPOTS } from './areas.js';

/** Bends of the old road between the places, [lon, lat]. Its exact line is a guess: down to the river, over the plain, up the Sanzar. */
const BENDS = {
  river: [
    [69.12, 41.17],
    [69.03, 40.97],
  ],
  steppe: [
    [68.74, 40.66],
    [68.6, 40.55],
  ],
  inn: [[68.28, 40.42]],
  pass: [
    [67.92, 40.13],
    [67.8, 40.1],
  ],
  samarkand: [
    [67.62, 40.0],
    [67.56, 39.9],
    [67.4, 39.83],
    [67.2, 39.76],
  ],
};

/** A smooth line through points, `each` steps between two of them. */
function curve(points, each) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    for (let k = 0; k < each; k++) {
      const t = k / each;
      out.push(
        [0, 1].map(
          (n) =>
            0.5 *
            (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3),
        ),
      );
    }
  }
  out.push(points.at(-1));
  return out;
}

const spot = (id) => [SPOTS[id].lon, SPOTS[id].lat],
  ids = Object.keys(SPOTS);
export const ROAD_LINE = curve(
  ids.flatMap((id) => [...(BENDS[id] ?? []), spot(id)]),
  10,
);

/** The stretch of road between two places that follow each other. */
export function stretch(from, to) {
  const at = (id) => ROAD_LINE.findIndex(([lon, lat]) => Math.hypot(lon - SPOTS[id].lon, lat - SPOTS[id].lat) < 1e-6);
  const [a, b] = [at(from), at(to)];
  return a < 0 || b <= a ? [spot(from), spot(to)] : ROAD_LINE.slice(a, b + 1);
}
