/**
 * The layers of the shared texture array. The painter and the site both read this list, so the order here is the
 * order in the array.
 *   file    picture shared with another layer, where it is not the layer's own name
 *   size    metres covered by one repeat (null: the UVs already run 0..1)
 *   rough   roughness in the hollows and on the high points
 *   bump    strength of the relief
 * What the eye sees from close by:
 *   grain   [name in src/surfaces/grains.js, relief, tone], and `along: 'v'` where the painted grain runs along u
 *   deep    metres of apparent depth (parallax)
 *   edge    metres over which corners are rounded and worn
 *   sheen   light caught by loose fibres at a flat angle
 *   mud     how much rain, damp, salt and falling plaster it shows
 *   span    metres covered by 0..1 where size is null
 */
export const LAYERS = {
  mud: { size: 2.4, rough: [0.98, 0.9], bump: 3.4, grain: ['plaster', 1, 1], deep: 0.004, edge: 0.035, mud: 1 },
  brickmud: { size: 1.7, rough: [0.98, 0.9], bump: 7, grain: ['earth', 0.8, 0.8], deep: 0.013, edge: 0.03, mud: 0.55 },
  planks: { size: 2.4, rough: [0.92, 0.62], bump: 5, grain: ['wood', 1, 1], deep: 0.004, edge: 0.007 },
  carved: { size: 0.5, rough: [0.95, 0.5], bump: 8, grain: ['wood', 0.8, 0.8], deep: 0.007, edge: 0.007 },
  mat: { size: 1.0, rough: [0.98, 0.6], bump: 6, grain: ['fibre', 0.8, 1], deep: 0.004, edge: 0.004, sheen: 0.2 },
  cloth: { size: 0.3, rough: [0.98, 0.86], bump: 2.5, grain: ['crease', 0.8, 0.8], edge: 0.004, sheen: 0.45 },
  stripes: { size: 0.8, rough: [0.82, 0.52], bump: 1.4, grain: ['silk', 1, 0.8], edge: 0.004, sheen: 0.5 },
  ikat: { size: 0.9, rough: [0.62, 0.36], bump: 1, grain: ['silk', 1, 0.8], edge: 0.004, sheen: 0.6 },
  brocade: { size: 0.4, rough: [0.7, 0.34], bump: 2.4, grain: ['silk', 0.7, 0.6], edge: 0.004, sheen: 0.6 },
  carpetA: { size: null, span: 1.8, rough: [1, 0.92], bump: 2.5, grain: ['wool', 0.8, 1], sheen: 0.7 },
  carpetB: { size: null, span: 1.8, rough: [1, 0.92], bump: 2.5, grain: ['wool', 0.8, 1], sheen: 0.7 },
  powder: { size: 0.22, rough: [1, 0.96], bump: 2.5, grain: ['earth', 0.25, 0.3] },
  lumpy: { size: 0.24, rough: [0.95, 0.6], bump: 9, grain: ['ware', 1, 1], deep: 0.006 },
  crust: { size: null, span: 0.3, rough: [0.85, 0.5], bump: 7, grain: ['earth', 0.3, 0.6] },
  porcelain: { size: null, span: 0.6, rough: [0.13, 0.07], bump: 0.6, grain: ['ware', 0.35, 0.4] },
  hammered: { size: 0.18, rough: [0.26, 0.2], bump: 2.2, grain: ['metal', 0.5, 1], edge: 0.003 },
  sack: { size: 0.26, rough: [1, 0.92], bump: 5, grain: ['fibre', 0.8, 0.8], deep: 0.002, sheen: 0.5 },
  wicker: { size: 0.3, rough: [0.95, 0.55], bump: 10, grain: ['fibre', 0.9, 1], along: 'v', deep: 0.006 },
  clay: { size: 0.6, rough: [0.85, 0.72], bump: 1.3, grain: ['ware', 1, 1], edge: 0.004 },
  ground: { size: 3.2, rough: [1, 0.82], bump: 6, grain: ['earth', 1, 1], deep: 0.012, edge: 0.012, mud: 0.2 },
  log: { size: 0.7, rough: [0.96, 0.7], bump: 4.5, grain: ['wood', 1, 1], along: 'v', deep: 0.003, edge: 0.01 },
  lattice: { size: 0.62, rough: [0.95, 0.55], bump: 8, grain: ['wood', 0.6, 0.6] },
  engraved: { file: 'trims', size: 0.32, rough: [0.7, 0.2], bump: 3, grain: ['metal', 0.4, 1] },
  endgrain: { file: 'trims', size: 1.2, rough: [0.98, 0.8], bump: 3, grain: ['wood', 0.4, 0.5], edge: 0.008 },
  melon: { size: null, span: 0.8, rough: [0.75, 0.5], bump: 3, grain: ['ware', 1, 1] },
};
/** Name of the picture that a layer is painted from. */
export const pictureOf = (name) => LAYERS[name].file ?? name;
export const LAYER_NAMES = Object.keys(LAYERS);
export const LAYER_INDEX = Object.fromEntries(LAYER_NAMES.map((name, i) => [name, i]));
