import { box, lathe, pole, tube } from '../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../world/bazaar/kit/joinery.js';
import { cart, fodder, trough } from '../../../world/bazaar/square/carts.js';
import * as P from '../../../world/bazaar/goods/pieces.js';
import { row } from './plots.js';
import { firewood } from './yardthings.js';
import { buildPond } from './pond.js';
import { SQUARE } from '../layout.js';

/** Where the camel drivers sit down to eat. */
export const MEAL = { x: 32.5, z: 18.2 };
/** The old mulberry with a seat round it. */
export const SEAT = { x: 24, z: -14 };

/** Open ground between the market and the city wall: houses round it, a pond under old trees, carts and loads. */
export function buildSquare(site) {
  const { x0, x1, z0, z1 } = SQUARE;
  row(site, 'square-w', [x0 + 1, z0], [x1, z0], ['gate', 'house', 'silk', 'upper', 'house', 'gate', 'house'], 'sw');
  row(site, 'square-e', [x1, z1], [x0 + 1, z1], ['house', 'gate', 'upper', 'yard', 'house', 'gate', 'house'], 'se');
  row(site, 'square-n', [x1, z0], [x1, -8.2], ['house', 'gate'], 'n1');
  row(site, 'square-n', [x1, 8.2], [x1, z1], ['house', 'gate', 'house'], 'n2');
  buildPond(site);
  trees(site);
  carts(site);
  meal(site.kit('square-goods', MEAL.x, MEAL.z, 0.3, 'meal'));
  tethers(site.kit('square-mid', -7.6, 14.75, 0, 'tethers'));
}

function trees(site) {
  site.trees.push({ ...SEAT, height: 11.5, kind: 'mulberry' });
  const seat = site.kit('square-mid', SEAT.x, SEAT.z, 0, 'seat');
  seat.solid(
    lathe(
      [
        [1.7, -0.1],
        [1.65, 0.36],
        [1.5, 0.44],
        [0.5, 0.42],
      ],
      20,
      { wobble: 0.05 },
    ),
    { layer: 'mud', tint: 0xf4e8d8, warp: 0.05 },
  );
  seat.collideCircle(0, 0, 1.7);
  for (const [x, z, height, kind] of [
    [-4, -19.5, 10, 'elm'],
    [37, 24, 9.5, 'mulberry'],
    [-6.5, 9, 9, 'mulberry'],
  ]) {
    site.trees.push({ x, z, height, kind });
    site.collideCircle(site.frame(x, z), 0, 0, 0.7);
  }
}

function carts(site) {
  const k = site.kit('square-mid', 0, 0, 0, 'carts');
  const bales = (m, y) => {
    for (const [x, z, layer] of [
      [-0.28, -0.85, 0],
      [0.3, -0.8, 0],
      [-0.25, 0.05, 0],
      [0.28, 0.1, 0],
      [0, -0.4, 1],
    ])
      P.bale(m, x, y + layer * 0.5, z, { r: 0.29, h: 0.72 });
  };
  cart(k, 31, 0, -20.6, 0.5, { load: bales });
  cart(k, 1.2, 0, -22.6, -1.75, { load: bales });
  fodder(k, -10.4, 0, 19.6, 1.1);
  fodder(k, 40.5, 0, 20.2, 1.2);
  firewood(k.within(2.5, 0, 28.6, Math.PI), 0, 0, 2.4, 1.3);
}

/** Bread, fruit and water on a rug. */
function meal(k) {
  k.solid(box(2.0, 0.014, 2.5, { bevel: 0.004 }), { layer: 'carpetA' }, 0, 0.004, 0);
  k.solid(box(0.9, 0.006, 1.2, { bevel: 0.002 }), { layer: 'stripes' }, 0, 0.02, 0);
  for (const [x, z] of [
    [-0.2, 0.3],
    [0.18, -0.1],
    [-0.1, -0.35],
  ])
    P.bread(k, x, 0.03, z, { r: 0.14 });
  P.ewer(k, 0.28, 0.026, 0.35, { h: 0.3 });
  P.bowl(k, -0.28, 0.026, -0.05, { what: 'apricot' });
  P.melon(k, 0.22, 0.026, -0.45, { r: 0.11 });
}

/** A long trough, with a rope between posts for the animals that drink. */
function tethers(k) {
  trough(k, -2.2, 0, 0, Math.PI / 2, 4.2);
  const rope = [];
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 2.5;
    k.solid(pole(0.07, 0.055, 1.15, 7), { layer: 'log', tint: 0xcdbca4, shift: shift(k) }, 0, 0, z);
    k.collideCircle(0, z, 0.12);
    rope.push([0, 0.95, z]);
    if (i < 3) rope.push([0, 0.83, z + 1.25]);
  }
  k.solid(tube(rope, 0.016, 5), { layer: 'sack', tint: 0xa88a60 });
}
