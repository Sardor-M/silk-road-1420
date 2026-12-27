import { archWall, box, moved, mudBox, panel, pole, rod } from '../kit/shapes.js';
import { archWindow, awning, column, door, joists, lattice, plank, shift, wall } from '../kit/joinery.js';
import { TRADES } from '../goods/trades.js';
import { bale, basket, carpet, jar, lantern, lidBasket, oilLamp, vine } from '../goods/pieces.js';
import { BAY, FLOOR } from '../plan.js';
import { streetRoof } from './roofs.js';

/** Height of the first floor above the street, and of the storey above it. */
const GROUND = 3.45,
  UPPER = 2.75;
const DEEP = 3.3; // shops go this far back
export const AWNINGS = [
  { layer: 'cloth', tint: 0xb8452c },
  { layer: 'cloth', tint: 0xd89a3c },
  { layer: 'cloth', tint: 0xdcc9a4 },
  { layer: 'stripes', tint: 0xf4e4cc },
  { layer: 'cloth', tint: 0x9a3a34 },
  { layer: 'cloth', tint: 0x3f6f78 },
  { layer: 'mat' },
  { layer: 'cloth', tint: 0xc9713a },
  { layer: 'sack', tint: 0xffe8c8 },
];
const OPEN = (trade) => trade in TRADES;

