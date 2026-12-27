/**
 * How the eye comes down into each place, in metres of that place (+X north, +Y up, +Z east). path: [eye, looking at, seconds
 * from the start]; the last stretch leads to wherever the rider's own view is. haze: how thick the air is at the top, which
 * hides where the scene ends. Much higher than this the places show that they were built to be seen from a saddle.
 */
export const ARRIVALS = {
  tashkent: {
    haze: 0.0052,
    path: [
      [[268, 100, 176], [120, 0, 0], 0],
      [[232, 38, 112], [150, 8, 24], 2.5],
    ],
  },
  river: {
    haze: 0.004,
    path: [
      [[34, 72, 74], [-24, 0, -150], 0],
      [[12, 26, 30], [-40, 2, -110], 2.5],
    ],
  },
  steppe: {
    haze: 0.0034,
    path: [
      [[24, 118, 110], [0, 0, -190], 0],
      [[10, 36, 46], [2, 6, -160], 2.5],
    ],
  },
  inn: {
    haze: 0.0026,
    path: [
      [[46, 104, 16], [0, 2, -205], 0],
      [[14, 34, 30], [0, 8, -190], 2.5],
    ],
  },
  pass: {
    haze: 0.003,
    path: [
      [[14, 108, 70], [-6, 14, -150], 0],
      [[1, 42, 14], [-10, 12, -130], 2.5],
    ],
  },
  samarkand: {
    haze: 0.0032,
    path: [
      [[-86, 124, 318], [-4, 4, 40], 0],
      [[-52, 44, 262], [-14, 14, 40], 2.5],
    ],
  },
};
/** Seconds from the start until the visitor sees with the rider's eyes. */
export const LANDED = 4.6;

/** Compass directions in which the flight over the map must end, so that it goes on the same way over the place. */
export const BEARINGS = Object.fromEntries(
  Object.entries(ARRIVALS).map(
    ([
      id,
      {
        path: [[eye, look]],
      },
    ]) => [id, (Math.atan2(look[2] - eye[2], look[0] - eye[0]) * 180) / Math.PI],
  ),
);
