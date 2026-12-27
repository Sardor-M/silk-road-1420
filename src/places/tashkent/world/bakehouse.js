import { ball, box, lathe, mudBox, pole, rod, sheet } from '../../../world/bazaar/kit/shapes.js';
import { plank, shift } from '../../../world/bazaar/kit/joinery.js';
import * as P from '../../../world/bazaar/goods/pieces.js';
import { STYLES } from '../../../surfaces/styles.js';

/** The kitchen under a lean-to along the left wall: from and to along z, and how far it comes out. */
const KITCHEN = { z0: -8.3, z1: -3.1, x: -1.35 };
export const TABLE = { x: -0.95, y: 0.46, z: -3.9 };

/** Lean-to with the oven block. Here x runs from the side wall into the yard. */
export function buildOven(k, half) {
  const { z0, z1 } = KITCHEN,
    reach = half - 0.16 + KITCHEN.x,
    r = k.rnd,
    wood = { layer: 'log', tint: 0xcdbca4 };
  for (const z of [z0 + 0.1, (z0 + z1) / 2, z1]) {
    k.solid(pole(0.065, 0.052, 2.2, 8), { ...wood, shift: shift(k) }, reach, 0, z);
    k.solid(rod([0.05, 2.52, z], [reach + 0.35, 2.16, z], 0.05, 7), wood);
    k.collideCircle(reach, z, 0.12);
  }
  k.solid(rod([reach, 2.17, z0 - 0.1], [reach, 2.17, z1 + 0.3], 0.055, 7), wood);
  for (let i = 0; i < 3; i++) {
    const long = (z1 - z0 + 0.5) / 3;
    k.cloth(
      sheet(
        (u, v) => [u * (reach + 0.5), 2.6 - u * 0.42 + Math.sin(v * 11 + i) * 0.012, z0 - 0.1 + (i + v) * long * 1.02],
        8,
        6,
        reach + 0.5,
        long,
      ),
      { layer: 'mat', tint: r.pick([0xf4e4c4, 0xe4d0a8]), shift: shift(k), sway: 0.02 },
    );
  }

  // the oven: a clay jar laid on its side in a block of mud, with its mouth at the height of the hands
  const block = { layer: 'mud', tint: 0xecd8bc, warp: 0.04, care: 0.7 },
    oz = -6.75;
  k.solid(mudBox(1.15, 0.62, 2.5, 0.4, false), { ...block, shift: shift(k) }, 0.62, -0.05, oz);
  k.solid(
    lathe(
      [
        [0.72, 0],
        [0.7, 0.3],
        [0.58, 0.58],
        [0.34, 0.74],
        [0, 0.78],
      ],
      22,
      { wobble: 0.04 },
    ),
    block,
    0.55,
    0.52,
    oz + 0.35,
  );
  const mouth = k.within(1.2, 0.9, oz + 0.35, [0, Math.PI / 2, 0]);
  mouth.solid(
    lathe(
      [
        [0.4, -0.16],
        [0.4, 0.02],
        [0.34, 0.07],
        [0.285, 0.05],
        [0.27, -0.06],
        [0.33, -0.3],
        [0.2, -0.5],
        [0, -0.52],
      ],
      26,
    ),
    { layer: 'clay', tint: 0x9a7252, rough: 1.2 },
    0,
    0,
    0,
    [Math.PI / 2, 0, 0],
  );
  mouth.solid(ball(0.24, 0.05, 14, 5), { layer: 'lumpy', tint: 0xd8541c, glow: 0.5 }, 0, -0.24, -0.26);
  for (let i = 0; i < 16; i++)
    mouth.detail(
      ball(0.03, 0.025, 6, 4),
      { layer: 'lumpy', tint: r.pick([0x2a211c, 0xc84a18, 0x8a8078]) },
      r.around(0, 0.2),
      -0.19,
      -0.26 + r.around(0, 0.16),
    );
  mouth.mark('soot', 0, 0.5, 0.0, { size: 0.95 });
  k.mark('soot', 0.03, 1.9, oz + 0.4, { size: 1.5, warp: 0.075, face: k.f.heading + Math.PI / 2, strength: 0.7 });
  k.collideBox(0.62, oz, 1.2, 2.5);

  // the ledge beside it: a bowl of water, the round pad for slapping loaves in, an iron hook, salt and seeds
  P.bowl(k, 0.92, 0.57, oz - 0.75, { r: 0.13, h: 0.08, style: { layer: 'clay', tint: 0xb67a50 } });
  k.detail(
    lathe(
      [
        [0, 0],
        [0.13, 0],
        [0.16, 0.04],
        [0.12, 0.09],
        [0, 0.1],
      ],
      16,
    ),
    STYLES.felt,
    0.55,
    0.58,
    oz - 0.82,
  );
  k.detail(rod([0.3, 0.6, oz - 1.05], [1.05, 0.6, oz - 1.12], 0.009, 6), STYLES.iron);
  P.bowl(k, 0.3, 0.57, oz - 0.6, { r: 0.07, h: 0.05, what: 'salt' });
  P.bowl(k, 0.32, 0.57, oz - 0.95, { r: 0.07, h: 0.05, what: 'cumin' });

  k.solid(box(1.5, 0.014, 1.1, { bevel: 0.004 }), { layer: 'mat', shift: shift(k) }, 2.05, 0.02, -5.3, 0.45);

  P.sack(k, 0.42, 0, -4.95, { r: 0.27, h: 0.6, what: 'salt' });
  P.sack(k, 0.4, 0, -4.35, { r: 0.24, h: 0.45, what: 'salt' });
  k.detail(
    lathe(
      [
        [0.19, 0],
        [0.2, 0.09],
        [0.185, 0.09],
        [0.18, 0.01],
        [0, 0.008],
      ],
      24,
    ),
    { layer: 'planks', tint: 0xd8b48c },
    0.72,
    0.03,
    -4.55,
    [0, 0, 1.15],
  );
  P.jar(k, 0.42, 0, -3.65, { h: 0.72, kind: 1 });
  P.jar(k, 0.88, 0, -3.45, { h: 0.5, kind: 0 });
  k.collideBox(0.5, -4.2, 0.95, 2.0);
  const shelf = k.within(0.02, 0, -4.4, Math.PI / 2);
  plank(shelf, 1.7, 0.045, 0.26, 0, 1.45, 0.18, { tint: 0xc8a888 });
  for (const s of [-1, 1]) shelf.solid(rod([s * 0.7, 1.2, 0.03], [s * 0.7, 1.45, 0.26], 0.018, 6), wood);
  P.bowl(shelf, -0.6, 1.495, 0.18, { r: 0.11, h: 0.07, style: { layer: 'porcelain', tint: 0x4a9a9a, rough: 0.9 } });
  P.bowl(shelf, -0.6, 1.525, 0.18, { r: 0.11, h: 0.07, style: { layer: 'porcelain', tint: 0x4a9a9a, rough: 0.9 } });
  P.dish(shelf, -0.22, 1.5, 0.12, { r: 0.13, lean: 0.3 });
  P.jar(shelf, 0.15, 1.495, 0.18, { h: 0.2, kind: 0 });
  P.jar(shelf, 0.38, 1.495, 0.19, { h: 0.16, kind: 2 });
  P.oilLamp(shelf, 0.65, 1.495, 0.18);
  for (const [x, what] of [
    [-0.5, 'garlic'],
    [0.05, 'onion'],
    [0.5, 'onion'],
  ])
    P.garland(shelf, x, 1.42, 0.24, { h: 0.55, what });
  for (const z of [-3.4, -4.6, -5.6])
    P.herbs(k, reach - 0.1, 2.1, z, { h: r.range(0.26, 0.36), tint: r.pick([0x7a7a48, 0x8a8450, 0x6a6e40]) });
}