/** Ground floor of one bay. */
function bay(k, b, house) {
  const { mud, wood } = house,
    open = OPEN(b.trade),
    inner = BAY - 0.42;
  k.site.bays.set(b.id, k.f.point(0, 0, 0)); // tools/bazaar/check.mjs compares this with the plan
  wall(k, 0.42, GROUND, DEEP, -BAY / 2, 0, -DEEP / 2, { tint: mud });
  if (b.trade === 'lane') return lane(k, house);
  plank(k, 0.2, GROUND - 0.1, 0.2, -BAY / 2, 0.1, 0.08, { layer: 'log', tint: wood, bevel: 0.03 });
  if (b.trade === 'door') {
    wall(k, BAY, GROUND, 0.5, 0, 0, -0.35, { tint: mud, layer: k.rnd.pick(['mud', 'brickmud']) });
    k.tile('brick_plain', archWall({ w: 2.5, h: 3.15, aw: 1.6, spring: 1.75, rise: 0.95, depth: 0.32 }), 0, 0.12, 0.16);
    door(k, 0, 0.12, -0.07, { w: 1.6, h: 2.7, tint: wood });
    plank(k, 2.6, 0.12, 0.7, 0, 0, 0.25, { layer: 'ground' });
    for (const s of [-1, 1]) {
      wall(k, 0.72, 0.5, 0.55, s * 1.72, 0, 0.2, { tint: mud, block: false });
      if (k.rnd.chance(0.6)) jar(k, s * 1.75, 0.5, 0.2, { h: k.rnd.range(0.35, 0.55), kind: k.rnd.int(0, 1) });
    }
    k.collideBox(0, -1.4, BAY, 3.9);
    return;
  }
  // raised shop floor with a timber edge
  wall(k, BAY, FLOOR - 0.06, DEEP + 0.5, 0, 0, -DEEP / 2 + 0.25, { tint: mud, layer: 'brickmud' });
  plank(k, BAY - 0.02, 0.1, 0.14, 0, FLOOR - 0.1, 0.48, { tint: wood });
  if (!open) {
    for (let i = 0; i < 6; i++) {
      plank(k, inner / 6 - 0.012, 2.05, 0.05, ((i - 2.5) * inner) / 6, FLOOR, 0.02 + (i % 2) * 0.012, { layer: 'log', tint: wood });
    }
    for (const y of [0.35, 1.6]) plank(k, inner, 0.09, 0.05, 0, FLOOR + y, 0.07, { tint: wood });
    k.block(0, 0, -0.2, BAY, GROUND, 0.5);
    clutter(k, inner);
    clutter(k, -inner);
    for (let i = k.rnd.int(2, 4); i--;) bale(k, k.rnd.around(0, 1.5), FLOOR - 0.02, 0.3, { r: 0.2, h: 0.55, turn: k.rnd.next() * 6 });
    k.collideBox(0, -1.4, BAY, 3.9);
  } else {
    k.solid(box(inner, 0.02, DEEP - 0.1, { bevel: 0.004 }), { layer: 'mat', shift: shift(k) }, 0, FLOOR - 0.055, -DEEP / 2 + 0.2);
    wall(k, BAY, GROUND, 0.3, 0, 0, -DEEP + 0.1, { tint: mud });
    plank(k, inner, 0.05, 0.62, 0, 0.3, 0.86, { tint: 0xd8bc98 }); // low bench in the street
    for (const s of [-1, 1]) for (const z of [0.62, 1.1]) plank(k, 0.07, 0.3, 0.07, s * (inner / 2 - 0.12), 0, z, { layer: 'log' });
    const rug = k.rnd.pick(['carpetA', 'carpetB']);
    k.solid(moved(panel(1.35, 2.1, true), 0, -1.05, 0), { layer: rug }, k.rnd.around(0, 0.5), FLOOR - 0.028, -1.55, [
      -Math.PI / 2,
      0,
      Math.PI / 2 + k.rnd.around(0, 0.05),
    ]);
    const stage = {
      w: inner - 0.25,
      deck: { y: FLOOR - 0.03, z0: -0.52, z1: 0.42 },
      low: { y: 0.35, z0: 0.6, z1: 1.12 },
      back: { z: -DEEP + 0.26, y0: FLOOR, y1: GROUND - 0.4 },
      bar: { y: 2.72, z: 0.1 },
    };
    stage.side = k.within(-b.side * (inner / 2 - 0.02), 0, -1.75, (b.side * Math.PI) / 2);
    TRADES[b.trade](k, stage);
    k.collideBox(0, -1.15, BAY, 4.6);
    // folded-back shutters
    for (const s of [-1, 1]) {
      if (k.rnd.chance(0.7)) {
        for (let i = 0; i < 2; i++) {
          plank(k, 0.36, 2.0, 0.035, s * (inner / 2 - 0.02 - i * 0.05), FLOOR, 0.2 + i * 0.02, {
            layer: 'log',
            tint: wood,
            turn: s * (1.35 + i * 0.12),
          });
        }
      }
    }
    if (k.rnd.chance(0.62)) {
      const style = { ...k.rnd.pick(AWNINGS), shift: shift(k) },
        y1 = k.rnd.range(2.5, 2.66),
        poles = k.rnd.chance(0.5);
      awning(k, { w: BAY - 0.35, y0: GROUND - 0.3, y1, z0: 0.16, z1: 1.56, style, poles, sag: k.rnd.range(0.05, 0.14) });
      if (poles) {
        for (const s of [-1, 1]) k.collideCircle(s * (BAY / 2 - 0.21), 1.56, 0.05);
      }
    }
    shopLight(k, b.light, inner);
    clutter(k, inner);
  }
  // carved lintel, lattice above it, ceiling
  plank(k, BAY - 0.2, 0.22, 0.16, 0, 2.74, 0.08, { layer: 'carved', tint: wood });
  if (open) {
    lattice(k, inner, 0.42, 0, 2.97, 0.06, { tint: wood, frame: 0.05 });
    k.block(0, 2.74, 0.06, BAY, 0.7, 0.15, 0.3);
  } else wall(k, BAY, 0.5, 0.2, 0, 2.95, -0.02, { tint: mud });
}

/** The lamp hangs to one side near the front, so that the goods are lit and the far corner stays dark. */
function shopLight(k, level, inner) {
  const x = k.rnd.pick([-1, 1]) * k.rnd.range(0.7, 1.1);
  if (level >= 2) {
    lantern(k, x, 2.2, -0.75, { size: 1.05, rope: 0.8 });
    k.lamp(x, 2.1, -0.6, { intensity: level === 3 ? 7.5 : 3.8, range: 5.5, color: 0xffb06a });
  } else if (level === 1) {
    const side = Math.sign(x) * (inner / 2 - 0.28);
    k.solid(pole(0.07, 0.06, 0.5, 8), { layer: 'log' }, side, FLOOR, -0.8);
    oilLamp(k, side, FLOOR + 0.5, -0.8);
    k.lamp(side * 0.94, FLOOR + 0.72, -0.76, { intensity: 1.5, range: 4, color: 0xffa050 });
  }
}

