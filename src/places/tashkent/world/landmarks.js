import { archWall, box, lathe, mudBox, pole } from '../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../world/bazaar/kit/joinery.js';
import { house } from './houseparts.js';
import { household } from './household.js';
import { firewood } from './yardthings.js';
import { fence, plant } from './town.js';
import { LANDMARKS } from './townplan.js';

/** The larger buildings of the town, in plain brick and mud. None of them is known from this time; see docs/ACCURACY.md. */

const BRICK = { layer: 'brickmud', tint: 0xf0dcc0, warp: 0.03 },
  MUD = { layer: 'mud', tint: 0xf4e6d2, warp: 0.05 },
  DARK = { layer: 'clay', tint: 0x1a140f, rough: 1.7 };

/** A plain dome standing on a low drum, with a knob on top. */
function dome(k, x, y, z, r, style = MUD) {
  const outline = [
    [r * 1.05, 0],
    [r * 1.03, r * 0.22],
    [r, r * 0.24],
  ];
  for (let i = 1; i <= 9; i++) {
    const a = (i / 9) * (Math.PI / 2);
    outline.push([Math.cos(a) * r, r * 0.24 + Math.sin(a) ** 0.9 * r * 0.96]);
  }
  k.solid(lathe(outline, r > 2.4 ? 44 : 26, { wobble: 0.015 }), { ...style, shift: shift(k) }, x, y, z);
  k.solid(
    lathe(
      [
        [r * 0.08 + 0.05, 0],
        [0.05, 0.35],
        [0, 0.8],
      ],
      10,
    ),
    style,
    x,
    y + r * 1.18,
    z,
  );
}

/** A row of open arches along +z = 0, `n` bays wide, with a flat roof over the walk behind them. `used`: people keep things on it. */
function arcade(k, w, n, { high = 3.9, deep = 3.6, used = true } = {}) {
  const bay = w / n;
  for (let i = 0; i < n; i++)
    k.solid(
      archWall({ w: bay + 0.02, h: high, aw: bay - 0.9, spring: high * 0.48, rise: high * 0.27, depth: 0.7, n: 6 }),
      { ...BRICK, shift: shift(k) },
      (i - (n - 1) / 2) * bay,
      0,
      0,
    );
  k.solid(mudBox(w, 0.35, deep, 2.5), { ...MUD, shift: shift(k) }, 0, high - 0.1, -deep / 2);
  if (used) k.site.roofs.push({ f: k.f.sub(0, high + 0.25, -deep / 2), w, d: deep, plain: true });
}

/** Four rows of arches or rooms round a court. The back wall of each row stands `deep` behind it. */
function court(k, w, d, bays, deep, { sides = [0, 1, 2, 3], used = true } = {}) {
  for (const i of sides) {
    const across = i % 2 ? d : w,
      out = (i % 2 ? w : d) / 2,
      side = k.within([0, -1, 0, 1][i] * out, 0, [-1, 0, 1, 0][i] * out, [0, Math.PI / 2, Math.PI, -Math.PI / 2][i]);
    arcade(side, across + (i % 2 ? 0 : 2 * deep), Math.round(((across + (i % 2 ? 0 : 2 * deep)) / w) * bays), { deep, used });
    side.solid(mudBox(across + 2 * deep, 4.7, 0.6, 2.5, false), { ...MUD, shift: shift(k) }, 0, -0.3, -deep);
  }
}

/** Tapering brick tower with a few raised rings, for the call to prayer. */
function minaret(k, x, z, high) {
  const outline = [
    [2.2, -0.3],
    [2.2, 1.6],
    [1.75, 1.7],
  ];
  for (const t of [0.3, 0.52, 0.74, 0.92]) {
    const r = 1.75 - 0.55 * t;
    outline.push([r, high * t], [r + 0.1, high * t + 0.1], [r + 0.1, high * t + 0.5], [r, high * t + 0.6]);
  }
  outline.push([1.55, high], [1.55, high + 0.35], [0, high + 0.35]);
  k.solid(lathe(outline, 40), { ...BRICK, warp: 0 }, x, 0, z);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.solid(pole(0.11, 0.1, 1.9, 9), BRICK, x + Math.sin(a) * 1.25, high + 0.3, z + Math.cos(a) * 1.25);
  }
  dome(k, x, high + 2.1, z, 1.45, BRICK);
}

