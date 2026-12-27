import { ball, box, lathe, pole, rod, sheet, tube } from '../../../../world/bazaar/kit/shapes.js';
import { basket, cauldron, drape, saddle } from '../../../../world/bazaar/goods/pieces.js';
import { STYLES } from '../../../../surfaces/styles.js';

const WOOD = { layer: 'log', tint: 0xc4a880 };
/** Where the visitor finds things, in the tent's own directions. */
export const YARD = { loom: [2.9, 0, 5.1], curd: [-3.55, 0.93, 4.0], washing: [-4.9, 0, 1.2], pen: [-7.4, 0, 6.2] };

/** Work that is done in front of the tent: weaving, drying curd, washing, cooking, and a rope for the kids of the goats. */
export function buildYard(k) {
  loom(k);
  curdTable(k);
  washing(k);
  kitchenFire(k);
  tetherLine(k);
  firewood(k);
  saddle(k, 3.35, 0.42, 2.6, { turn: 0.4 });
  k.detail(pole(0.16, 0.17, 0.42, 12), WOOD, 3.35, 0, 2.6);
  k.stop(3.35, 2.6, 0.4);
}

/** A narrow band grows on a warp that is staked out along the ground, under three poles that carry the heddle. */
function loom(k) {
  const m = k.within(...YARD.loom, -0.35),
    long = 4.3,
    half = 0.11;
  for (const [x, z] of [
    [-0.62, -0.42],
    [0.62, -0.42],
    [0, 0.7],
  ]) {
    m.solid(rod([x, -0.05, z], [x * -0.06, 1.55, z * -0.05], 0.022, 7), WOOD);
  }
  m.detail(
    tube(
      [
        [-0.05, 1.5, -0.04],
        [0.05, 1.53, 0.05],
        [0.05, 1.48, -0.05],
        [-0.05, 1.5, 0.05],
      ],
      0.012,
      5,
    ),
    STYLES.rope,
  );
  for (const x of [-0.12, 0.12]) m.detail(rod([x * 0.2, 1.46, 0], [x, 0.36, 0], 0.0045, 4), STYLES.rope);
  m.detail(rod([-0.17, 0.36, 0], [0.17, 0.36, 0], 0.012, 6), WOOD);
  for (const z of [-1.15, long - 1.15]) {
    m.solid(rod([-0.24, 0.17, z], [0.24, 0.17, z], 0.02, 7), WOOD);
    for (const x of [-0.2, 0.2]) m.solid(rod([x, -0.1, z + Math.sign(z) * 0.03], [x, 0.26, z + Math.sign(z) * 0.03], 0.02, 6), WOOD);
  }
  const lift = (z) => 0.17 + 0.05 * Math.exp(-((z / 0.5) ** 2));
  for (let i = 0; i < 22; i++) {
    const x = (i / 21 - 0.5) * half * 2,
      tint = i < 3 || i > 18 ? 0x2a1c16 : i % 3 ? 0xb03426 : 0xe8d8b8;
    const line = [-0.55, 0, 0.5, long - 1.15].map((z, q) => [x, lift(z) + (i % 2 && q === 1 ? 0.09 : 0), z]);
    m.detail(tube(line, 0.0022, 3), { layer: 'cloth', tint });
  }
  // the finished part, wound round the near beam
  const g = sheet((u, v) => [(u - 0.5) * half * 2, 0.178 + 0.004 * Math.sin(v * 9), -1.15 + v * 0.62], 2, 6);
  g.uv = g.uv.map((_, i) => (i % 2 ? g.uv[i] * 0.7 : 0.01 + g.uv[i] * 0.115));
  m.cloth(g, { layer: 'carpetB' });
  m.detail(box(0.36, 0.055, 0.012, { bevel: 0.004 }), { ...WOOD, layer: 'planks' }, 0.02, 0.2, -0.46, [0.3, 0.05, 0]);
  for (const [x, z, tint] of [
    [0.42, -0.62, 0xb03426],
    [0.5, -0.5, 0xe8d8b8],
    [0.36, -0.47, 0x2a1c16],
  ]) {
    m.detail(ball(0.045, 0.043, 12, 8, { wobble: 0.08, seed: x }), { layer: 'cloth', tint }, x, 0.0, z);
  }
  k.stop(YARD.loom[0] - 0.4, YARD.loom[2] + 0.75, 0.75);
}

/** Balls of salted curd dry on a reed mat, out of reach of the dog. */
function curdTable(k) {
  const [x, y, z] = YARD.curd,
    m = k.within(x, 0, z, 0.3);
  for (const [px, pz] of [
    [-0.62, -0.36],
    [0.62, -0.36],
    [-0.6, 0.38],
    [0.63, 0.35],
  ]) {
    m.solid(pole(0.034, 0.026, y - 0.02, 7), WOOD, px, 0, pz, [pz * 0.1, 0, px * -0.06]);
    m.detail(rod([px, y - 0.05, pz], [px * 0.96, y + 0.12, pz], 0.017, 5), WOOD);
  }
  for (const pz of [-0.36, 0.37]) m.solid(rod([-0.74, y - 0.035, pz], [0.75, y - 0.03, pz], 0.021, 6), WOOD);
  for (let i = 0; i < 9; i++) m.detail(rod([-0.66 + i * 0.165, y - 0.012, -0.46], [-0.65 + i * 0.165, y - 0.01, 0.47], 0.011, 5), WOOD);
  const mat = (u, v) => [(u - 0.5) * 1.42, y + 0.004 + 0.006 * Math.sin(u * 14), (0.5 - v) * 0.92];
  m.cloth(sheet(mat, 16, 4, 1.42, 0.92), { layer: 'mat', tint: 0xe8d6ae });
  for (let row = 0; row < 9; row++) {
    for (let i = 0; i < 14; i++) {
      if (k.rnd.chance(0.12)) continue;
      const size = k.rnd.range(0.016, 0.022),
        at = [-0.62 + i * 0.094 + k.rnd.around(0, 0.014), y + 0.008, -0.38 + row * 0.092 + k.rnd.around(0, 0.013)];
      m.detail(
        ball(size, size * 0.84, 8, 5, { wobble: 0.16, seed: i + row * 9 }),
        { layer: 'clay', tint: k.rnd.pick([0xf7eedc, 0xefe3c8, 0xfaf4e6]) },
        ...at,
      );
    }
  }
  k.stop(x, z, 0.62);
}

