import { box, heap, lathe, pole, rod } from '../kit/shapes.js';
import { plank } from '../kit/joinery.js';
import { basket, jar } from '../goods/pieces.js';
import { cart } from '../square/carts.js';
import { LAYOUT } from '../../layout.js';
import { bricks } from './scaffold.js';

const { khanaqah: K } = LAYOUT,
  SIDE = 17.8;

/** Half-built cells along a side wall: cross walls of different heights, the first vaults, planks for the masons. */
function cells(k, side) {
  const r = k.rnd,
    wall = side * (K.width / 2 - 1.2);
  for (let i = 0; i <= 8; i++) {
    const z = -4.6 - i * 4.5,
      high = r.pick([1.1, 1.9, 2.7, 3.4]);
    k.tile('brick_plain', box(4.2, high, 0.6, { bevel: 0 }), wall - side * 2.1, 0, z);
    if (i === 8) break;
    k.tile('brick_plain', box(0.6, high * r.range(0.5, 1), 1.4, { bevel: 0 }), wall - side * 3.9, 0, z - 1);
    if (r.chance(0.35)) plank(k, 0.5, 0.06, 4.6, wall - side * 2.6, high, z - 2.2, { tint: 0xd8bc98 });
  }
}

/** Behind the unfinished front: cells going up along the walls, and the stores of the building site. */
export function buildLodgeYard(k) {
  const r = k.rnd;
  for (const side of [-1, 1]) {
    cells(k, side);
    for (let i = 0; i < 4; i++) {
      bricks(k, side * SIDE + r.around(0, 2), 0, -8 - i * 9, r.int(5, 9), r.int(4, 6), r.int(8, 20), r.around(0, 0.3));
    }
    k.solid(heap(1.7, 1, 16, 5, side + 3), { layer: 'ground', tint: 0xd8bc94 }, side * (SIDE - 3), -0.02, -13);
    k.solid(heap(1.2, 0.8, 14, 5, side + 7), { layer: 'powder', tint: 0xe6ddcc }, side * (SIDE + 1), -0.02, -30);
    for (let i = 0; i < 8; i++) {
      const x = side * SIDE + (i % 4) * 0.24,
        y = 0.1 + Math.floor(i / 4) * 0.2;
      k.solid(rod([x, y, -20.5], [x + r.around(0, 0.3), y, -26.5], 0.1, 6), { layer: 'log' });
    }
    k.solid(
      lathe(
        [
          [1.6, 0],
          [1.5, 0.25],
          [1.2, 0.28],
          [1.1, 0.12],
          [0, 0.12],
        ],
        18,
        { wobble: 0.06 },
      ),
      { layer: 'mud' },
      side * (SIDE - 2),
      0,
      -36,
    );
    for (let i = 0; i < 3; i++) jar(k, side * (SIDE + 2), 0, -17 - i * 0.8, { h: 0.7 });
    basket(k, side * (SIDE - 1), 0, -34, { r: 0.35, h: 0.35 });
  }
  cart(k, -SIDE + 1, 0, -19, 0.4, { load: (c, y) => bricks(c, 0, y, -0.2, 4, 6, 4) });
  // masons' poles still stand round the drum of the dome
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2,
      x = Math.cos(a) * 11.4,
      z = -25 + Math.sin(a) * 11.4;
    if (Math.abs(x) < 10.6 && Math.abs(z + 25) < 10.6) continue;
    k.solid(pole(0.09, 0.07, 15, 6), { layer: 'log' }, x, 0, z);
  }
}
