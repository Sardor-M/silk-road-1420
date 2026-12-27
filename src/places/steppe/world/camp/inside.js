import { ball, box, lathe, pole, rod, sheet, tube } from '../../../../world/bazaar/kit/shapes.js';
import { plank } from '../../../../world/bazaar/kit/joinery.js';
import { basket, bowl, cauldron, folded, jar, sack, saddle } from '../../../../world/bazaar/goods/pieces.js';
import { STYLES } from '../../../../surfaces/styles.js';
import { TENT, onWall } from './shape.js';

const WOODEN = { layer: 'planks', tint: 0xc9986a, rough: 0.8 };
const FLOOR = 0.035;
/** Where things are taken and used, seen from the middle of the tent with the door along +z. */
export const PLACES = {
  kumis: [-1.72, 1.02, 0.42],
  cloth: [-0.1, FLOOR + 0.02, -0.98],
  seat: [-0.98, 0.1, -0.62],
};

/** A home that is packed onto two camels: chests and bedding at the back, tack on the left, food on the right. */
export function furnish(k) {
  floor(k);
  chests(k);
  milkBag(k);
  hearth(k);
  meal(k);
  kitchen(k);
  onTheWalls(k);
  const [x, y, z] = PLACES.seat;
  cushion(k, x, y - 0.075, z, 0x9c3a2c);
  cushion(k, 0.72, FLOOR, -1.42, 0x3c5a62);
  k.stop(0, -2.25, 2.3, 0.7);
  k.stop(0, 0.42, 0.42);
  k.stop(-1.85, 0.42, 0.36);
}

/** A rug lying on the uneven floor. */
function rug(k, x, z, wide, long, { which = 'carpetA', turn = 0, tint = 0xffffff, y = FLOOR } = {}) {
  const wave = k.rnd.next() * 6,
    point = (u, v) => [(u - 0.5) * wide, 0.012 + 0.006 * Math.sin(u * 5 + wave) + 0.005 * Math.sin(v * 7 + wave), (0.5 - v) * long];
  k.cloth(sheet(point, 8, 8), { layer: which, tint }, x, y, z, turn);
}

function floor(k) {
  const point = (u, v) => {
    const a = u * Math.PI * 2,
      r = v * (TENT.radius - 0.06);
    return [Math.sin(a) * r, FLOOR - 0.008 + 0.005 * Math.sin(a * 5 + r * 4), Math.cos(a) * r];
  };
  k.cloth(sheet(point, 40, 5, 9, 2.8), { layer: 'powder', tint: 0x9d8a6c });
  rug(k, 0.05, -1.18, 2.3, 1.35, { which: 'carpetA' });
  rug(k, -1.35, -0.35, 1.2, 1.9, { which: 'carpetB', turn: 0.5, tint: 0xe8d6c4, y: FLOOR + 0.004 });
  rug(k, 1.5, -0.35, 1.1, 1.8, { which: 'carpetB', turn: -0.42, tint: 0xd8b8a0, y: FLOOR + 0.003 });
}

function cushion(k, x, y, z, tint) {
  const profile = [
    [0, 0],
    [0.2, 0.002],
    [0.265, 0.03],
    [0.27, 0.055],
    [0.2, 0.085],
    [0.05, 0.095],
    [0, 0.094],
  ];
  k.detail(lathe(profile, 22, { wobble: 0.05, seed: tint }), { layer: 'cloth', tint }, x, y, z);
}

const QUILTS = [0x9a2f28, 0x2f5a70, 0xc08a34, 0x6a2440, 0x3f6a48, 0xb85a34, 0xe0d0b0, 0x35486e];