/** Loaves on a cloth, some dough still rising under another one. */
export function buildTable(k) {
  const r = k.rnd,
    { y } = TABLE;
  for (const a of [-1, 1])
    for (const b of [-1, 1]) k.solid(pole(0.042, 0.036, y - 0.04, 6), { layer: 'log', tint: 0xd8c4a4 }, a * 0.68, 0, b * 0.3);
  plank(k, 1.6, 0.045, 0.8, 0, y - 0.05, 0, { tint: 0xd8bc98 });
  k.cloth(
    sheet(
      (u, v) => {
        const x = (u - 0.5) * 1.35,
          s = (v - 0.5) * 1.15,
          over = Math.max(0, Math.abs(s) - 0.41);
        return [x, y + 0.004 - over * 0.95 + Math.sin(x * 19 + s * 7) * 0.002, Math.sign(s) * (Math.min(0.41, Math.abs(s)) + over * 0.12)];
      },
      16,
      22,
      1.35,
      1.15,
    ),
    { layer: 'cloth', tint: 0xe8dcc4 },
  );
  for (let i = 0; i < 3; i++)
    for (let l = 0; l < 4 - i; l++)
      P.bread(k, -0.42 + i * 0.29, y + 0.008 + l * 0.04, -0.14 + r.around(0, 0.02), { r: 0.135, turn: r.next() * 6 });
  P.bread(k, -0.36, y + 0.008, 0.2, { r: 0.13, turn: 2 });
  // one is broken and half eaten
  k.detail(
    lathe(
      [
        [0, 0],
        [0.08, 0.002],
        [0.1, 0.02],
        [0.08, 0.04],
        [0, 0.02],
      ],
      12,
      { wobble: 0.4, seed: 4 },
    ),
    { layer: 'crust', tint: 0xf4e0c0 },
    0.02,
    y + 0.008,
    0.26,
  );
  for (let i = 0; i < 14; i++)
    k.detail(ball(0.004, 0.003, 4, 3), { layer: 'crust' }, r.around(0.08, 0.14), y + 0.007, 0.24 + r.around(0, 0.08));
  k.detail(
    lathe(
      [
        [0, 0],
        [0.05, 0],
        [0.052, 0.012],
        [0.02, 0.016],
        [0.018, 0.07],
        [0.03, 0.09],
        [0, 0.095],
      ],
      14,
    ),
    { layer: 'planks', tint: 0xb8946f },
    0.52,
    y + 0.008,
    0.14,
  );
  P.ewer(k, 0.55, y + 0.006, -0.2, { h: 0.26 });
  k.collideBox(0, 0, 1.6, 0.8);
}
