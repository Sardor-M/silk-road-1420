import { box, heap, lathe, mudBox, pole, rod } from '../kit/shapes.js';
import { Kit } from '../kit/site.js';
import { rng } from '../kit/random.js';
import { awning, joists, MUD, shift, wall } from '../kit/joinery.js';
import { basket, carpet, jar } from '../goods/pieces.js';
import { dryingLine, parapets, shopDome } from '../street/roofs.js';
import { cart, fodder, trough } from './carts.js';
import { LAYOUT } from '../../layout.js';

const { caravanserai: C } = LAYOUT,
  HALF = C.depth / 2,
  BACK = -C.width + 1.5,
  DEEP = 7.5,
  HIGH = 5.2;

/** Sacks and bales as they came off the camels. */
function stack(k, x, z, count) {
  const r = k.rnd;
  for (let i = 0; i < count; i++) {
    const style = { layer: r.pick(['sack', 'sack', 'stripes', 'cloth']), tint: r.pick([0xffffff, 0xe0c8a0, 0xb8603c]), shift: shift(k) };
    k.solid(
      box(1, 0.5, 0.62, { bevel: 0.1 }),
      style,
      x + ((i % 3) - 1) * 1.05 + r.around(0, 0.1),
      Math.floor(i / 3) * 0.48,
      z + r.around(0, 0.15),
      r.around(0, 0.2),
    );
  }
}

/** A range of rooms along one wall of the yard: rounded doorways below, small domes above. The kit's +z looks into the yard. */
function range(k, long) {
  const r = k.rnd,
    tint = r.pick(MUD),
    n = Math.round(long / 4.6);
  wall(k, long, HIGH, DEEP, 0, 0, -DEEP / 2, { tint, block: false });
  parapets(k.within(0, 0, -DEEP / 2), long, DEEP, HIGH - 0.05, tint, 0.6);
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * long;
    k.solid(box(2.6, 3.2, 0.08, { bevel: 0 }), { layer: 'clay', tint: 0x1c140e }, x, 0, 0.02);
    k.solid(box(3, 0.24, 0.3), { layer: 'log' }, x, 3.2, 0.05);
    shopDome(k, x, HIGH, -DEEP / 2 - 0.4, 1.55);
    if (r.chance(0.6)) stack(k, x + r.around(0, 0.8), 1, 2);
  }
  joists(k, long - 0.4, HIGH - 0.5, -0.2, 0.35, { gap: 0.9, r: 0.07 });
}

/** The caravanserai's yard: rooms and stables round a well, fodder on the roofs, carts, bales and an awning for the cooks. */
export function buildInnYard(site) {
  const k = new Kit(site, site.chunk('inn-yard'), site.frame(C.x - C.width / 2, C.z, -Math.PI / 2), rng('inn-yard'));
  range(k.within(0, 0, BACK + DEEP), C.depth - 2);
  const side = -BACK - DEEP - 5;
  range(k.within(-HALF + DEEP + 1, 0, -5 - side / 2, Math.PI / 2), side);
  range(k.within(HALF - DEEP - 1, 0, -5 - side / 2, -Math.PI / 2), side);

  k.solid(mudBox(C.depth - 3, 0.12, -BACK - 5, 3), { layer: 'ground', tint: 0xe8d4b4 }, 0, -0.04, (BACK - 5) / 2);
  k.tile(
    'brick_plain',
    lathe(
      [
        [1.5, 0],
        [1.5, 0.8],
        [1.1, 0.82],
        [1.1, 0.1],
      ],
      20,
    ),
    2,
    0,
    -24,
  );
  k.water(
    lathe(
      [
        [1.1, 0.3],
        [0, 0.3],
      ],
      14,
    ),
    2,
    0,
    -24,
  );
  for (const s of [-1, 1]) k.solid(pole(0.09, 0.08, 2.3, 7), { layer: 'log' }, 2 + s * 1.35, 0, -24);
  k.solid(rod([0.5, 2.25, -24], [3.5, 2.25, -24], 0.07, 7), { layer: 'log' });
  trough(k, 7, 0, -24, 0.1, 4.6);
  trough(k, -5, 0, -22, 1.5, 4);
  for (const [x, z, turn] of [
    [-15, -16, 0.6],
    [16, -15, 2.4],
    [14, -33, 1.2],
  ])
    cart(k, x, 0, z, turn);
  for (const [x, z, size] of [
    [-17, -33, 1.6],
    [19, -26, 1.3],
    [-8, -36, 1.1],
  ])
    fodder(k, x, 0, z, size);
  for (const [x, z] of [
    [-11, -28],
    [10, -12],
    [-6, -12],
    [20, -34],
    [-20, -22],
    [6, -34],
  ]) {
    stack(k, x, z, 7);
  }
  const cooks = k.within(-20, 0, -14);
  awning(cooks, { w: 6, y0: 3, y1: 2.6, z0: -2, z1: 2, style: { layer: 'stripes', shift: shift(k) }, sag: 0.1 });
  for (let i = 0; i < 4; i++) jar(cooks, -2 + i * 1.2, 0, -1, { h: 0.7 });
  basket(cooks, 1, 0, 0.6, { r: 0.35, h: 0.4 });
  for (const x of [-4, 0.5]) carpet(k.within(x, 0.1, -17, [-Math.PI / 2, 0, 0.2]), 0, 0.9, 0, { w: 1.7, h: 2.6, sway: 0 });

  const roof = k.within(0, HIGH, BACK + DEEP / 2 - 2.2);
  for (const [x, size] of [
    [-24, 1.5],
    [-19, 1.1],
    [12, 1.6],
  ]) {
    k.solid(heap(size, size, 12, 5, x + 40), { layer: 'mat' }, x, HIGH, BACK + 1.9);
  }
  dryingLine(roof, 22, 0, 0, 6);
}