function chests(k) {
  for (const [x, tint] of [
    [-0.6, 0xb8623c],
    [0.62, 0xa85838],
  ]) {
    const turn = x * -0.22,
      m = k.within(x, FLOOR, -2.2, turn);
    m.solid(box(1.04, 0.44, 0.46, { bevel: 0.012 }), { layer: 'carved', tint });
    m.solid(box(1.1, 0.04, 0.5, { bevel: 0.01 }), { layer: 'planks', tint }, 0, 0.44, 0);
    for (const s of [-0.38, 0.38]) m.detail(box(0.035, 0.46, 0.012, { bevel: 0.003 }), STYLES.iron, s, 0, 0.232);
    m.detail(box(0.1, 0.12, 0.014, { bevel: 0.003 }), STYLES.brass, 0, 0.3, 0.234);
    let y = 0.48;
    for (let i = 0; i < 7; i++) {
      const h = k.rnd.range(0.07, 0.12),
        layer = k.rnd.pick(['cloth', 'cloth', 'ikat', 'stripes']);
      const look = { layer, tint: layer === 'cloth' ? k.rnd.pick(QUILTS) : 0xffffff, shift: [k.rnd.next(), k.rnd.next()] };
      folded(m, k.rnd.around(0, 0.02), y, 0, {
        w: 0.98 - k.rnd.range(0, 0.1),
        d: 0.42,
        h,
        style: look,
        turn: k.rnd.around(0, 0.03),
      });
      y += h;
    }
    m.detail(tube(roundBolster(), 0.09, 12), { layer: 'stripes' }, 0, y + 0.09, 0);
  }
}
const roundBolster = () => [-0.42, -0.2, 0.2, 0.42].map((x) => [x, 0, 0]);

/** Mare's milk ferments in a smoked leather bag on a frame, and everybody who passes gives it a stir. */
function milkBag(k) {
  const m = k.within(-1.9, FLOOR, 0.42, 0.9);
  for (const x of [-0.36, 0.36]) {
    for (const z of [-0.2, 0.2]) m.solid(pole(0.022, 0.017, 1.02, 7), { layer: 'log', tint: 0xc79a6c }, x, 0, z, [z * -0.25, 0, x * 0.12]);
    m.detail(rod([x * 0.9, 0.98, -0.2], [x * 0.9, 0.98, 0.2], 0.016, 6), { layer: 'log' });
  }
  m.detail(rod([-0.44, 1.0, 0], [0.44, 1.0, 0], 0.02, 7), { layer: 'log' });
  const leather = { layer: 'clay', tint: 0x5a3018, rough: 0.6 };
  const body = (u, v) => {
    const a = u * Math.PI * 2,
      r = 0.05 + 0.25 * Math.sin(Math.min(1, v * 1.15) * 2.7) ** 0.8 * (1 - 0.45 * v),
      square = 1 + 0.13 * Math.cos(a * 4) * Math.sin(v * 3);
    return [Math.cos(a) * r * square * 1.12, 0.17 + v * 0.7, -Math.sin(a) * r * square * 0.8];
  };
  m.cloth(sheet(body, 28, 14, 1.4, 0.8), leather);
  m.detail(
    lathe(
      [
        [0.075, 0],
        [0.085, 0.05],
        [0.1, 0.07],
        [0.088, 0.075],
        [0.06, 0.02],
      ],
      16,
    ),
    leather,
    0,
    0.84,
    0,
  );
  for (const x of [-0.24, 0.24]) m.detail(rod([x * 0.75, 0.66, 0], [x, 1.0, 0], 0.009, 5), STYLES.rope);
  m.detail(pole(0.013, 0.016, 1.02, 7), WOODEN, 0, 0.42, 0, [0.06, 0, -0.09]);
  m.detail(ball(0.032, 0.028, 10, 6), WOODEN, 0.125, 1.42, 0.06);
  bowl(m, 0.5, 0.0, 0.32, { r: 0.13, h: 0.075, style: WOODEN });
}

