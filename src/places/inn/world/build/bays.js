import { carpetRoll, cups, ewer, saddle, tray } from '../../../../world/bazaar/goods/pieces.js';
import { door } from '../../../../world/bazaar/kit/joinery.js';
import { tetherRing } from '../../../../surfaces/fittings.js';
import { HEIGHT } from '../../layout.js';
import { NICHE, SUFA } from '../plan.js';
import { bolster, rug } from './bedding.js';
import { oven } from './oven.js';
import { pack } from './pack.js';
import { archFill, archRing, archWall, block, box, camelOnly, floor, surround } from './parts.js';
import { dormitory, merchantRoom, room } from './rooms.js';
import { stairs } from './stairs.js';
import { lampNiche } from './lamps.js';

const WALL = HEIGHT.court,
  S = SUFA;
const { aw, spring, rise, depth } = NICHE;
const BACK_WALL = -depth + 0.02;

/** Pointed window with a wooden lattice, light of the room behind it, and a rim of brick. */
export function latticeWindow(m, x, y, z, w, h, glow) {
  const straight = h * 0.62,
    curved = h - straight;
  m.solid(archFill({ aw: w, spring: straight, rise: curved, n: 10 }), { layer: 'lattice', glow, shift: [x, y] }, x, y, z);
  archRing(m, 'brick_plain', w + 0.06, straight, curved, 0.055, x, y, z + 0.01);
}

const FILLED = {
  door(m, k, side) {
    block(m, 'brick_plain', 1.9, 2.72, 0.12, 0, S - 0.02, BACK_WALL + 0.03);
    door(m, 0, S, BACK_WALL + 0.1, { w: 1.3, h: 2.35, tint: k.rnd.pick([0xffffff, 0xe0c8a8, 0xc8a888]) });
    // the strip of light under the door is the lamp of the room behind it
    m.solid(box(1.2, 0.02, 0.02), { layer: 'clay', tint: 0xffa050, glow: 0.35 }, 0, S + 0.002, BACK_WALL + 0.115);
    lampNiche(m, side * 1.18, S + 1.35, BACK_WALL, { real: true });
  },

  window(m, k, side, index) {
    for (const s of [-1, 1]) latticeWindow(m, s * 0.56, S + 0.72, BACK_WALL + 0.05, 0.86, 1.75, 0.9);
    block(m, 'brick_plain', 2.3, 0.1, 0.22, 0, S + 0.6, BACK_WALL + 0.08);
    m.glow(0, S + 1.6, BACK_WALL + 0.8, 8, 7);
    rug(m, 0, S, -0.85, { w: 2.5, d: 1.2, layer: index % 2 ? 'carpetA' : 'carpetB' });
    for (const s of [-1, 1]) bolster(m, s * 1.35, S, -0.85, { r: 0.13, turn: Math.PI / 2 });
    if (index % 2 === 0) return;
    tray(m, 0.3, S + 0.02, -0.7, { r: 0.2 });
    cups(m, 0.36, S + 0.035, -0.66, 2);
    ewer(m, -0.05, S + 0.02, -0.95, { h: 0.28 });
  },

  goods(m, k) {
    latticeWindow(m, 0, S + 1.75, BACK_WALL + 0.05, 0.8, 1.05, 0.35);
    for (let i = 0; i < 5; i++) {
      const top = i > 2,
        x = top ? -0.6 + (i - 3) * 0.95 : -1.05 + i * 0.95;
      pack(m, x, top ? S + 0.4 : S, -1.15 + k.rnd.around(0, 0.04), { w: 0.9, turn: k.rnd.around(0, 0.06) });
    }
    carpetRoll(m, -0.5, S, -0.42, { len: 1.5, r: 0.14, turn: 0.1 });
    saddle(m, 1.0, S + 0.2, -0.5, { turn: 1.9 });
    m.solid(box(0.5, 0.2, 0.34), { layer: 'planks' }, 1.0, S, -0.5, 1.9);
    m.glow(0, S + 2.2, -0.5, 1.6, 4);
  },

  oven,
  dormitory: (m, k, side, index, width) => dormitory(room(m, width)),
  merchant: (m, k, side, index, width) => merchantRoom(room(m, width)),
  stairs: (m) => stairs(m),
};
/** Rooms and stairs that a person can walk into; the camel stays outside. */
const OPEN = new Set(['dormitory', 'merchant', 'stairs']);

/** One room of the inn: a deep arched niche with a platform to sit on, and behind it the door of the room. */
export function bay(k, { at, width, what }, index) {
  const m = k.within(at, 0, 0),
    high = S + spring,
    side = index % 2 ? 1 : -1,
    pier = (width - aw) / 2;
  m.tile('brick_plain', archWall({ w: width, h: WALL - 0.12, aw, spring: high, rise, depth, n: 16, back: false, sides: false }));
  const frame = { w: aw + 0.62, h: high + rise + 0.32, aw: aw + 0.02, spring: high, rise };
  surround(m, index % 2 ? 'weave_brick' : 'bow_brick', frame, 0, 0, 0.06);
  archRing(m, 'brick_plain', aw + 0.05, high, rise, 0.06, 0, 0, 0.065);
  for (const s of [-1, 1]) block(m, 'brick_plain', 0.1, frame.h, 0.1, s * (aw / 2 + 0.36), 0, 0.05);

  m.tile('brick_plain', box(aw, S - 0.05, 0.3, { bevel: 0.02 }), 0, 0, -0.13);
  m.solid(box(aw, 0.07, 0.16, { grain: 'u' }), { layer: 'planks', tint: 0xcdb295, shift: [index * 0.37, 0.2] }, 0, S - 0.05, -0.06);
  floor(m, 'paving', aw, depth - 0.1, 0, S, -depth / 2 - 0.05);
  if (index % 3 === 1) tetherRing(m, side * (aw / 2 + 0.22), 1.15, 0.065);

  m.block(0, high + rise * 0.8, -depth / 2, width, 1.6, depth);
  for (const s of [-1, 1]) m.block((s * (aw + width)) / 4, 0, -depth / 2, pier, WALL, depth);
  if (OPEN.has(what)) {
    camelOnly(m, 0, -0.93, width + 0.02, 1.9);
    for (const s of [-1, 1]) m.collideBox((s * (aw + width)) / 4, -depth / 2, pier, depth);
    // a stone to step up on
    m.solid(box(1.15, 0.26, 0.4, { bevel: 0.03 }), { layer: 'ground', tint: 0xe8dccb, shift: [index * 0.3, 0] }, 0, 0, 0.24);
  } else {
    m.tile('white_plaster', archFill({ aw: aw + 0.1, spring: high, rise, n: 14 }), 0, 0, -depth + 0.005);
    m.block(0, 0, -depth - 0.35, width, WALL, 0.7);
    m.collideBox(0, -0.93, width + 0.02, 1.9);
  }
  FILLED[what](m, k, side, index, width);
}
