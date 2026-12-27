/** Share of its detail that a plant shows at a distance. `size` is its height in metres, `reach` the quality's factor. */
export const share = (size, distance, reach) => Math.min(1, ((size * reach) / Math.max(distance, 0.01)) ** 1.35);

/**
 * A crown is drawn in two ways that melt into each other: close by as thousands of small sprays, further off as whole
 * boughs painted with leaves of the same size. Below the share FAR only boughs and the main limbs are left.
 */
export const FAR = 0.42;
/** Shares between which the boughs come out among the sprays. */
export const BOUGHS = [0.92, 0.55];
/** Every bough is a pair of crossed cards. Shares between which the second cards go, while the first ones grow. */
export const PAIRS = [0.35, 0.15];
/** Below this share whole boughs are left out as well. */
export const THIN = 0.07;
/** Share of the cards that throw shadows: one for most boughs. */
export const SHADE = 0.32;