function mosque(k, { w, d }, trees) {
  const deep = 4.2,
    hall = 11,
    cw = w - 2 * deep,
    cd = d - deep - hall,
    yard = k.within(0, 0, (hall - deep) / 2);
  court(yard, cw, cd, 7, deep, { sides: [1, 2, 3], used: false });
  // the prayer hall across the far side, with a high arch in the middle of its front
  const back = k.within(0, 0, -d / 2 + hall);
  for (const s of [-1, 1]) {
    const wing = back.within(s * (w / 4 + 2.2), 0, 0);
    arcade(wing, w / 2 - 4.4, 3, { high: 5.2, deep: hall, used: false });
    for (const x of [-3.2, 3.2]) dome(back, s * (w / 4 + 2.2) + x, 5.4, -5.6, 2.2);
  }
  back.solid(mudBox(w, 5.6, 0.7, 2.5, false), MUD, 0, -0.3, -hall);
  for (const s of [-1, 1]) back.solid(mudBox(0.7, 5.6, hall, 2.5, false), MUD, s * (w / 2 - 0.35), -0.3, -hall / 2);
  back.solid(archWall({ w: 8.8, h: 8.8, aw: 5.6, spring: 4, rise: 2.7, depth: 2.6, n: 12 }), BRICK, 0, 0, 1.2);
  back.solid(mudBox(8.8, 7.2, hall - 1.4, 2.5, false), { ...BRICK, tint: 0xe4d0b4 }, 0, 0, -hall / 2 - 0.7);
  back.solid(box(2.2, 3.4, 0.05, { bevel: 0 }), DARK, 0, 0, 0.02);
  dome(back, 0, 7.1, -5.8, 3.9, BRICK);
  // gate, basin and two old trees
  const gate = k.within(0, 0, d / 2 + 0.6);
  gate.solid(archWall({ w: 6.4, h: 6.6, aw: 3.2, spring: 2.6, rise: 1.9, depth: deep + 1.2, n: 10 }), BRICK);
  minaret(k, -w / 2 - 1.4, d / 2 - 2, 16);
  basin(yard, 0, 1, 5, 5);
  for (const [x, z] of [
    [-6.4, 5],
    [6.8, -4],
  ])
    plant(yard, trees, x, z, ['elm'], [9, 11]);
}

/** A tank of water with a brick rim. */
function basin(k, x, z, w, d) {
  k.solid(box(w + 0.8, 0.3, d + 0.8, { bevel: 0 }), { ...BRICK, tint: 0xd8c4a8 }, x, 0, z);
  k.solid(box(w, 0.02, d, { bevel: 0 }), { layer: 'porcelain', tint: 0x4a5c50, rough: 1.4 }, x, 0.3, z);
}

/** Low thick walls half in the ground, and a crowd of small domes that keep the heat in. */
function bath(k, { w, d }) {
  const high = 2.7;
  k.solid(mudBox(w, high + 0.3, d, 2, false), { ...BRICK, tint: 0xe4d0b8 }, 0, -0.3, 0);
  k.solid(mudBox(w * 0.45, 3.6, 3.4, 2, false), { ...BRICK, shift: shift(k) }, 0, -0.3, d / 2 + 1.6);
  k.solid(box(1.3, 2, 0.06, { bevel: 0 }), DARK, 0, 0, d / 2 + 3.33);
  dome(k, 0, 3.2, d / 2 + 1.6, 1.5);
  const s = w / 17;
  for (const [x, z, r] of [
    [-1.2, -0.8, 3.1],
    [4.9, 1.6, 2.1],
    [-5.9, 2.6, 1.8],
    [4.7, -3.6, 1.7],
    [-5.9, -3.7, 1.7],
    [1.4, 4.6, 1.5],
    [-2.6, 4.7, 1.4],
    [7, -1.2, 1.0],
    [0.9, -5.4, 1.3],
  ])
    dome(k, x * s, high - 0.1, z * s, r * s);
  // the furnace behind, its stack of fuel, and the ash heap
  k.solid(mudBox(1.3, 5.2, 1.3, 1.5, false), { ...MUD, tint: 0xc8b49c }, w * 0.3, -0.2, -d / 2 - 0.5);
  firewood(k, -w * 0.15, -d / 2 - 0.9, 4, 1.4);
}

/** Two storeys on the shady side, an open porch on tall columns, and a garden in four parts with water between them. */
function richHouse(k, { w, d }, trees) {
  const o = { mud: 0xfff4e4, wood: 0xe0d0b8 },
    deep = 7;
  house(k.within(-w * 0.12, 0, 0), 0, -d / 2 + deep, w * 0.72, 6.2, deep, o, false);
  house(k.within(w / 2 - 2.6, 0, 0), 0, d * 0.2, 5, 3.6, d * 0.68, o, false);
  porch(k.within(-w * 0.12, 0, -d / 2 + deep), w * 0.4, 5.6);
  for (const s of [-1, 1]) fence(k, s * (w / 2 - 0.2), 0, 0.4, d, o);
  for (const s of [-1, 1]) fence(k, 0, s * (d / 2 - 0.2), w, 0.4, o);
  garden(k.within(-2.6, 0, 4), w - 9, d - deep - 7, trees);
  household(k, { w: 8, high: 3.6, wood: o.wood, z: -d / 2 + deep, end: -d / 2 + deep + 7, x0: w / 2 - 12, x1: w / 2 - 5.4 });
}

