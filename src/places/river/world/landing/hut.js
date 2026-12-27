import { pole, rod, sheet } from '../../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../../world/bazaar/kit/joinery.js';
import { bundle, lerp, matting, palisade, thatch } from '../making/reed.js';

/** Half the width of the door. */
const DOOR = 0.42;

/**
 * A fishermen's hut: a frame of tied reed bundles, walls of reed matting, a steep roof thatched in rows. Faces +z.
 * Small huts of reed and matting are known along the lower river much later; 1420 is a guess.
 */
export function hut(k, { w = 3.4, d = 4.2, wall = 1.55, ridge = 2.75 } = {}) {
  const W = w / 2,
    D = d / 2,
    jamb = lerp(ridge, wall, DOOR / W);
  for (const x of [-W, W]) {
    for (const z of [-D, 0, D]) bundle(k, [x, -0.2, z], [x, wall, z], 0.085);
    k.solid(rod([x, wall, -D - 0.25], [x, wall, D + 0.3], 0.05, 7), { layer: 'log', shift: shift(k) });
  }
  for (const z of [-D, D]) bundle(k, [0, -0.2, z * 0.99], [0, ridge, z * 0.99], 0.075, 5);
  bundle(k, [0, ridge, -D - 0.3], [0, ridge, D + 0.35], 0.08, 6);

  // corner to corner around the hut, with a gap for the door
  const walls = [
    [[-W, D], [-W, -D], wall, wall, 0xf0dcb0],
    [[W, -D], [W, D], wall, wall, 0xe4cfa2],
    [[-W, -D], [0, -D], wall, ridge, 0xead4a8],
    [[0, -D], [W, -D], ridge, wall, 0xe0ca9c],
    [[-W, D], [-DOOR, D], wall, jamb, 0xf0dcb0],
    [[DOOR, D], [W, D], jamb, wall, 0xead4a8],
  ];
  for (const [a, b, h0, h1, tint] of walls) {
    matting(k, a, b, h0, h1, tint);
    // the palisade stands outside, to the left of its line
    if (a[1] === D && b[1] === D) palisade(k, b, a, h1, h0);
    else palisade(k, a, b, h0, h1);
  }
  for (const x of [-0.45, 0.45]) k.solid(pole(0.04, 0.035, 1.95, 7), { layer: 'log' }, x, 0, D + 0.03);
  // a hanging mat for a door, half drawn aside
  const folds = (u, v) => [DOOR * (u - 1) + 0.05 * Math.sin(v * 3), 1.85 - 1.75 * v, D + 0.06 + 0.035 * Math.sin(u * 9)];
  const curtain = sheet(folds, 8, 6, 0.5, 1.8);
  k.cloth(curtain, { layer: 'sack', tint: 0xc4baa0, sway: (_x, y) => (0.25 * (1.9 - y)) / 1.9 });

  thatch(k, { half: W + 0.38, ridge: ridge + 0.1, eaves: wall - 0.24, back: -D - 0.36, front: D + 0.42 });
  bundle(k, [0, ridge + 0.17, -D - 0.45], [0, ridge + 0.17, D + 0.5], 0.1, 9);
  k.collideBox(0, 0, w + 0.3, d + 0.2);
}
