import { ball, box, heap, lathe, mudBox, rod } from '../kit/shapes.js';
import { Kit } from '../kit/site.js';
import { rng } from '../kit/random.js';
import { awning, plank, shift } from '../kit/joinery.js';
import { basket, jar, lantern } from '../goods/pieces.js';
import { cart } from '../square/carts.js';
import { LAYOUT } from '../../layout.js';
import { buildKhanaqah } from './building.js';
import { buildLodgeYard } from './yard.js';
import { bricks, buildCrane, buildScaffold } from './scaffold.js';

/** The lodge opposite the madrasa, as a building site. Kit: +z looks at the square, x = 8 - world x. */
export function buildKhanaqahSite(site) {
  const { x, z, depth } = LAYOUT.khanaqah,
    k = new Kit(site, site.chunk('khanaqah'), site.frame(x, z - depth / 2, Math.PI), rng('khanaqah'));
  buildKhanaqah(k);
  buildScaffold(k);
  buildCrane(k, -18.2, 9.4, 2.72);
  ground(k);
  buildLodgeYard(new Kit(site, site.chunk('lodge-yard'), k.f, rng('lodge-yard')));
  for (const [a, y, b] of [
    [-3.4, 7.0, 3.6],
    [6.0, 7.0, 3.6],
  ])
    lantern(k, a, y - 0.4, b, { size: 1.6, kind: 0, rope: 1.6 });
  k.lamp(-3.4, 6.7, 3.9, { intensity: 24, range: 13 });
  k.lamp(6, 6.7, 3.9, { intensity: 24, range: 13 });
}

/** Stacks of bricks: place, bricks along, across and up, turn. */
const STACKS = [
  [-24.5, 5, 9, 5, 22, 0.05],
  [-24.2, 7.6, 7, 4, 13, -0.1],
  [22.2, 8.6, 8, 5, 18, 0.1],
  [12.4, 9.8, 5, 4, 9, 0.5],
];