/** The fire is out in the heat of the day; ash and a black pot stay. */
function hearth(k) {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + k.rnd.around(0, 0.1),
      r = 0.36;
    const stone = ball(k.rnd.range(0.06, 0.085), k.rnd.range(0.035, 0.05), 9, 5, { wobble: 0.22, seed: i * 3.1 });
    k.detail(stone, { layer: 'ground', tint: 0x6a5c50 }, Math.sin(a) * r, 0.01, 0.42 + Math.cos(a) * r);
  }
  k.detail(
    lathe(
      [
        [0.33, 0],
        [0.24, 0.022],
        [0.1, 0.034],
        [0, 0.036],
      ],
      20,
      { wobble: 0.16 },
    ),
    { layer: 'powder', tint: 0x8d867c },
    0,
    FLOOR,
    0.42,
  );
  for (const a of [0.5, 2.6, 4.7]) {
    const [s, c] = [Math.sin(a) * 0.24, Math.cos(a) * 0.24];
    k.detail(
      tube(
        [
          [s * 1.25, 0.02, 0.42 + c * 1.25],
          [s * 1.06, 0.13, 0.42 + c * 1.06],
          [s * 0.98, 0.25, 0.42 + c * 0.98],
        ],
        0.011,
        6,
      ),
      STYLES.iron,
    );
  }
  cauldron(k, 0, 0.17, 0.42, { r: 0.27, style: { ...STYLES.iron, tint: 0x2c2622 } });
  k.detail(rod([0.02, 0.3, 0.36], [0.34, 0.52, 0.6], 0.011, 6), WOODEN);
}

/** A cloth on the floor with bread, dried curd and butter, and bowls for whoever comes in. */
function meal(k) {
  const [x, y, z] = PLACES.cloth;
  rug(k, x, z, 0.95, 0.72, { which: 'stripes', y, turn: 0.06 });
  const m = k.within(x, y + 0.016, z);
  bowl(m, 0.24, 0, -0.14, { r: 0.12, h: 0.06, style: { ...WOODEN, tint: 0xa8683c } });
  for (let i = 0; i < 26; i++) {
    const a = k.rnd.next() * 6.28,
      r = Math.sqrt(k.rnd.next()) * 0.082,
      size = k.rnd.range(0.013, 0.018);
    m.detail(
      ball(size, size * 0.86, 8, 5, { wobble: 0.14, seed: i }),
      { layer: 'clay', tint: 0xf4ead6 },
      0.24 + Math.cos(a) * r,
      0.034 + (0.082 - r) * 0.28,
      -0.14 + Math.sin(a) * r,
    );
  }
  bowl(m, -0.02, 0, 0.17, { r: 0.075, h: 0.048, style: { ...WOODEN, tint: 0xba7a48 } });
  bowl(m, -0.3, 0, 0.1, { r: 0.09, h: 0.055, style: { ...WOODEN, tint: 0x9a5c34 } });
  const butter = ball(0.05, 0.03, 12, 6, { wobble: 0.2, seed: 4 });
  m.detail(butter, { layer: 'clay', tint: 0xf2dc9a, rough: 0.6 }, -0.3, 0.028, 0.1);
}

function kitchen(k) {
  // a low screen of bound reeds hides the food
  const screen = (u, v) => [1.42 + 0.22 * Math.sin(u * 3), v * 0.92, 0.35 + u * 1.25];
  k.cloth(sheet(screen, 14, 2, 1.3, 0.92), { layer: 'mat', tint: 0xf0dcb4 });
  sack(k, 2.1, FLOOR, 0.9, { r: 0.2, h: 0.4, what: 'cumin' });
  sack(k, 2.28, FLOOR, 0.45, { r: 0.18, h: 0.34 });
  jar(k, 1.85, FLOOR, 1.35, { h: 0.42, kind: 1 });
  basket(k, 2.0, FLOOR, 0.05, { r: 0.19, h: 0.17 });
  const tub = lathe(
    [
      [0, 0.01],
      [0.17, 0],
      [0.19, 0.2],
      [0.2, 0.32],
      [0.185, 0.32],
      [0.17, 0.05],
      [0, 0.04],
    ],
    18,
  );
  k.detail(tub, WOODEN, 1.72, FLOOR, 0.72);
  for (const y of [0.07, 0.25])
    k.detail(
      lathe(
        [
          [0.192, 0],
          [0.2, 0.01],
          [0.202, 0.03],
          [0.194, 0.04],
        ],
        18,
      ),
      STYLES.rope,
      1.72,
      FLOOR + y,
      0.72,
    );
  plank(k, 0.62, 0.05, 0.3, 2.05, 0.62, 1.05, { turn: 1.0 });
}

