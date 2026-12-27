import {
  basket,
  bowl,
  bread,
  candlestick,
  carpetRoll,
  cauldron,
  cups,
  ewer,
  jar,
  lidBasket,
  melon,
  oilLamp,
  tray,
} from '../../../../world/bazaar/goods/pieces.js';
import { STYLES } from '../../../../surfaces/styles.js';
import { rug } from './bedding.js';

import { firewood, hearth } from './hearth.js';
import { waterSkin } from './loads.js';
import { box, lathe } from './parts.js';
import { FLAME } from './lamps.js';

const COPPER = { layer: 'hammered', tint: 0xc87848, metal: 1 };

/** Merchants' rug with their supper on it, lit by a brass candlestick. */
export function supper(k, { x, z, turn }, i) {
  const m = k.within(x, 0, z, turn);
  rug(m, 0, 0, 0, { w: 2.5, d: 3.3, layer: i ? 'carpetA' : 'carpetB' });
  candlestick(m, 0.05, 0.03, 0, { h: 0.45, lit: true });
  m.lamp(0.05, 0.85, 0, { color: FLAME, intensity: 9, range: 10, flicker: 0.18 });
  tray(m, 0.35, 0.03, 0.45, { r: 0.27 });
  cups(m, 0.42, 0.045, 0.5, 2);
  cups(m, 0.25, 0.045, 0.38, 1);
  ewer(m, -0.4, 0.03, 0.35, { h: 0.32 });
  for (let b = 0; b < 3; b++) bread(m, -0.32, 0.03 + b * 0.043, -0.42, { r: 0.15 });
  basket(m, 0.42, 0.03, -0.45, { r: 0.17, h: 0.1, what: 'raisin' });
}

/** Supper for everybody: the big pot on the ground, and what the cook has cut and not yet cleared away. */
export function kitchen(k, { x, z }) {
  hearth(k, x, z, { r: 0.55, light: 17, range: 13 });
  const m = k.within(x, 0, z, 0);
  const board = m.within(1.35, 0, -1.35, 0.5);
  board.solid(box(0.95, 0.05, 0.5, { bevel: 0.01 }), { layer: 'planks', tint: 0xe0c8a4 }, 0, 0.3, 0);
  for (const s of [-1, 1]) board.solid(box(0.07, 0.3, 0.42), { layer: 'planks', tint: 0xc0a07c }, s * 0.38, 0, 0);
  board.collideBox(0, 0, 0.95, 0.5);
  for (let i = 0; i < 7; i++) {
    const carrot = lathe(
      [
        [0, 0],
        [0.011, 0.01],
        [0.019, 0.1],
        [0.021, 0.15],
        [0, 0.16],
      ],
      9,
    );
    board.detail(carrot, { layer: 'clay', tint: i % 3 ? 0xd8a030 : 0x8a3040 }, -0.3 + i * 0.035, 0.37, 0.05 + (i % 2) * 0.03, [
      Math.PI / 2,
      0,
      0.1 * i,
    ]);
  }
  bowl(board, 0.2, 0.35, 0.02, { r: 0.13, h: 0.07, what: 'walnut' });
  board.detail(box(0.17, 0.004, 0.035, { bevel: 0.001 }), STYLES.iron, -0.02, 0.352, -0.15, 0.4);
  board.detail(box(0.09, 0.018, 0.022, { bevel: 0.006 }), { layer: 'log', tint: 0x8a6040 }, -0.14, 0.35, -0.2, 0.4);
  for (let i = 0; i < 6; i++) bowl(m, -1.2, 0.02 + i * 0.026, -0.6, { r: 0.105, h: 0.055 });
  for (let i = 0; i < 3; i++) bowl(m, -1.0 + i * 0.02, 0.02 + i * 0.026, -0.9, { r: 0.105, h: 0.055 });
  cauldron(m, 1.9, 0, 0.35, { r: 0.24, style: COPPER });
  basket(m, 2.2, 0, -0.7, { r: 0.24, h: 0.22, what: 'walnut' });
  lidBasket(m, 0.35, 0, -1.9);
  jar(m, -0.35, 0, -2.0, { h: 0.6, kind: 0 });
  jar(m, 0.75, 0, -2.05, { h: 0.45, kind: 1 });
  firewood(m, -1.75, 0.6, { n: 25, turn: 0.2 });
  for (let i = 0; i < 4; i++) bread(m, 1.1, 0.02 + i * 0.042, 1.0, { r: 0.15, turn: i });
}