/** Brick stacks, lime pits, tiles and tools between the scaffold and the square. */
function ground(k) {
  const r = k.rnd;
  for (const [x, z, a, d, h, t] of STACKS) {
    bricks(k, x, 0, z, a, d, h, t);
    k.collideBox(x, z, a * 0.285 + 0.1, d * 0.285 + 0.1);
  }
  for (let i = 0; i < 46; i++) {
    const a = r.pick([
      [-22, 6.8],
      [20, 7.6],
      [10.5, 9.6],
    ]);
    k.detail(
      box(0.27, 0.052, 0.27, { bevel: 0.005 }),
      { layer: 'clay', tint: r.pick([0xc49a70, 0xb98a60]), rough: 1.2 },
      a[0] + r.around(0, 2.4),
      0,
      a[1] + r.around(0, 1.2),
      [r.around(0, 0.1), r.next() * 6, r.around(0, 0.1)],
    );
  }

  // lime pits: a mud rim, wet lime inside, hoes and baskets around
  for (const [x, z, s] of [
    [19.4, 11.4, 1.35],
    [16.2, 11.9, 1.0],
  ]) {
    k.solid(
      lathe(
        [
          [s * 1.2, -0.02],
          [s * 1.12, 0.2],
          [s * 0.98, 0.26],
          [s * 0.88, 0.2],
          [s * 0.82, 0.06],
        ],
        22,
        { wobble: 0.08, seed: x },
      ),
      { layer: 'mud' },
      x,
      0,
      z,
    );
    k.solid(
      lathe(
        [
          [s * 0.86, 0.1],
          [s * 0.5, 0.115],
          [0, 0.1],
        ],
        20,
        { wobble: 0.05 },
      ),
      { layer: 'clay', tint: 0xf0ece2, rough: 0.35 },
      x,
      0,
      z,
    );
    k.solid(rod([x + 0.3, 0.12, z], [x + 1.5, 1.35, z + 0.5], 0.022, 5), { layer: 'log' });
    k.collideCircle(x, z, s * 1.05);
  }
  k.solid(heap(1.15, 0.8, 18, 6, 4), { layer: 'powder', tint: 0xe6ddcc }, 22.6, -0.02, 12.2);
  k.collideCircle(22.6, 12.2, 0.95);
  k.solid(heap(1.5, 0.95, 18, 6, 9), { layer: 'ground', tint: 0xd8bc94 }, -28.6, -0.02, 7.2);
  k.collideCircle(-28.6, 7.2, 1.2);

  // new tiles in wooden racks, under a mat roof
  const m = k.within(9.2, 0, 11.0, 0.06);
  awning(m, { w: 5.2, y0: 2.9, y1: 2.4, z0: -1.3, z1: 1.3, style: { layer: 'mat', shift: shift(k) }, sag: 0.04 });
  for (const s of [-1, 1]) {
    m.solid(rod([s * 2.55, 0, -1.3], [s * 2.55, 2.95, -1.3], 0.045, 6), { layer: 'log' });
    m.collideCircle(s * 2.55, -1.3, 0.08);
    m.collideCircle(s * 2.55, 1.3, 0.08);
  }
  m.solid(rod([-2.7, 2.9, -1.3], [2.7, 2.9, -1.3], 0.035, 6), { layer: 'log' });
  const glazes = ['turquoise_glaze', 'girih_stars', 'strap_border', 'bannai_diagonal'];
  for (let c = 0; c < 4; c++) {
    const x = -1.8 + c * 1.2;
    m.solid(box(1.05, 0.1, 0.85), { layer: 'planks' }, x, 0, -0.1);
    for (let i = 0; i < 9; i++) {
      m.tile(
        i % 3 ? 'turquoise_glaze' : glazes[c],
        box(0.92, 0.045, 0.03, { bevel: 0.004 }),
        x,
        0.1,
        -0.42 + i * 0.075,
        [-0.12, 0, 0],
        [1, 9 + ((i * c) % 4), 1],
      );
    }
  }
  for (const [x, h] of [
    [-2.0, 7],
    [-1.2, 4],
    [0.9, 6],
    [1.8, 9],
  ]) {
    for (let i = 0; i < h; i++) {
      m.tile(
        i % 2 ? 'turquoise_glaze' : 'girih_stars',
        box(0.42, 0.028, 0.42, { bevel: 0.003 }),
        x + r.around(0, 0.012),
        i * 0.031,
        0.85 + r.around(0, 0.012),
        r.around(0, 0.05),
      );
    }
  }
  m.collideBox(0, 0.15, 4.9, 2.0);

  // timber, baskets of mortar, water jars, a cart of brick
  for (let i = 0; i < 9; i++) {
    k.solid(
      rod(
        [-9.5 + r.around(0, 0.3), 0.1 + Math.floor(i / 4) * 0.19, 10.2 + (i % 4) * 0.21],
        [-15.2 + r.around(0, 0.4), 0.1 + Math.floor(i / 4) * 0.19, 10.4 + (i % 4) * 0.21],
        0.1,
        7,
      ),
      { layer: 'log', shift: shift(k) },
    );
  }
  k.collideBox(-12.3, 10.6, 6, 1.0);
  for (const [x, z] of [
    [14.2, 8.2],
    [14.9, 8.5],
    [-20.9, 6.2],
    [-8.6, 8.4],
  ]) {
    basket(k, x, 0, z, { r: 0.24, h: 0.24 });
    k.detail(ball(0.22, 0.07), { layer: 'powder', tint: 0xd8cfc0 }, x, 0.17, z);
  }
  for (const [x, z] of [
    [17.8, 9.6],
    [18.4, 9.9],
  ])
    jar(k, x, 0, z, { h: 0.62 });
  cart(k, -5.6, 0, 11.6, 1.95, { load: (c, y) => bricks(c, 0, y, -0.2, 4, 6, 5) });
  plank(k, 1.1, 0.06, 0.4, 12.4, 0.5, 11.9, { tint: 0xd8bc98 });
  k.solid(mudBox(1.6, 0.5, 0.8, 0.4), { layer: 'mud', warp: 0.05 }, 12.4, 0, 12.0);
  k.collideBox(12.4, 12.0, 1.7, 0.9);
}
