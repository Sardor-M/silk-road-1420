import {
  basket,
  bolt,
  book,
  bottle,
  bowl,
  bread,
  carpetRoll,
  cups,
  dish,
  drape,
  ewer,
  jar,
  oilLamp,
  papers,
  straps,
  tray,
  vase,
} from '../../../../world/bazaar/goods/pieces.js';
import { HEIGHT } from '../../layout.js';
import { NICHE, SUFA } from '../plan.js';
import { bolster, boot, mattress, quiltPile, rug, sleeper } from './bedding.js';
import { pack } from './pack.js';
import { archFill, archRing, archWall, box, face, floor, lathe, sheet, tube, vault } from './parts.js';
import { FLAME } from './lamps.js';

const S = SUFA;
const DOOR = { w: 1.2, spring: 1.55, rise: 0.62, thick: 0.35 };
/** The rooms begin behind the back wall of the niche. Vault: where it springs and how far it rises above the floor. */
const DEEP = 4.4,
  VAULT = { spring: 2.25, rise: 1.25 };

/** The wall between niche and room with an open door in it, for rooms and stairs alike. */
export function doorway(m) {
  const { aw, spring, rise, depth } = NICHE,
    back = -depth + 0.005,
    jamb = (aw - DOOR.w) / 2;
  const wall = { aw: DOOR.w, spring: S + DOOR.spring, rise: DOOR.rise, depth: DOOR.thick, n: 14, sides: false };
  m.tile('white_plaster', archWall({ ...wall, w: aw + 0.1, h: S + spring }), 0, 0, back);
  // the round top of the niche above it
  const top = archFill({ aw: aw + 0.1, sill: S + spring, spring: S + spring, rise, n: 14 });
  m.tile('white_plaster', top, 0, 0, back);
  archRing(m, 'brick_plain', DOOR.w + 0.08, S + DOOR.spring, DOOR.rise, 0.055, 0, 0, back + 0.01);
  m.solid(box(DOOR.w, 0.05, DOOR.thick + 0.06, { bevel: 0.015 }), { layer: 'planks', tint: 0xb89878 }, 0, S - 0.02, back - DOOR.thick / 2);
  for (const s of [-1, 1]) {
    m.collideBox((s * (DOOR.w + jamb)) / 2, back - DOOR.thick / 2, jamb, DOOR.thick);
    m.block((s * (DOOR.w + jamb)) / 2, 0, back - DOOR.thick / 2, jamb, HEIGHT.court, 0.5);
    // the leaves stand open against the wall inside
    const leaf = m.within(s * (DOOR.w / 2 + 0.02), S + 0.02, back - DOOR.thick - 0.03, s * 0.16);
    leaf.solid(box(0.58, 1.75, 0.045, { bevel: 0.008 }), { layer: 'carved', tint: 0xc8a888, shift: [0.5, 0] }, s * 0.3, 0, 0);
  }
  m.block(0, S + DOOR.spring + DOOR.rise, back - DOOR.thick / 2, DOOR.w, 3, 0.5);
}

/** Bare room: door wall, plastered sides, a brick vault, shelves pressed into the back wall. Returns a kit on its floor. */
export function room(m, width) {
  const W = width - 0.55,
    near = -NICHE.depth - DOOR.thick,
    mid = near - DEEP / 2,
    { spring, rise } = VAULT;
  doorway(m);
  const r = m.within(0, S, near, 0);
  const inner = {
    w: W,
    h: spring + rise,
    aw: DOOR.w,
    spring: DOOR.spring,
    rise: DOOR.rise,
    depth: 0.01,
    n: 14,
    back: false,
    sides: false,
  };
  r.within(0, 0, -0.002, Math.PI).tile('white_plaster', archWall(inner));
  r.tile('brick_plain', vault(W, spring, rise, DEEP));
  floor(r, 'paving', W, DEEP, 0, 0, -DEEP / 2);
  for (const s of [-1, 1]) {
    face(r, 'white_plaster', DEEP, spring + 0.08, (s * W) / 2, 0, -DEEP / 2, (-s * Math.PI) / 2);
    face(r, 'weave_brick', DEEP, 0.62, s * (W / 2 - 0.012), 0, -DEEP / 2, (-s * Math.PI) / 2);
    m.collideBox(s * (W / 2 + 0.2), mid, 0.4, DEEP);
    m.block(s * (W / 2 + 0.3), 0, mid, 0.6, 5, DEEP);
  }
  shelves(r, W, spring + rise);
  m.collideBox(0, near - DEEP - 0.1, W, 0.5);
  m.block(0, 0, near - DEEP - 0.3, W, 5, 0.6);
  m.block(0, S + spring + rise * 0.75, mid, W, 1.6, DEEP);
  return Object.assign(r, { wide: W, deep: DEEP });
}

