import { archWall, box, lathe, pole, rod } from '../kit/shapes.js';
import { Kit } from '../kit/site.js';
import { rng } from '../kit/random.js';
import { archWindow, balustrade, door, wall } from '../kit/joinery.js';
import { bale, basket, candlestick, carpet, carpetRoll, ewer, jar, lantern, lanternStand, saddle, tray } from '../goods/pieces.js';
import { cart, fodder, trough } from './carts.js';
import { LAYOUT } from '../../layout.js';
import { SEATS, TRAYS } from '../plan.js';

const { caravanserai: C } = LAYOUT,
  HALF = C.depth / 2,
  GATE = 9.4,
  BAYS = 6,
  LOW = 4.5,
  HIGH = 4.1;

/** The inn: two storeys of arches with a tall gate. In the kit, x runs along the front and +z looks at the square. */
export function buildCaravanserai(site) {
  const k = new Kit(site, site.chunk('caravanserai'), site.frame(C.x - C.width / 2, C.z, -Math.PI / 2), rng('inn')),
    r = k.rnd;
  const wing = HALF - GATE / 2,
    bay = wing / BAYS;
  for (const s of [-1, 1]) {
    for (let i = 0; i < BAYS; i++) {
      const x = s * (GATE / 2 + (i + 0.5) * bay);
      k.tile('brick_plain', archWall({ w: bay, h: LOW, aw: 3.5, spring: 2.0, rise: 1.75, depth: 0.75 }), x, 0, 0);
      k.tile('brick_plain', archWall({ w: bay, h: HIGH, aw: 3.3, sill: 0.0, spring: 1.75, rise: 1.6, depth: 0.75 }), x, LOW, 0);
      for (const side of [-1, 1]) {
        k.tile('turquoise_glaze', box(0.09, 2.2, 0.05, { bevel: 0.01 }), x + side * 2.0, 0.9, 0.01);
        k.tile('turquoise_glaze', box(0.09, 1.9, 0.05, { bevel: 0.01 }), x + side * 1.9, LOW + 0.5, 0.01);
      }
      // walls between the cells, floors, back wall with doors and lit windows
      k.tile('brick_plain', box(0.7, LOW + HIGH, 3.2, { bevel: 0 }), x - bay / 2, 0, -2.3);
      wall(k, bay - 0.6, LOW - 0.2, 0.3, x, 0, -3.6, { block: false, tint: 0xf0e0cc });
      wall(k, bay - 0.6, HIGH, 0.3, x, LOW, -3.0, { block: false, tint: 0xf4e6d2 });
      k.solid(box(bay, 0.3, 3.4), { layer: 'planks' }, x, LOW - 0.32, -2.3);
      k.solid(box(bay, 0.2, 3.4), { layer: 'planks' }, x, LOW + HIGH - 0.3, -2.3);
      if (i % 2) door(k, x, 0.05, -3.4, { w: 1.3, h: 2.3 });
      else archWindow(k, 1.0, 1.6, x, 1.0, -3.42, { glow: r.pick([0.4, 0.8]) });
      if (i % 3 === 1) door(k, x, LOW, -2.83, { w: 1.1, h: 2.1, ring: false });
      else archWindow(k, 0.95, 1.5, x, LOW + 0.9, -2.85, { glow: r.pick([0.1, 0.6, 0.9]) });
      balustrade(k, 3.25, 0.85, x, LOW + 0.05, -0.3);
      if (r.chance(0.4)) carpet(k, x + r.around(0, 0.7), LOW + 0.95, -0.2, { w: 1.1, h: 1.5 });
      stock(k, x, r);
    }
    k.tile('strap_border', box(wing, 0.4, 0.08, { bevel: 0.01 }), s * (GATE / 2 + wing / 2), LOW + HIGH - 0.1, 0.02);
    k.tile('brick_plain', box(wing, 0.85, 0.7, { bevel: 0.02 }), s * (GATE / 2 + wing / 2), LOW + HIGH + 0.05, -0.36);
    // round corner tower
    k.tile(
      'brick_plain',
      lathe(
        [
          [1.75, 0],
          [1.7, 0.6],
          [1.5, 1.0],
          [1.35, 9.4],
          [1.5, 9.8],
          [1.5, 10.2],
          [1.3, 10.4],
          [1.1, 11.2],
          [0.6, 11.9],
          [0, 12.2],
        ],
        22,
      ),
      s * (HALF - 0.4),
      0,
      -0.4,
    );
    k.tile(
      'turquoise_glaze',
      lathe(
        [
          [1.4, 0],
          [1.41, 0.35],
        ],
        22,
      ),
      s * (HALF - 0.4),
      8.8,
      -0.4,
    );
    k.collideCircle(s * (HALF - 0.4), -0.4, 1.6);
    k.collideBox(s * (GATE / 2 + wing / 2), -2.0, wing, 3.9);
  }
  // the block behind the arcade
  k.tile('brick_plain', box(C.depth - 1, 8.6, 1, { bevel: 0 }), 0, 0, -4.4);
  k.tile('brick_plain', box(1, 9.2, C.width - 4, { bevel: 0 }), HALF - 0.6, 0, -C.width / 2);
  k.tile('brick_plain', box(1, 9.2, C.width - 4, { bevel: 0 }), -HALF + 0.6, 0, -C.width / 2);

  // gate: tall arch, deep passage, heavy doors with a lit wicket
  k.tile('brick_plain', archWall({ w: GATE, h: 12.2, aw: 5.4, spring: 5.2, rise: 3.3, depth: 3.0, n: 24 }), 0, 0, 1.2);
  const f = k.within(0, 0, 1.22);
  for (const s of [-1, 1]) {
    f.tile('strap_border', box(0.55, 10.3, 0.08, { bevel: 0.01 }), s * 4.15, 0.9, 0);
    f.tile('bannai_diagonal', box(0.85, 7.6, 0.05, { bevel: 0.01 }), s * 3.3, 1.1, 0);
  }
  f.tile('strap_border', box(GATE - 0.55, 0.55, 0.08, { bevel: 0.01 }), 0, 11.2, 0);
  f.tile('girih_stars', box(6.5, 1.05, 0.06, { bevel: 0.01 }), 0, 9.6, 0);
  f.tile('turquoise_glaze', box(GATE + 0.1, 0.14, 0.16, { bevel: 0.03 }), 0, 11.95, 0);
  k.tile('brick_plain', archWall({ w: 5.6, h: 8.6, aw: 3.6, spring: 3.2, rise: 2.2, depth: 0.6 }), 0, 0, -1.6);
  k.tile('brick_plain', box(0.4, 8.5, 6, { bevel: 0 }), -2.9, 0, -1.6);
  k.tile('brick_plain', box(0.4, 8.5, 6, { bevel: 0 }), 2.9, 0, -1.6);
  k.tile('brick_plain', box(6.4, 0.4, 6, { bevel: 0 }), 0, 8.5, -1.7);
  door(k, 0, 0, -2.15, { w: 3.6, h: 5.4 });
  for (const s of [-1, 1]) {
    lantern(k, s * 2.2, 3.4, 0.4, { size: 1.6, kind: 0, rope: 0.6 });
    k.solid(pole(0.09, 0.07, 1.15, 8), { layer: 'log' }, s * 2.35, 0, 1.5);
  }
  k.lamp(0, 3.6, 0.6, { intensity: 26, range: 13 });
  k.collideBox(0, -0.8, GATE, 4.0);

  yard(site);
}