/** Odds and ends left beside the pillar at the end of a shop. */
function clutter(k, inner) {
  const r = k.rnd,
    x = -inner / 2 + 0.1,
    z = 0.8;
  r.pick([
    () => {
      for (let i = 0; i < 3; i++) jar(k, x + r.around(0, 0.22), 0, z - 0.2 + i * 0.28, { h: r.range(0.4, 0.75), kind: i % 2 });
    },
    () => {
      for (let i = 0; i < 4; i++) basket(k, x, i * 0.1, z, { r: 0.24, h: 0.24 });
    },
    () => {
      bale(k, x, 0, z, { r: 0.26, h: 0.75 });
      bale(k, x + 0.1, 0, z - 0.45, { r: 0.24, h: 0.9, tint: 0xe0c8a8 });
    },
    () => {
      for (let i = 0; i < 7; i++) {
        k.solid(rod([x - 0.2 + i * 0.05, 0, z + 0.3 - i * 0.03], [x - 0.12 + i * 0.03, r.range(1.7, 2.3), 0.22], 0.022, 5), {
          layer: 'log',
        });
      }
    },
    () => {
      lidBasket(k, x, 0, z, { r: 0.24, h: 0.55 });
      lidBasket(k, x + 0.05, 0, z - 0.45, { r: 0.2, h: 0.42 });
    },
    () => {},
  ])();
}

/** A side lane that turns away after a few metres: dark arch, lit door at the end. */
function lane(k, { mud, wood }) {
  k.tile('brick_plain', archWall({ w: BAY - 0.3, h: GROUND, aw: 2.5, spring: 1.75, rise: 1.25, depth: 0.55 }), 0.1, 0, 0.12);
  k.block(-1.7, 0, -0.1, 0.8, GROUND, 0.5);
  k.block(1.8, 0, -0.1, 0.8, GROUND, 0.5);
  wall(k, BAY, GROUND, 0.4, 0, 0, -7.2, { tint: mud });
  for (const s of [-1, 1]) wall(k, 0.6, GROUND, 6.6, s * 1.65, 0, -3.8, { tint: mud, layer: 'brickmud' });
  door(k, 0.1, 0.1, -6.96, { w: 1.3, h: 2.2, tint: wood });
  for (let i = 0; i < 3; i++) jar(k, 1.0, 0, -2.2 - i * 0.7, { h: k.rnd.range(0.5, 0.8), kind: 0 });
  lantern(k, 0.1, 2.35, -4.2, { rope: 0.7 });
  k.lamp(0.1, 2.3, -4.0, { intensity: 6, range: 7 });
  // a plank barrier keeps camels out
  for (const y of [0.55, 1.0]) k.solid(rod([-1.3, y, -0.35], [1.4, y + 0.05, -0.35], 0.045, 7), { layer: 'log', tint: wood });
  k.collideBox(0, -1.9, BAY, 3.9);
}