/** Back wall with two rows of arched niches, as in houses here. */
const SHELF = { w: 0.82, spring: 0.42, rise: 0.3, deep: 0.3, rows: [0.75, 1.72] };
function shelves(r, W, high) {
  const n = 3,
    step = (W - 0.2) / n,
    z = -DEEP + SHELF.deep;
  for (const y of SHELF.rows) {
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * step;
      const niche = {
        w: step,
        h: 0.97,
        aw: SHELF.w,
        sill: 0.05,
        spring: SHELF.spring + 0.05,
        rise: SHELF.rise,
        depth: SHELF.deep,
        n: 10,
        back: false,
        sides: false,
      };
      r.tile('white_plaster', archWall(niche), x, y, z);
      r.solid(
        box(SHELF.w - 0.01, 0.03, SHELF.deep, { bevel: 0.006 }),
        { layer: 'planks', tint: 0xc0a080 },
        x,
        y + 0.03,
        z - SHELF.deep / 2,
      );
    }
  }
  face(r, 'white_plaster', W, high, 0, 0, -DEEP + 0.004);
  face(r, 'white_plaster', W, SHELF.rows[0], 0, 0, z);
  face(r, 'white_plaster', W, high - SHELF.rows[1] - 0.97, 0, SHELF.rows[1] + 0.97, z);
  for (const s of [-1, 1]) face(r, 'white_plaster', 0.1, 1.94, s * (W / 2 - 0.05), SHELF.rows[0], z);
}
const shelfAt = (r, row, i) => [(i - 1) * ((r.wide - 0.2) / 3), SHELF.rows[row] + 0.062, -DEEP + SHELF.deep / 2];

function lampOn(r, x, y, z, { intensity = 5, range = 7, forward = 0.12 } = {}) {
  oilLamp(r, x, y, z);
  r.lamp(x, y + 0.22, z + forward, { color: FLAME, intensity, range, flicker: 0.22 });
}

/** A row of pegs with what people took off for the night. */
function pegs(r, side) {
  const x = side * (r.wide / 2 - 0.03);
  r.solid(box(2.2, 0.09, 0.035, { bevel: 0.006 }), { layer: 'planks', tint: 0xb09070 }, x, 1.72, -1.9, (side * Math.PI) / 2);
  for (let i = 0; i < 5; i++) {
    const z = -1.0 - i * 0.44;
    r.detail(
      tube(
        [
          [x, 1.765, z],
          [x - side * 0.09, 1.79, z],
        ],
        0.012,
        6,
      ),
      { layer: 'log' },
    );
    if (i === 1) straps(r, x - side * 0.05, 1.77, z, { n: 3, h: 0.6 });
    else if (i !== 3)
      drape(r, x - side * 0.08, 1.8, z, {
        w: 0.36,
        h: 0.95 + i * 0.05,
        folds: 2,
        deep: 0.05,
        turn: (side * Math.PI) / 2,
        sway: 0.02,
      });
  }
}

/** Travellers who paid for a roof: four asleep in a row, one place still free. */
export function dormitory(r) {
  const mat = (u, v) => [(u - 0.5) * (r.wide - 0.1), 0.006, (0.5 - v) * (r.deep - 0.1)];
  r.cloth(sheet(mat, 4, 4, r.wide, r.deep), { layer: 'mat', tint: 0xe8d8b0 }, 0, 0, -r.deep / 2);
  for (let i = 0; i < 3; i++) sleeper(r, r.wide / 2 - 1.1, 0.01, -0.85 - i * 1.06, { turn: -Math.PI / 2 + 0.05 * (i - 1), boots: false });
  for (let i = 0; i < 6; i++) boot(r, r.wide / 2 - 2.35 + (i % 2) * 0.13, 0, -0.75 - (i >> 1) * 1.05, { turn: -1.4 + 0.2 * (i % 3) });
  mattress(r, -r.wide / 2 + 0.5, 0.01, -2.55, { w: 0.8, d: 1.9 });
  quiltPile(r, -r.wide / 2 + 0.5, 0.09, -3.2, { count: 2, w: 0.7, d: 0.45 });
  bowl(r, -r.wide / 2 + 0.35, 0.01, -1.15, { r: 0.12, h: 0.06 });
  bread(r, -r.wide / 2 + 0.36, 0.05, -1.15, { r: 0.1 });
  jar(r, -r.wide / 2 + 0.3, 0.01, -0.55, { h: 0.55, kind: 0 });
  pegs(r, -1);
  const [x, y, z] = shelfAt(r, 0, 1);
  lampOn(r, x, y, z + 0.06, { intensity: 5, forward: 0.62 });
  for (const [row, i] of [
    [0, 0],
    [1, 0],
    [1, 2],
  ]) {
    const at = shelfAt(r, row, i);
    if (i) bottle(r, ...at, { h: 0.22 });
    else jar(r, ...at, { h: 0.26, kind: 1 });
  }
  quiltPile(r, ...shelfAt(r, 0, 2), { count: 3, w: 0.62, d: 0.24 });
  r.site.collideBox(r.f, r.wide / 2 - 1.05, -1.9, 2.1, 3.3);
}

