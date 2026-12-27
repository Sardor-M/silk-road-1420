/**
 * The light over the map. `today` is a clear late morning; the others are the hours of the places as seen from high above.
 * sun: compass direction and height in degrees. veil: light and shaded side of the clouds the flight goes through.
 */
export const HOURS = {
  today: {
    sun: [128, 40],
    light: [1.0, 0.96, 0.88],
    shade: [0.4, 0.46, 0.58],
    haze: [0.5, 0.66, 0.9],
    power: 1.0,
    veil: [
      [0.95, 0.96, 0.97],
      [0.66, 0.74, 0.85],
    ],
  },
  dawn: {
    sun: [98, 13],
    light: [1.25, 0.86, 0.56],
    shade: [0.34, 0.37, 0.52],
    haze: [0.82, 0.66, 0.58],
    power: 0.92,
    veil: [
      [1.0, 0.87, 0.74],
      [0.62, 0.57, 0.68],
    ],
  },
  day: {
    sun: [145, 42],
    light: [1.06, 0.96, 0.8],
    shade: [0.42, 0.45, 0.52],
    haze: [0.62, 0.72, 0.86],
    power: 1.0,
    veil: [
      [0.97, 0.95, 0.91],
      [0.7, 0.74, 0.8],
    ],
  },
  dust: {
    sun: [176, 34],
    light: [1.1, 0.9, 0.64],
    shade: [0.46, 0.42, 0.38],
    haze: [0.8, 0.66, 0.48],
    power: 0.95,
    veil: [
      [0.9, 0.76, 0.56],
      [0.64, 0.5, 0.35],
    ],
  },
  dusk: {
    sun: [256, 9],
    light: [1.3, 0.66, 0.36],
    shade: [0.3, 0.28, 0.44],
    haze: [0.78, 0.5, 0.42],
    power: 0.86,
    veil: [
      [0.97, 0.76, 0.6],
      [0.55, 0.45, 0.55],
    ],
  },
  night: {
    sun: [165, 48],
    light: [0.34, 0.44, 0.7],
    shade: [0.09, 0.12, 0.22],
    haze: [0.08, 0.12, 0.24],
    power: 0.42,
    veil: [
      [0.19, 0.24, 0.38],
      [0.055, 0.075, 0.14],
    ],
  },
};

/** The hour in which each place opens. */
export const HOUR_OF = { tashkent: 'day', river: 'dawn', steppe: 'dust', inn: 'night', pass: 'dawn', samarkand: 'dusk' };