function washing(k) {
  const [x, , z] = YARD.washing,
    line = [
      [0, 1.72, -1.5],
      [0.02, 1.6, 0],
      [0, 1.74, 1.7],
    ],
    m = k.within(x, 0, z);
  for (const pz of [-1.5, 1.7]) {
    m.solid(pole(0.034, 0.024, 1.8, 7), WOOD, 0, 0, pz, [0, 0, pz * 0.02]);
    m.solid(rod([0, 1.72, pz], [0, 0.02, pz + Math.sign(pz) * 0.9], 0.007, 4), STYLES.rope);
    k.stop(x, z + pz, 0.12);
  }
  m.solid(tube(line, 0.007, 5), STYLES.rope);
  const cloths = [
    [-1.0, 0.5, 0.9, { layer: 'cloth', tint: 0xe9dfc8 }],
    [-0.35, 0.55, 0.62, { layer: 'cloth', tint: 0x9c3428 }],
    [0.3, 0.42, 1.0, { layer: 'stripes' }],
    [0.95, 0.6, 0.8, { layer: 'cloth', tint: 0x4d6a72 }],
  ];
  for (const [pz, w, h, style] of cloths) drape(m, 0.01, 1.62, pz, { w, h, style, folds: 3, turn: Math.PI / 2, sway: 1 });
}

/** Three stones, a black pot, ash, and dung cakes stacked to dry. */
function kitchenFire(k) {
  const m = k.within(-2.1, 0, 6.3);
  for (const a of [0.4, 2.5, 4.6]) {
    m.detail(
      ball(0.13, 0.1, 10, 6, { wobble: 0.25, seed: a }),
      { layer: 'ground', tint: 0x5c5048 },
      Math.sin(a) * 0.29,
      -0.02,
      Math.cos(a) * 0.29,
    );
  }
  m.detail(
    lathe(
      [
        [0.42, 0],
        [0.26, 0.028],
        [0.08, 0.04],
        [0, 0.04],
      ],
      18,
      { wobble: 0.2 },
    ),
    { layer: 'powder', tint: 0x7d766e },
    0.05,
    0,
    0.03,
  );
  cauldron(m, 0, 0.15, 0, { r: 0.33, style: { ...STYLES.iron, tint: 0x2a2420 } });
  k.stop(-2.1, 6.3, 0.45);
  for (let i = 0; i < 46; i++) {
    const row = Math.floor(i / 12),
      a = (i % 12) * 0.52 + row * 0.2,
      r = 0.36 - row * 0.05;
    const cake = lathe(
      [
        [0, 0.0],
        [0.1, 0.002],
        [0.115, 0.018],
        [0.09, 0.036],
        [0, 0.04],
      ],
      10,
      { wobble: 0.14, seed: i },
    );
    m.detail(cake, { layer: 'powder', tint: 0x6a5238 }, 1.25 + Math.sin(a) * r, 0.01 + row * 0.13, 0.35 + Math.cos(a) * r, [1.15, a, 0]);
  }
  k.stop(-0.85, 6.65, 0.5);
  basket(k, -2.9, 0, 6.0, { r: 0.24, h: 0.24 });
}

/** The young goats are looped to one long rope, so that their mothers come home to be milked. */
function tetherLine(k) {
  const [x, , z] = YARD.pen;
  for (const pz of [-1.9, 1.9]) k.solid(rod([x, -0.1, z + pz], [x, 0.36, z + pz * 1.04], 0.022, 6), WOOD);
  const line = Array.from({ length: 15 }, (_, i) => [
    x + 0.02 * Math.sin(i * 2),
    0.28 - 0.16 * Math.sin((i / 14) * Math.PI),
    z - 1.9 + (i / 14) * 3.8,
  ]);
  k.solid(tube(line, 0.009, 5), STYLES.rope);
  for (let i = 1; i < 7; i++) {
    const pz = z - 1.9 + i * 0.54,
      loop = Array.from({ length: 9 }, (_, q) => [x + 0.16 + Math.cos(q * 0.785) * 0.09, 0.03, pz + Math.sin(q * 0.785) * 0.09]);
    k.detail(tube([[x, 0.15, pz], ...loop], 0.006, 4), STYLES.rope);
  }
}

function firewood(k) {
  for (let i = 0; i < 26; i++) {
    const a = k.rnd.around(0.2, 0.5),
      y = 0.05 + Math.floor(i / 7) * 0.09,
      long = k.rnd.range(0.35, 0.6),
      [x, z] = [3.75 + k.rnd.around(0, 0.12), -1.4 + (i % 7) * 0.13];
    const bend = k.rnd.around(0, 0.09);
    const limb = [
      [-long, 0, 0],
      [-long * 0.3, bend, 0.04],
      [long * 0.4, -bend, -0.03],
      [long, bend * 0.4, 0],
    ];
    k.detail(
      tube(limb, (t) => 0.034 - 0.014 * t, 7),
      { layer: 'log', tint: 0xb09a80 },
      x,
      y,
      z,
      a,
    );
  }
  k.stop(3.75, -1.0, 0.55);
}