/** Whatever has a loop hangs on the lattice. */
function onTheWalls(k) {
  const hang = (share, y, make, out = -0.09) => {
    const [x, , z] = onWall(share, y, out),
      heading = Math.atan2(-x, -z);
    make(k.within(x, y, z, heading));
  };
  const bag = (which, tint) => (m) => {
    const face = (u, v) => [(u - 0.5) * 0.62, -v * 0.42, 0.05 * Math.sin(u * Math.PI) * (0.4 + v)];
    m.cloth(sheet(face, 8, 6), { layer: which, tint });
    for (let i = 0; i < 12; i++)
      m.detail(rod([(i / 11 - 0.5) * 0.58, -0.42, 0.02], [(i / 11 - 0.5) * 0.6, -0.54, 0.02], 0.007, 4), {
        layer: 'cloth',
        tint: 0x8c2a22,
      });
  };
  hang(0.38, 1.36, bag('carpetA', 0xf0d8c8));
  hang(0.62, 1.38, bag('carpetB', 0xe0b8a0));
  hang(0.71, 1.45, bowAndQuiver);
  hang(0.24, 1.45, (m) => {
    const skin = (u, v) => [(u - 0.5) * (0.42 + 0.16 * Math.sin(v * 9)), -v * 0.85, 0.05 * Math.sin(u * 3.1)];
    m.cloth(sheet(skin, 10, 10, 0.6, 0.9), { layer: 'lumpy', tint: 0xe8dcc4 });
  });
  saddle(k, -2.05, FLOOR + 0.42, -0.85, { turn: 0.9, tint: 0x6a2c18 });
  plank(k, 0.5, 0.4, 0.2, -2.05, FLOOR, -0.85, { turn: 0.9, layer: 'log' });
}

function bowAndQuiver(m) {
  const limb = Array.from({ length: 15 }, (_, i) => {
    const t = i / 7 - 1;
    return [-0.2 + 0.17 * (1 - t * t) - 0.1 * Math.abs(t) ** 6, -0.5 + t * 0.52, 0.03];
  });
  m.detail(
    tube(limb, (t) => 0.014 - 0.007 * Math.abs(t * 2 - 1), 6),
    { layer: 'clay', tint: 0x7a3a1c, rough: 0.5 },
  );
  m.detail(rod(limb[0], limb.at(-1), 0.0018, 3), { layer: 'cloth', tint: 0xe8dcc0 });
  const quiver = lathe(
    [
      [0, 0],
      [0.05, 0.004],
      [0.052, 0.3],
      [0.075, 0.5],
      [0.07, 0.5],
      [0.045, 0.3],
    ],
    12,
  );
  m.detail(quiver, { layer: 'clay', tint: 0x4c2614, rough: 0.7 }, 0.16, -0.72, 0.05, [0, 0, -0.16]);
  for (let i = 0; i < 7; i++) {
    const [x, z] = [0.22 + m.rnd.around(0, 0.03), 0.05 + m.rnd.around(0, 0.03)];
    m.detail(rod([x, -0.36, z], [x + 0.04, -0.13, z], 0.004, 4), WOODEN);
    m.detail(box(0.026, 0.09, 0.003, { bevel: 0 }), { layer: 'cloth', tint: 0xd8cdb8 }, x + 0.035, -0.22, z, m.rnd.next() * 3);
  }
}
