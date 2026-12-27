import { basket, bread, cauldron, cups, ewer, jar, oilLamp, saddle, straps, tray } from '../../../../world/bazaar/goods/pieces.js';
import { STYLES } from '../../../../surfaces/styles.js';
import { bolster, mattress, quiltPile, rope, rug } from './bedding.js';
import { hearth } from './hearth.js';
import { FLAME } from './lamps.js';
import { box, lathe, sheet, tube } from './parts.js';

const { PI, cos, sin } = Math;
const CARVED = { layer: 'carved', tint: 0xb05a3a };
/** Just inside the willow lattice. */
const WALL = 2.56;

/** Woven and felt hangings on the lattice: middle of each as an angle from the door, width, upper and lower edge. */
const HANGINGS = [
  { at: 1.05, wide: 0.95, top: 1.3, low: 0.42, layer: 'carpetB' },
  { at: 1.75, wide: 1.25, top: 1.36, low: 0.3, layer: 'carpetA' },
  { at: 2.5, wide: 1.1, top: 1.3, low: 0.35, layer: 'ikat' },
  { at: PI, wide: 1.5, top: 1.38, low: 0.25, layer: 'carpetB' },
  { at: -2.5, wide: 1.1, top: 1.3, low: 0.35, layer: 'stripes', tint: 0xe08a70 },
  { at: -1.75, wide: 1.25, top: 1.36, low: 0.3, layer: 'carpetA' },
  { at: -1.05, wide: 0.95, top: 1.3, low: 0.42, layer: 'ikat', tint: 0xd8e0f0 },
];

function hanging(m, { at, wide, top, low, layer, tint = 0xffffff }) {
  const point = (u, v) => {
    const a = at + ((0.5 - u) * wide) / WALL,
      loose = 0.02 * sin(u * 13 + at) * v + 0.03 * sin(u * PI) * v,
      sag = 0.05 * sin(u * PI) * (1 - v);
    return [sin(a) * (WALL - loose), low + (top - low) * (1 - v) - sag, cos(a) * (WALL - loose)];
  };
  m.cloth(sheet(point, 18, 8), { layer, tint, sway: 0.02 });
  for (let i = 0; i <= 9; i++) {
    const [x, y, z] = point(i / 9, 1);
    m.detail(
      tube(
        [
          [x, y, z],
          [x * 0.995, y - 0.09, z * 0.995],
        ],
        0.009,
        5,
      ),
      { layer: 'cloth', tint: i % 2 ? 0x8a2c22 : 0xd8b070 },
    );
  }
}

/** The woven band under the roof poles, with tassels. */
function band(m) {
  const around = (u, v) => {
    const a = 0.36 + u * (2 * PI - 0.72);
    return [sin(a) * 2.5, 1.44 + v * 0.17 - 0.035 * Math.abs(sin(u * 11 * PI)), cos(a) * 2.5];
  };
  m.cloth(sheet(around, 90, 2, 15, 0.2), { layer: 'stripes', tint: 0xe06a50 });
  for (let i = 0; i <= 11; i++) {
    const [x, y, z] = around(i / 11, 0);
    m.detail(
      lathe(
        [
          [0, 0],
          [0.02, 0.01],
          [0.014, 0.1],
          [0.018, 0.12],
          [0, 0.14],
        ],
        8,
      ),
      { layer: 'cloth', tint: i % 2 ? 0x2c5a6a : 0xb03828 },
      x * 0.99,
      y - 0.13,
      z * 0.99,
    );
  }
}

/** Swinging cradle: a painted box on two curved runners, with a rail to rock it by. */
function cradle(m, x, z, turn) {
  const k = m.within(x, 0.02, z, turn);
  for (const end of [-0.36, 0.36]) {
    const runner = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 8 - 0.5) * 1.5;
      return [sin(a) * 0.34, 0.36 - cos(a) * 0.34, end];
    });
    k.solid(tube(runner, 0.018, 7), CARVED);
    k.solid(box(0.4, 0.3, 0.03), CARVED, 0, 0.13, end);
    k.solid(box(0.035, 0.34, 0.035), CARVED, 0, 0.42, end);
  }
  for (const side of [-0.2, 0.2]) k.solid(box(0.03, 0.2, 0.74), CARVED, side, 0.13, 0);
  k.solid(
    tube(
      [
        [0, 0.74, -0.4],
        [0, 0.74, 0.4],
      ],
      0.02,
      8,
    ),
    CARVED,
  );
  mattress(k, 0, 0.27, 0, { w: 0.36, d: 0.68, h: 0.08 });
  const cover = (u, v) => [(u - 0.5) * 0.62, 0.75 - Math.abs(u - 0.5) ** 1.6 * 1.05, -0.02 + (0.5 - v) * 0.5];
  k.cloth(sheet(cover, 14, 4), { layer: 'ikat', tint: 0xffffff });
}

