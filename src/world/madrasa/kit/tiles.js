let tiles = null;

/** Called once before anything is built: sizes always come from the tiles module itself. */
export function useTiles(module) {
  tiles = module;
}

/** Repeat size in metres; the building's own plain materials count as 1 x 1. */
export const tileOf = (name) => (tiles.names.includes(name) ? tiles.size(name) : { w: 1, h: 1 });

/** Star pattern for a small spandrel: three repeats wide, a rosette on the axis, the top row cut through its centres. */
export function starField(half, top, x0 = 0) {
  const k = (2 * half) / (3 * tileOf('girih_stars').w);
  return (x, y) => [(x - x0) / k, (y - top) / k];
}