/** Carpets unrolled on the ground to be looked at by lamplight, and the reason for a loud discussion. */
export function carpetCorner(k, { x, z }) {
  const m = k.within(x, 0, z, 0.35);
  for (const [px, pz, turn, layer, y] of [
    [0, 0, 0.1, 'carpetA', 0],
    [-0.5, 0.35, 0.5, 'carpetB', 0.018],
    [0.35, -0.3, -0.25, 'carpetB', 0.036],
  ]) {
    rug(m, px, y, pz, { w: 1.6, d: 2.5, turn, layer });
  }
  for (let i = 0; i < 5; i++)
    carpetRoll(m, -1.75 + (i % 3) * 0.27, i > 2 ? 0.21 : 0, -1.25 + (i % 2) * 0.05, {
      len: 1.6,
      r: 0.13,
      turn: Math.PI / 2 + 0.03 * i,
    });
  oilLamp(m, 1.3, 0.02, 0.95);
  m.lamp(1.3, 0.45, 0.95, { color: FLAME, intensity: 6, range: 8, flicker: 0.2 });
}

export function music(k, { x, z }) {
  rug(k, x, 0, z, { w: 2.6, d: 2.9, turn: 0.3, layer: 'carpetB' });
  candlestick(k, x, 0.03, z, { h: 0.36, lit: true });
  k.lamp(x, 0.75, z, { color: FLAME, intensity: 7, range: 9, flicker: 0.2 });
  tray(k, x + 0.4, 0.03, z + 0.25, { r: 0.22 });
  for (let i = 0; i < 3; i++) melon(k, x - 0.45 + i * 0.05, 0.03, z + 0.4 - i * 0.24, { r: 0.1 });
  waterSkin(k, x - 2.3, z - 0.9);
}

/** Wooden platform with a chessboard on it. Timur's court played it; so did everybody waiting for a gate to open. */
/** A game half played: file, rank and size of each piece. The two sides sit to the left and the right. */
const CHESSMEN = [
  [0, 0, 1],
  [0, 3, 3],
  [0, 4, 2],
  [0, 7, 1],
  [1, 0, 0],
  [1, 1, 0],
  [1, 5, 0],
  [1, 6, 0],
  [2, 2, 1],
  [3, 3, 0],
  [2, 7, 0],
  [3, 5, 1],
  [7, 0, 1],
  [7, 4, 3],
  [7, 3, 2],
  [7, 7, 1],
  [6, 0, 0],
  [6, 2, 0],
  [5, 1, 1],
  [6, 6, 0],
  [6, 7, 0],
  [4, 4, 0],
  [5, 5, 1],
  [4, 6, 0],
];
const SQUARE = 0.078;

/** Turned pieces without faces, as they were made in Muslim lands: 0 is a foot soldier, 3 the shah. */
function chessman(rank) {
  const h = 0.05 + rank * 0.018,
    r = 0.021 + rank * 0.003;
  return lathe(
    [
      [r, 0],
      [r * 1.08, h * 0.12],
      [r * 0.78, h * 0.26],
      [r * 0.62, h * 0.55],
      [r * 0.9, h * 0.7],
      [r * 0.72, h * 0.84],
      [r * 0.3, h * 0.92],
      [r * 0.28, h],
      [0, h * 1.03],
    ],
    14,
  );
}

export function chess(k, { x, z, turn }) {
  const m = k.within(x, 0, z, turn),
    wood = { layer: 'planks', tint: 0xc8a680 };
  m.solid(box(2.3, 0.09, 1.5, { bevel: 0.015 }), wood, 0, 0.36, 0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1])
      m.solid(
        lathe(
          [
            [0.07, 0],
            [0.045, 0.08],
            [0.075, 0.2],
            [0.05, 0.36],
          ],
          12,
        ),
        { layer: 'log' },
        sx * 1.02,
        0,
        sz * 0.62,
      );
  }
  rug(m, 0, 0.445, 0, { w: 2.1, d: 1.35 });
  m.solid(box(0.72, 0.05, 0.72, { bevel: 0.008 }), { layer: 'carved', tint: 0x7a4428 }, 0, 0.455, 0);
  for (let i = 0; i < 64; i++) {
    const dark = ((i >> 3) + i) % 2;
    m.detail(
      box(SQUARE * 0.98, 0.004, SQUARE * 0.98, { bevel: 0.0006 }),
      { layer: 'planks', tint: dark ? 0x3a1c12 : 0xfff0d0 },
      ((i % 8) - 3.5) * SQUARE,
      0.504,
      ((i >> 3) - 3.5) * SQUARE,
    );
  }
  for (const [column, row, rank] of CHESSMEN) {
    m.detail(
      chessman(rank),
      { layer: 'clay', tint: column < 4 ? 0xfff2d8 : 0x9a2414, rough: 0.5 },
      (column - 3.5) * SQUARE,
      0.508,
      (row - 3.5) * SQUARE,
    );
  }
  oilLamp(m, 0.1, 0.46, -0.52);
  m.lamp(0.05, 0.98, -0.3, { color: FLAME, intensity: 6, range: 7, flicker: 0.2 });
  cups(m, -0.72, 0.465, 0.46, 2);
  m.collideBox(0, 0, 2.3, 1.5);
}