/** Bales and sacks under the lower arches. */
function stock(k, x, r) {
  const n = r.int(3, 7);
  for (let i = 0; i < n; i++) {
    const a = x + r.around(0, 1.3),
      z = r.range(-2.4, -0.5);
    r.pick([
      () => bale(k, a, 0, z, { r: 0.3, h: 0.85, tint: r.pick([0xffffff, 0xe8d0b0, 0xd0c0b0]) }),
      () => {
        k.solid(
          box(0.9, 0.5, 0.55, { bevel: 0.07 }),
          { layer: r.pick(['sack', 'cloth', 'stripes']), tint: r.pick([0xffffff, 0xd8b890]) },
          a,
          0,
          z,
          r.around(0, 0.3),
        );
      },
      () => basket(k, a, 0, z, { r: 0.3, h: 0.45 }),
      () => jar(k, a, 0, z, { h: 0.8 }),
    ])();
  }
}

/** What the caravans left in front of the gate. Positions are local: x along the front, z toward the square. */
function yard(site) {
  const k = new Kit(site, site.chunk('caravanserai'), site.frame(C.x - C.width / 2, C.z, -Math.PI / 2), rng('yard')),
    r = k.rnd;
  for (const spot of TRAYS) {
    const x = spot.z - C.z,
      z = C.x - C.width / 2 - spot.x;
    // the drivers sit round a brass tray with candles, beside a lantern
    k.solid(pole(0.3, 0.3, 0.26, 10), { layer: 'planks' }, x, 0, z);
    tray(k, x, 0.26, z, { r: 0.42 });
    candlestick(k, x - 0.16, 0.28, z, { h: 0.26, lit: true });
    candlestick(k, x + 0.17, 0.28, z + 0.1, { h: 0.2, lit: true });
    ewer(k, x + 0.05, 0.28, z - 0.2, { h: 0.3 });
    lanternStand(k, x + 0.15, 0, z - 1.15, { light: 16 });
    k.collideCircle(x, z, 0.55);
    for (const a of SEATS.angles) {
      carpet(
        k.within(x + Math.cos(a) * SEATS.radius, 0.03, z - Math.sin(a) * SEATS.radius, [-Math.PI / 2, 0, a - Math.PI / 2]),
        0,
        0.6,
        0,
        { w: 0.8, h: 1.25, sway: 0 },
      );
    }
  }
  // lanterns at the four corners of the bridge, whose middle is at x = 1 here
  for (const side of [-1, 1]) for (const z of [8.1, 12.0]) lanternStand(k, 1 + side * 2.85, 0, z, { size: 1.9, light: 11 });
  trough(k, 11.5, 0, 3.6, 0, 4.6);
  trough(k, -30, 0, 3.4, 0.05, 3.8);
  cart(k, 27.5, 0, 3.6, 0.5, {
    load: (m, y) => {
      for (let i = 0; i < 7; i++) {
        bale(m, r.around(0, 0.35), y + (i > 4 ? 0.4 : 0), -0.9 + (i % 5) * 0.38, {
          r: 0.24,
          h: 0.6,
          turn: [r.around(0, 0.3), 0, r.around(0, 0.2)],
        });
      }
    },
  });
  cart(k, -11.2, 0, 3.8, -2.4, {
    load: (m, y) => {
      for (let i = 0; i < 6; i++) {
        carpetRoll(m, ((i % 3) - 1) * 0.3, y + Math.floor(i / 3) * 0.26, -0.2, { r: 0.13, len: 1.9, turn: Math.PI / 2 });
      }
    },
  });
  cart(k, -26.2, 0, 3.0, 1.9);
  fodder(k, 15.6, 0, 1.8, 1.0);
  fodder(k, -23, 0, 1.6, 0.85);
  for (const [x, z] of [
    [6.2, 1.6],
    [7.2, 1.9],
    [-6.6, 1.5],
    [-7.4, 2.2],
    [31, 1.3],
    [-16.5, 1.4],
    [23.6, 1.3],
  ]) {
    for (let i = 0; i < 3; i++) {
      bale(k, x + r.around(0, 0.5), 0, z + r.around(0, 0.4), { r: 0.28, h: 0.75, turn: i === 2 ? [1.4, r.next() * 6, 0] : 0 });
    }
    k.collideCircle(x, z, 0.75);
  }
  k.solid(rod([-4.3, 1.0, 2.6], [-9.2, 1.0, 2.6], 0.05, 7), { layer: 'log' });
  for (const x of [-4.3, -9.2]) k.solid(pole(0.08, 0.07, 1.15, 7), { layer: 'log' }, x, 0, 2.6);
  for (const x of [-5.4, -8.0]) saddle(k, x, 0.86, 2.6, { turn: Math.PI / 2 });
  k.collideBox(-6.75, 2.6, 5.1, 0.5);
}
