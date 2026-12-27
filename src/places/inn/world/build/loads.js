import { jar } from '../../../../world/bazaar/goods/pieces.js';
import { noise3 } from '../../../../world/bazaar/kit/random.js';
import { trough } from '../../../../world/bazaar/square/carts.js';
import { STYLES } from '../../../../surfaces/styles.js';
import { box, lathe, sheet, tube } from './parts.js';
import { pack } from './pack.js';

const TAU = Math.PI * 2;

/** Unloaded packs in a loose heap, as the drivers dropped them. */
export function packs(k, x, z, turn, n) {
  const m = k.within(x, 0, z, turn);
  const per = Math.ceil(n * 0.31);
  for (let i = 0; i < n; i++) {
    const layer = Math.floor(i / per),
      row = [-0.32, 0.32, 0, 0][layer],
      up = Math.max(0, layer - 1),
      j = i % per;
    const across = (j - per / 2 + 0.5) * 0.92 + (up ? 0.25 : 0) + k.rnd.around(0, 0.06);
    const facing = k.rnd.around(0, 0.1) + (k.rnd.chance(0.5) ? Math.PI : 0);
    pack(m, across, up * 0.4, row + k.rnd.around(0, 0.05), { w: k.rnd.range(0.78, 0.92), turn: facing });
  }
  m.collideBox(0, 0, per * 0.92 + 0.2, 1.3);
}

/** Cut fodder thrown down for the camels: a flat uneven pile with stalks lying all around it. */
export function fodder(k, x, z, r) {
  const seed = k.rnd.next() * 90;
  const lump = (a, q) => 1 + 0.55 * noise3(Math.cos(a) * q * 2.4 + seed, q * 2, Math.sin(a) * q * 2.4);
  const high = (a, q) => Math.max(0, 1 - q ** 1.7) * r * 0.5 * lump(a, q);
  const edge = (a) => 1 + 0.28 * noise3(Math.cos(a) * 1.7 + seed, 3, Math.sin(a) * 1.7);
  const pile = (u, v) => {
    const a = -u * TAU,
      q = 1 - 0.985 * v;
    return [Math.cos(a) * q * r * edge(a), high(a, q) - 0.01, Math.sin(a) * q * r * edge(a)];
  };
  k.solid(sheet(pile, 26, 9, 5 * r, 1.2 * r), { layer: 'mat', tint: 0xf0dca0, shift: [seed, 0] }, x, 0, z);
  for (let i = 0; i < 420; i++) {
    const a = k.rnd.next() * TAU,
      q = Math.sqrt(k.rnd.next()) * 1.45,
      b = k.rnd.next() * TAU,
      l = k.rnd.range(0.08, 0.2);
    const dx = Math.cos(b) * l,
      dz = Math.sin(b) * l;
    const stalk = tube(
      [
        [-dx, 0, -dz],
        [0, 0.015, 0],
        [dx, k.rnd.range(0, 0.05), dz],
      ],
      0.006,
      3,
    );
    const tint = k.rnd.pick([0xffeab0, 0xf0d898, 0xd8cc88]),
      reach = q * r * edge(a);
    k.detail(stalk, { layer: 'cloth', tint }, x + Math.cos(a) * reach, high(a, Math.min(1, q)) + 0.008, z + Math.sin(a) * reach);
  }
  k.collideCircle(x, z, r * 0.7);
}

