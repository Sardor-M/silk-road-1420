/**
 * Close-up detail, shared by every layer that is made of the same stuff. The painter and the site both read this
 * list, so the order here is the order in the texture array.
 *   size  metres covered by one repeat
 *   deep  metres between the lowest and the highest point
 */
export const GRAINS = {
  plaster: { size: 0.5, deep: 0.0022 },
  earth: { size: 0.4, deep: 0.004 },
  wood: { size: 0.32, deep: 0.0011 },
  crease: { size: 0.7, deep: 0.007 },
  silk: { size: 0.16, deep: 0.0005 },
  wool: { size: 0.14, deep: 0.0022 },
  metal: { size: 0.24, deep: 0.0003 },
  ware: { size: 0.2, deep: 0.0004 },
  fibre: { size: 0.12, deep: 0.0007 },
};
export const GRAIN_NAMES = Object.keys(GRAINS);