/** First floors. W is the width of the whole house, already centred on the kit. */
const UPPERS = {
  ayvan(k, W, { mud, wood }) {
    const y = GROUND + 0.16;
    plank(k, W, 0.2, 0.09, 0, GROUND - 0.02, 1.02, { layer: 'carved', tint: wood });
    wall(k, W, 0.12, 1.7, 0, GROUND + 0.04, 0.2, { tint: mud });
    wall(k, W, UPPER, 0.4, 0, y, -0.95, { tint: mud });
    const n = Math.round(W / 2.2);
    for (let i = 0; i <= n; i++) column(k, (i / n - 0.5) * (W - 0.24), y, 0.9, UPPER - 0.28, { tint: wood });
    plank(k, W, 0.2, 0.2, 0, y + UPPER - 0.2, 0.9, { layer: 'carved', tint: wood });
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * (W - 0.24),
        w = W / n - 0.24;
      lattice(k, w, 0.62, x, y + 0.1, 0.92, { tint: wood, frame: 0.05 });
      lattice(k, w, 0.62, x, y + 0.1, 0.9, { tint: wood, frame: 0, turn: Math.PI });
      plank(k, w + 0.1, 0.06, 0.12, x, y + 0.74, 0.91, { tint: wood });
      if (i % 2) door(k, x, y, -0.73, { w: 0.95, h: 1.95, tint: wood, ring: false });
      else lattice(k, 1.0, 1.15, x, y + 0.65, -0.73, { glow: k.rnd.pick([0.25, 0.6, 0.8]), tint: wood });
    }
    if (k.rnd.chance(0.8)) carpet(k, k.rnd.around(0, W * 0.3), y + 0.82, 1.1, { w: 0.95, h: 1.35 });
    const lit = k.rnd.chance(0.3),
      at = k.rnd.around(0, W * 0.25);
    lantern(k, at, y + 1.7, 0.2, { rope: 0.6, lit });
    if (lit) k.glow(at, y + 1.7, 0.2, 5, 5);
    if (k.rnd.chance(0.35)) {
      const s = (k.rnd.pick([-1, 1]) * W) / 2;
      vine(k, [
        [s * 0.94, 0, 0.35],
        [s * 0.93, 1.6, 0.3],
        [s * 0.95, GROUND + 0.4, 1.12],
        [s * 0.9, y + 0.95, 1.05],
        [s * 0.55, y + 1.05, 1.05],
        [s * 0.1, y + 0.9, 1.08],
      ]);
    }
    return { y: y + UPPER, out: 1.15 };
  },
  box(k, W, { mud, wood }) {
    const y = GROUND + 0.1,
      w = W - 0.5,
      z = 0.82,
      n = Math.round(w / 1.05);
    wall(k, W, UPPER, 0.4, 0, y, -0.2, { tint: mud });
    plank(k, w + 0.1, 0.14, 0.95, 0, y, 0.4, { tint: wood });
    plank(k, w, 0.62, 0.08, 0, y + 0.14, z - 0.02, { layer: 'carved', tint: wood });
    for (const s of [-1, 1]) {
      plank(k, 0.06, 0.62, 0.8, s * (w / 2 - 0.03), y + 0.14, 0.4, { layer: 'carved', tint: wood });
      lattice(k, 0.7, 1.25, s * (w / 2 - 0.02), y + 0.86, 0.42, { turn: (s * Math.PI) / 2, tint: wood, glow: 0.35 });
    }
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * (w - 0.08);
      plank(k, 0.09, 1.6, 0.09, x, y + 0.74, z, { tint: wood, layer: 'log' });
      k.solid(rod([x, y - 0.85, 0.06], [x, y, 0.72], 0.045, 6), { layer: 'log', tint: wood });
    }
    const lit = k.rnd.int(0, n - 1);
    for (let i = 0; i < n; i++) {
      lattice(k, w / n - 0.1, 1.25, ((i + 0.5) / n - 0.5) * w, y + 0.86, z - 0.01, {
        glow: i === lit || k.rnd.chance(0.45) ? k.rnd.range(0.5, 0.9) : 0.08,
        tint: wood,
      });
    }
    plank(k, w + 0.1, 0.2, 0.12, 0, y + 2.2, z, { layer: 'carved', tint: wood });
    wall(k, w, UPPER - 2.4, 0.9, 0, y + 2.4, 0.4, { tint: mud });
    k.block(0, y, 0.4, w, UPPER, 0.85);
    return { y: y + UPPER, out: 1.05 };
  },
  plain(k, W, { mud, wood }) {
    const y = GROUND,
      n = Math.round(W / 2.1),
      layer = k.rnd.pick(['mud', 'brickmud', 'mud']);
    wall(k, W, UPPER + 0.1, 0.55, 0, y, -0.26, { tint: mud, layer });
    for (let i = 0; i < n; i++) {
      archWindow(k, 0.72, 1.25, ((i + 0.5) / n - 0.5) * W, y + 0.75, 0.05, { glow: k.rnd.pick([0.1, 0.5, 0.8]), tint: wood, mud });
    }
    if (k.rnd.chance(0.7)) carpet(k, ((k.rnd.int(0, n - 1) + 0.5) / n - 0.5) * W, y + 0.78, 0.24, { w: 0.85, h: 1.25 });
    return { y: y + UPPER + 0.1, out: 0.55 };
  },
  terrace(k, W, { mud, wood }) {
    const y = GROUND + 0.1;
    wall(k, W, 0.85, 0.34, 0, y, -0.1, { tint: mud });
    wall(k, W, UPPER - 0.3, 0.4, 0, y, -3.4, { tint: mud });
    archWindow(k, 0.7, 1.2, W * 0.2, y + 0.8, -3.18, { glow: 0.7, tint: wood, mud });
    k.glow(0, y + 1.7, -1.6, 4, 5);
    vine(
      k,
      [
        [W * 0.45, 0, 0.3],
        [W * 0.46, 2.2, 0.22],
        [W * 0.44, y + 1.0, 0.2],
        [W * 0.4, y + 2.4, 0.1],
        [W * 0.05, y + 2.5, -0.1],
        [-W * 0.35, y + 2.45, 0.05],
      ],
      { leaves: 520, spread: 0.7 },
    );
    for (const s of [-1, 1]) k.solid(pole(0.05, 0.04, 2.5, 7), { layer: 'log', tint: wood }, s * (W / 2 - 0.3), y, 0.0);
    awning(k, {
      w: W - 0.4,
      y0: y + 2.5,
      y1: y + 2.25,
      z0: -3.1,
      z1: 0.0,
      style: { layer: 'mat', shift: shift(k) },
      poles: false,
      sag: 0.05,
    });
    for (let i = 0; i < 4; i++) jar(k, k.rnd.around(0, W * 0.4), y + 0.84, -0.1, { h: 0.36, kind: k.rnd.int(0, 2) });
    return null;
  },
};