/** Flat roof on slim wooden columns in front of a house. */
function porch(k, w, high) {
  const n = 5;
  for (let i = 0; i < n; i++) k.solid(pole(0.17, 0.12, high, 9), { layer: 'log', tint: 0xd0b894 }, ((i + 0.5) / n - 0.5) * w, 0, 3.4);
  k.solid(box(w + 0.8, 0.3, 4.2, { bevel: 0 }), { layer: 'planks', tint: 0xd8c4a4 }, 0, high, 1.8);
  k.solid(mudBox(w + 1, 0.3, 4.4, 2), { ...MUD, shift: shift(k) }, 0, high + 0.3, 1.8);
  k.solid(mudBox(w, 0.5, 3.6, 2, false), { ...BRICK, tint: 0xd8c4a8 }, 0, 0, 1.8);
}

const LEAVES = [0x6c8644, 0x5a7438, 0x82944c, 0x98985a];
/** Four beds of trees and flowers with channels crossing between them. */
function garden(k, w, d, trees) {
  const r = k.rnd;
  k.solid(box(0.7, 0.12, d, { bevel: 0 }), { layer: 'porcelain', tint: 0x4a5c50, rough: 1.4 });
  k.solid(box(w, 0.12, 0.7, { bevel: 0 }), { layer: 'porcelain', tint: 0x4a5c50, rough: 1.4 });
  basin(k, 0, 0, 3.4, 3.4);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const bw = w / 2 - 2.2,
        bd = d / 2 - 2.2,
        x = sx * (w / 4 + 0.3),
        z = sz * (d / 4 + 0.3);
      k.solid(mudBox(bw, 0.18, bd, 3, false), { layer: 'ground', tint: 0x7c8650, warp: 0.04 }, x, 0, z);
      for (let i = 0; i < 9; i++)
        k.solid(
          lathe(
            [
              [0.4, 0],
              [0.6, 0.35],
              [0, 0.8],
            ],
            11,
            { wobble: 0.3, seed: r.range(0, 40) },
          ),
          { layer: 'lumpy', tint: r.pick(LEAVES), shift: shift(k) },
          x + r.around(0, bw / 2 - 0.5),
          0.1,
          z + r.around(0, bd / 2 - 0.5),
        );
      for (const q of [-1, 1]) plant(k, trees, x + (q * bw) / 4, z + r.around(0, bd / 4), ['apricot', 'mulberry'], [4.5, 7]);
    }
}

function walledGarden(k, { w, d }, trees) {
  const o = { mud: 0xf0dfc8, wood: 0xe0d0b8 };
  for (const s of [-1, 1]) fence(k, s * (w / 2 - 0.2), 0, 0.4, d, o);
  for (const s of [-1, 1]) fence(k, 0, s * (d / 2 - 0.2), w, 0.4, o);
  garden(k, w - 4, d - 4, trees);
  const seat = k.within(0, 0, -d / 2 + 3.4);
  house(seat, 0, 0, 9, 3.6, 3, o, false);
  porch(seat, 7, 3.3);
}

/** An inn for caravans: rooms and stables round a court with one gate. */
function inn(k, { w, d }) {
  const deep = 4;
  court(k, w - 2 * deep, d - 2 * deep, 6, deep);
  const gate = k.within(0, 0, d / 2 + 0.7);
  gate.solid(archWall({ w: 6.6, h: 6.8, aw: 3.4, spring: 2.8, rise: 1.9, depth: 1.8, n: 10 }), BRICK);
  gate.solid(box(3.4, 4.7, 0.05, { bevel: 0 }), DARK, 0, 0, -1.7);
  basin(k, -3, -2, 2.6, 2.6);
}

const BUILD = { mosque, bath, smallBath: bath, garden: walledGarden, richHouse, inn };

export function buildLandmarks(site, trees) {
  for (const [name, mark] of Object.entries(LANDMARKS))
    BUILD[name](site.kit(`filler-large${mark.x > 150 ? 'n' : 's'}`, mark.x, mark.z, mark.heading, name), mark, trees);
}