/** Round well: brick curb, two piers, a wooden roller with its rope and leather bucket, and a trough. */
export function well(k, { x, z, turn = 0.35, trough: side = [3.4, -1.2] }) {
  const m = k.within(x, 0, z, turn),
    wood = { layer: 'log', tint: 0xcdb295 },
    stone = { layer: 'ground', tint: 0xe8dccb };
  const { rope, leather } = STYLES;
  m.tile(
    'brick_plain',
    lathe(
      [
        [1.25, 0],
        [1.25, 0.16],
        [1.0, 0.16],
        [0.98, 0.82],
      ],
      28,
    ),
  );
  m.solid(
    lathe(
      [
        [1.0, 0.8],
        [1.06, 0.84],
        [1.05, 0.94],
        [0.98, 0.98],
        [0.72, 0.98],
        [0.68, 0.94],
        [0.68, 0.3],
      ],
      28,
    ),
    stone,
  );
  m.solid(
    lathe(
      [
        [0.7, 0],
        [0, 0.001],
      ],
      20,
    ),
    { layer: 'clay', tint: 0x0c1416, rough: 0.1 },
    0,
    0.32,
    0,
  );
  for (const s of [-1, 1]) {
    m.tile('brick_plain', box(0.36, 2.0, 0.42, { bevel: 0.02 }), s * 1.18, 0, 0);
    m.solid(box(0.44, 0.1, 0.5, { bevel: 0.02 }), stone, s * 1.18, 2.0, 0);
  }
  m.solid(
    tube(
      [
        [-1.3, 1.72, 0],
        [1.3, 1.72, 0],
      ],
      0.085,
      10,
    ),
    wood,
  );
  for (const a of [0, TAU / 4]) {
    const dy = Math.cos(a) * 0.42,
      dz = Math.sin(a) * 0.42;
    m.solid(
      tube(
        [
          [1.52, 1.72 - dy, -dz],
          [1.52, 1.72 + dy, dz],
        ],
        0.022,
        6,
      ),
      wood,
    );
  }
  m.solid(
    tube(
      [
        [1.3, 1.72, 0],
        [1.56, 1.72, 0],
      ],
      0.04,
      7,
    ),
    wood,
  );
  const coil = Array.from({ length: 71 }, (_, i) => {
    const a = (i / 10) * TAU;
    return [-0.2 + (i / 70) * 0.4, 1.72 + Math.cos(a) * 0.1, Math.sin(a) * 0.1];
  });
  m.detail(tube(coil, 0.014, 4), rope);
  m.detail(
    tube(
      [
        [0.2, 1.72, 0.1],
        [0.2, 1.3, 0.1],
      ],
      0.014,
      4,
    ),
    rope,
  );
  m.detail(
    lathe(
      [
        [0, 0],
        [0.13, 0],
        [0.17, 0.18],
        [0.16, 0.3],
        [0.14, 0.3],
        [0.13, 0.05],
        [0, 0.04],
      ],
      18,
    ),
    leather,
    0.2,
    0.98,
    0.1,
  );
  for (const s of [-1, 1])
    m.detail(
      tube(
        [
          [0.2 + s * 0.155, 1.26, 0.1],
          [0.2, 1.42, 0.1],
        ],
        0.008,
        4,
      ),
      rope,
    );
  m.collideCircle(0, 0, 1.35);
  trough(k, x + side[0], 0, z + side[1], turn + Math.PI / 2, 3.2);
  jar(k, x - 1.5, 0, z + 1.3, { h: 0.55, kind: 0 });
  jar(k, x - 1.95, 0, z + 0.9, { h: 0.42, kind: 1 });
}

/** Goatskin full of water, laid on two sticks so that it stays off the ground. */
export function waterSkin(k, x, z, { turn = 0 } = {}) {
  const m = k.within(x, 0, z, turn),
    wood = { layer: 'log', tint: 0xc8ae8c };
  for (const s of [0.14, 0.42])
    m.detail(
      tube(
        [
          [-0.24, 0.025, s],
          [0.24, 0.03, s + 0.03],
        ],
        0.02,
        7,
      ),
      wood,
    );
  const skin = [
    [0, 0],
    [0.09, 0.02],
    [0.155, 0.13],
    [0.165, 0.28],
    [0.11, 0.44],
    [0.045, 0.52],
    [0.05, 0.58],
    [0.03, 0.6],
    [0, 0.6],
  ];
  const hide = { ...STYLES.leather, tint: 0x9a6a44 };
  m.detail(lathe(skin, 18, { wobble: 0.08, seed: k.rnd.next() * 30 }), hide, 0, 0.19, 0, [Math.PI / 2, 0, 0]);
}