/** A cloth and stone merchant's rented room: shelves full, a low table with scales, the best things nearest the lamp. */
export function merchantRoom(r) {
  rug(r, 0, 0.002, -2.1, { w: 2.3, d: 3.2 });
  const table = r.within(0.15, 0, -2.35, 0.08);
  table.solid(box(1.05, 0.05, 0.62, { bevel: 0.012 }), { layer: 'carved', tint: 0xd0a880 }, 0, 0.27, 0);
  for (const s of [-1, 1])
    for (const q of [-1, 1])
      table.solid(
        lathe(
          [
            [0.03, 0],
            [0.045, 0.06],
            [0.03, 0.14],
            [0.05, 0.27],
          ],
          10,
        ),
        { layer: 'log' },
        s * 0.45,
        0,
        q * 0.24,
      );
  table.collideBox(0, 0, 1.05, 0.62);
  lampOn(table, 0.4, 0.32, -0.12, { intensity: 6 });
  book(table, -0.28, 0.325, 0.04, { w: 0.2, d: 0.28, turn: 0.25 });
  papers(table, -0.02, 0.325, -0.17, { w: 0.24, d: 0.18, h: 0.03, turn: -0.1 });
  mattress(r, 0.15, 0.01, -3.1, { w: 0.95, d: 0.75, h: 0.09 });
  bolster(r, -0.65, 0.01, -3.15, { turn: Math.PI / 2 });
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 3; i++) {
      const [x, y, z] = shelfAt(r, row, i),
        kind = (row * 3 + i) % 3;
      if (kind === 0)
        for (let j = 0; j < 7; j++)
          bolt(r, x - 0.24 + (j % 4) * 0.155 + (j > 3 ? 0.08 : 0), y + (j > 3 ? 0.125 : 0), z, {
            r: 0.062,
            len: 0.25,
            turn: Math.PI / 2,
          });
      else if (kind === 1) {
        vase(r, x - 0.18, y, z, { h: 0.3 });
        dish(r, x + 0.14, y + 0.15, z - 0.08, { r: 0.15, lean: 1.3 });
      } else for (let j = 0; j < 4; j++) bottle(r, x - 0.25 + j * 0.16, y, z + 0.02 * (j % 2), { h: 0.19 + 0.03 * (j % 3) });
    }
  }
  for (let i = 0; i < 4; i++)
    carpetRoll(r, r.wide / 2 - 0.2 - (i % 2) * 0.24, 0, -3.35 + (i >> 1) * 0.24, { r: 0.11, len: 1.5 + 0.1 * i, stand: true });
  pack(r, -r.wide / 2 + 0.38, 0, -1.0, { w: 0.9, turn: Math.PI / 2 });
  pack(r, -r.wide / 2 + 0.38, 0.4, -1.05, { w: 0.86, turn: Math.PI / 2 + 0.05 });
  pack(r, -r.wide / 2 + 0.38, 0, -2.0, { w: 0.88, turn: Math.PI / 2 - 0.04 });
  r.site.collideBox(r.f, -r.wide / 2 + 0.3, -1.5, 0.6, 2.0);
  r.solid(box(0.72, 0.42, 0.46, { bevel: 0.012 }), { layer: 'carved', tint: 0xa86a48 }, r.wide / 2 - 0.4, 0, -1.0, -Math.PI / 2);
  basket(r, r.wide / 2 - 0.42, 0.42, -1.0, { r: 0.17, h: 0.12, what: 'pistachio' });
  tray(r, 0.75, 0.02, -1.5, { r: 0.2 });
  cups(r, 0.78, 0.035, -1.48, 2);
  ewer(r, 0.98, 0.02, -1.75, { h: 0.28 });
}