/** Bowls, jugs and the sour-milk bag beside the door. */
function vessels(m) {
  const shelf = m.within(1.95, 0, 1.2, -2.1);
  shelf.solid(box(0.95, 0.035, 0.3, { bevel: 0.006 }), { layer: 'planks', tint: 0xd0a880 }, 0, 0.42, 0);
  for (const s of [-0.42, 0.42]) shelf.solid(box(0.04, 0.42, 0.26), { layer: 'planks', tint: 0xb89070 }, s, 0, 0);
  ewer(shelf, -0.3, 0.455, 0, { h: 0.34 });
  ewer(shelf, -0.08, 0.455, 0.03, { h: 0.26 });
  cups(shelf, 0.12, 0.455, 0.04, 4);
  cups(shelf, 0.28, 0.455, -0.03, 3);
  cauldron(shelf, 0.18, 0.02, 0.02, { r: 0.17 });
  jar(shelf, -0.24, 0.02, 0.02, { h: 0.36, kind: 0 });
  jar(m, -1.85, 0.02, 1.45, { h: 0.58, kind: 0 });
  jar(m, -1.5, 0.02, 1.85, { h: 0.42, kind: 0 });
  m.solid(
    lathe(
      [
        [0, 0],
        [0.12, 0.02],
        [0.17, 0.14],
        [0.14, 0.34],
        [0.06, 0.48],
        [0.05, 0.56],
      ],
      18,
      { wobble: 0.03, seed: 4 },
    ),
    STYLES.leather,
    -2.2,
    0.62,
    0.85,
  );
  rope(m, [-2.2, 1.16, 0.85], [-2.35, 1.42, 0.9], { sag: 0 });
}

/** Inside the felt tent: hangings on the lattice, rugs edge to edge, the bedding of the day, the fire under the smoke ring. */
export function yurtRoom(m) {
  for (const [x, z, turn, layer] of [
    [0, -1.35, PI / 2, 'carpetA'],
    [-1.35, 0.35, 0.1, 'carpetB'],
    [1.35, 0.35, -0.1, 'carpetB'],
  ]) {
    rug(m, x, 0, z, { w: 1.5, d: 2.3, turn, layer });
  }
  HANGINGS.forEach((plan) => hanging(m, plan));
  band(m);
  hearth(m, 0, 0.25, { r: 0.36, pot: 'cauldron', light: 9, range: 7 });

  m.solid(box(1.15, 0.5, 0.5, { bevel: 0.015 }), CARVED, 0.15, 0.02, -2.0);
  for (const x of [-0.32, 0.15, 0.62]) m.solid(box(0.05, 0.52, 0.52, { bevel: 0.004 }), STYLES.brass, x, 0.015, -2.0);
  quiltPile(m, 0.15, 0.52, -2.0, { count: 7, w: 1.1 });
  m.solid(box(0.62, 0.36, 0.4, { bevel: 0.012 }), { layer: 'carved', tint: 0x4f8a86 }, -0.95, 0.02, -1.85, 0.4);
  oilLamp(m, -0.95, 0.38, -1.85);
  m.lamp(-0.9, 0.85, -1.6, { color: FLAME, intensity: 5, range: 6, flicker: 0.2 });

  mattress(m, -1.55, 0.02, 0.3, { w: 0.75, d: 1.5, turn: 0.2 });
  mattress(m, 1.55, 0.02, 0.35, { w: 0.75, d: 1.5, turn: -0.2 });
  bolster(m, -2.05, 0.05, 0.1, { turn: PI / 2 });
  bolster(m, 2.05, 0.05, 0.1, { turn: PI / 2 });
  cradle(m, -1.35, -0.95, 0.9);
  vessels(m);
  saddle(m, 1.75, 0.05, -1.25, { turn: 2.2 });
  basket(m, 1.05, 0.02, -1.75, { r: 0.2, h: 0.2, what: 'apricot' });
  tray(m, -0.75, 0.03, 0.95, { r: 0.24 });
  cups(m, -0.7, 0.045, 1.0, 2);
  for (let i = 0; i < 3; i++) bread(m, -0.85, 0.045 + i * 0.04, 0.88, { r: 0.12 });
  straps(m, 2.3, 1.35, -0.75, { n: 3, h: 0.6 });
}