/** One house of one to three bays. */
export function house(k, list, style) {
  const W = list.length * BAY;
  list.forEach((b, i) => bay(k.within(((list.length - 1) / 2 - i) * b.side * BAY, 0, 0), b, style));
  k.block(0, GROUND - 0.05, -DEEP / 2, W, 0.25, DEEP + 0.4);
  joists(k, W, GROUND - 0.1, -DEEP, style.upper === 'plain' ? 0.35 : 0.95, { tint: style.wood });
  k.solid(mudBox(W, 0.14, DEEP + 0.1), { layer: 'mat', tint: 0xb8a088 }, 0, GROUND - 0.04, -DEEP / 2);
  const roof = UPPERS[style.upper](k, W, style);
  const top = roof ? roof.y : GROUND + 0.1;
  // the rest of the house, seen only from the square
  wall(k, W, top + 0.5, 7, 0, 0, -DEEP - 3.55, { tint: style.mud });
  streetRoof(k.within(0, 0, -DEEP - 3.55), W, 7, top + 0.5, style.mud);
  if (roof) {
    joists(k, W, roof.y + 0.07, -1.0, roof.out, { tint: style.wood, gap: 0.5 });
    k.solid(box(W, 0.05, roof.out + 1.1, { bevel: 0.01 }), { layer: 'mat', shift: shift(k) }, 0, roof.y + 0.14, roof.out / 2 - 0.5);
    wall(k, W, 0.2, roof.out + 1.3, 0, roof.y + 0.19, roof.out / 2 - 0.62, { tint: style.mud, warp: 0.07 });
    wall(k, W, k.rnd.range(0.35, 0.8), 0.34, 0, roof.y + 0.3, -0.1, { tint: style.mud, warp: 0.09 });
  }
}
