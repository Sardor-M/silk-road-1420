/**
 * How far the carpet flies in each place, in metres of that place. Past these lines it turns back by itself.
 * high: above the lowest ground. Beyond, the places show where they end.
 */
const RANGES = {
  tashkent: { minX: -150, maxX: 250, minZ: -100, maxZ: 125, high: 110 },
  river: { minX: -325, maxX: 45, minZ: -230, maxZ: 5, high: 80 },
  steppe: { minX: -130, maxX: 130, minZ: -690, maxZ: 5, high: 115 },
  inn: { minX: -72, maxX: 72, minZ: -300, maxZ: 5, high: 100 },
  pass: { minX: -70, maxX: 78, minZ: -432, maxZ: -20, high: 100 },
  samarkand: { minX: -110, maxX: 120, minZ: -84, maxZ: 236, high: 115 },
};
/** Metres past the line at which the carpet can go no further. */
export const SOFT = 40;

export function rangeOf({ id, layout: { playable } }) {
  return RANGES[id] ?? { ...playable, high: 90 };
}
