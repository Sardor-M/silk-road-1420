/** Colours of stone, cloth and wood, linear. */
export const STONE = [
  [0.42, 0.34, 0.24],
  [0.33, 0.265, 0.19],
  [0.48, 0.4, 0.28],
  [0.38, 0.28, 0.19],
  [0.29, 0.245, 0.19],
];
export const BONE = [0.62, 0.55, 0.42],
  WOOD = [0.3, 0.21, 0.13];
/** Madder red and undyed wool. */
export const RAGS = [
  [0.36, 0.085, 0.06],
  [0.62, 0.55, 0.42],
  [0.17, 0.115, 0.075],
  [0.44, 0.36, 0.25],
];

/** One colour, lighter or darker. */
export const shade = (r, color, from, to) => {
  const k = r.range(from, to);
  return color.map((c) => c * k);
};
