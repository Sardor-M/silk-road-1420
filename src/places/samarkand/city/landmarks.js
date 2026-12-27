import { COLORS, GLAZE, PAINT } from './mason.js';
import { house } from './house.js';

const CLAY = [1.04, 1, 0.92];

/** Prayer hall under a turquoise dome, with a yard and one minaret. */
export function mosque(b, r, detail, trees) {
  const fine = detail > 1 ? 28 : 16;
  b.seed = r();
  b.paint(COLORS.brick, 1.15).block(-8, -17, 8, -3, -1.4, 8.5, { edge: 1.2 });
  b.paint(COLORS.brick).block(-7, -3, 7, -2, -1.4, 11.5);
  for (const [x0, x1, y0, y1] of [
    [-7, -3.4, 0.3, 11.2],
    [3.4, 7, 0.3, 11.2],
    [-3.4, 3.4, 8.6, 11.2],
  ]) {
    b.paint(COLORS.lapis, 1.6).face(
      [
        [x0, y0, -1.97],
        [x1, y0, -1.97],
        [x1, y1, -1.97],
        [x0, y1, -1.97],
      ],
      [0.8, 0.8, 1, 1],
      [4, 9],
      GLAZE,
    );
  }
  b.paint(COLORS.dark).face(
    [
      [-3.4, 0.3, -1.96],
      [3.4, 0.3, -1.96],
      [3.4, 6.4, -1.96],
      [-3.4, 6.4, -1.96],
    ],
    [1, 1, 1, 1],
    [1, 1],
    PAINT,
  );
  b.face(
    [
      [-3.4, 6.4, -1.96],
      [3.4, 6.4, -1.96],
      [0.2, 8.6, -1.96],
      [-0.2, 8.6, -1.96],
    ],
    [1, 1, 1, 1],
    [1, 1],
    PAINT,
  );
  b.paint(COLORS.brick, 1.1).round(
    0,
    -10,
    [
      [5.4, 8.4],
      [5.4, 9.6],
    ],
    8,
  );
  b.paint(COLORS.white).round(
    0,
    -10,
    [
      [4.6, 9.4],
      [4.6, 10.4],
    ],
    fine,
    PAINT,
  );
  b.paint(COLORS.lapis).round(
    0,
    -10,
    [
      [4.65, 10.4],
      [4.65, 12],
    ],
    fine,
    GLAZE,
  );
  b.paint(COLORS.turquoise);
  b.round(
    0,
    -10,
    [
      [4.6, 12],
      [4.95, 13],
      [4.8, 14.2],
      [4, 15.8],
      [2.6, 17.2],
      [1.1, 18.2],
      [0.04, 18.9],
    ],
    fine,
    GLAZE,
  );
  for (const s of [-1, 1]) {
    b.paint(COLORS.brick, 1.1).block(s * 13 - 5, -16, s * 13 + 5, -4, -1.4, 5, { edge: 1 });
    b.paint(COLORS.brick, 1.2).dome(s * 13, -10, 5, 3.4, fine, { height: 0.8 });
    b.paint(CLAY).block(s * 18 - 0.3, -4, s * 18 + 0.3, 17, -1.4, 3);
    b.block(s * 10.5 - 7.8, 16.4, s * 10.5 + 7.8, 17, -1.4, 3);
    trees.push({ x: s * 9, z: 6, kind: 'elm', height: 9.5 });
  }
  b.paint(CLAY, 0.95).level(-17.7, -4, 17.7, 16.4, 0.18, { edge: 2, shade: 0.55 });
  b.paint(COLORS.brick).block(-3.4, 5, 3.4, 10, 0, 0.45, { kind: PAINT });
  b.paint(COLORS.water).level(-3, 5.4, 3, 9.6, 0.46, { kind: PAINT });
  b.paint(COLORS.brick, 1.2).round(
    16,
    14,
    [
      [1.7, -1],
      [1.6, 3],
      [1.15, 16],
      [1.6, 17],
      [1.6, 17.9],
      [1, 18],
      [0.95, 19.6],
    ],
    fine / 2,
  );
  b.paint(COLORS.turquoise).dome(16, 14, 19.5, 1.05, fine / 2, { height: 1.3, kind: GLAZE });
}

/** A bath house: half sunk in the earth, a cluster of low brick domes with a smoking furnace. */
export function bath(b, r, detail, trees) {
  const fine = detail > 1 ? 20 : 12;
  b.seed = r();
  b.paint(CLAY, 0.95).block(-13, -13, 13, 11, -1.4, 3, { edge: 1.5, shade: 0.7 });
  for (let i = -1; i <= 1; i++) {
    for (let k = -1; k <= 1; k++) {
      const big = !i && !k,
        s = big ? 4.3 : r.range(2.5, 3.2),
        x = i * 8.4,
        z = k * 7.6 - 1;
      b.paint(COLORS.brick, big ? 1.25 : 1.1).round(
        x,
        z,
        [
          [s, 2.9],
          [s, 3.7],
        ],
        fine,
      );
      b.dome(x, z, 3.7, s, fine, { height: 0.82 });
      b.paint(COLORS.dark, 2).round(
        x,
        z,
        [
          [0.4, 3.6 + s * 0.8],
          [0.4, 4 + s * 0.8],
          [0.05, 4.1 + s * 0.8],
        ],
        6,
        PAINT,
      );
    }
  }
  b.paint(COLORS.brush).round(
    9,
    14.5,
    [
      [2.2, 0],
      [1.9, 1],
      [0.8, 2],
      [0.05, 2.3],
    ],
    8,
    PAINT,
  );
  b.paint(CLAY).block(-5, 11, 1, 15, -1.4, 4.2, { edge: 0.8 });
  trees.push({ x: -13, z: 15, kind: 'mulberry', height: 8 });
}

/** What grows in the plots of a garden, dulled by dust and sun. */
const GROWN = [
  [0.084, 0.104, 0.034],
  [0.112, 0.118, 0.042],
  [0.06, 0.082, 0.028],
  [0.15, 0.136, 0.054],
  [0.24, 0.19, 0.08],
  [0.1, 0.094, 0.044],
];
const SOIL = [0.74, 0.68, 0.6];

/** A mud wall from one point to another along x or z. */
const wall = (b, x0, z0, x1, z1, high) => {
  const t = 0.24;
  b.paint(CLAY).block(Math.min(x0, x1) - t, Math.min(z0, z1) - t, Math.max(x0, x1) + t, Math.max(z0, z1) + t, -1.4, high);
};

/** Narrow beds with bare earth between them. No two are quite as long or as green. */
function beds(b, r, { x0, z0, x1, z1 }, detail) {
  const along = r() < 0.5,
    long = along ? x1 - x0 : z1 - z0,
    across = along ? z1 - z0 : x1 - x0;
  const n = Math.max(2, Math.round(across / (detail ? r.range(1.7, 2.8) : 4.5))),
    crop = r.pick(GROWN);
  for (let i = 0; i < n; i++) {
    if (r() < 0.1) continue;
    const from = r.range(0.3, 1.1),
      to = long - (r() < 0.2 ? r.range(2, long * 0.5) : r.range(0.3, 1.1));
    const near = ((i + 0.14) / n) * across,
      far = ((i + 0.84) / n) * across,
      bend = () => r.range(-0.18, 0.18);
    const corners = [
      [from, far + bend()],
      [to, far + bend()],
      [to + bend(), near + bend()],
      [from + bend(), near + bend()],
    ];
    const at = along ? ([u, v]) => [x0 + u, 0.24, z0 + v] : ([u, v]) => [x0 + v, 0.24, z0 + long - u];
    b.paint(r() < 0.22 ? r.pick(GROWN) : crop, r.range(0.78, 1.2));
    b.face(corners.map(at), [1, r.range(0.8, 1), 1, r.range(0.75, 1)], [to - from, far - near], PAINT);
  }
}

/** Grass under fruit trees, trodden and burnt in patches. */
function grove(b, r, { x0, z0, x1, z1 }, trees, kind) {
  b.paint(r.pick(GROWN.slice(0, 4)), r.range(0.8, 1.1));
  b.level(x0 + 0.3, z0 + 0.3, x1 - 0.3, z1 - 0.3, 0.22, { edge: 1.4, shade: 0.7, kind: PAINT });
  for (let i = 0; i < 4; i++) {
    const s = r.range(0.8, 2),
      x = r.range(x0 + 2.4, x1 - 2.4),
      z = r.range(z0 + 2.4, z1 - 2.4);
    b.paint(r.pick(GROWN), r.range(0.85, 1.15)).round(
      x,
      z,
      [
        [s * 1.1, 0.23],
        [0.05, 0.25],
      ],
      7,
      PAINT,
    );
  }
  for (let x = x0 + 2.6; x < x1 - 1.5; x += 4.6) {
    for (let z = z0 + 2.6; z < z1 - 1.5; z += 4.6) {
      if (r() < 0.24) continue;
      trees.push({ x: x + r.range(-0.9, 0.9), z: z + r.range(-0.9, 0.9), kind, height: r.range(3.8, 6.4) });
    }
  }
}

/** Low bushes and vines in loose rows. */
function shrubs(b, r, { x0, z0, x1, z1 }) {
  for (let x = x0 + 1.4; x < x1 - 1; x += 2.6) {
    for (let z = z0 + 1.2; z < z1 - 1; z += 1.9) {
      if (r() < 0.25) continue;
      const s = r.range(0.45, 0.8);
      b.paint(COLORS.leaf, r.range(0.65, 1.15));
      b.round(
        x + r.range(-0.3, 0.3),
        z + r.range(-0.3, 0.3),
        [
          [s * 0.8, 0.15],
          [s, 0.5],
          [0.05, s * 1.5],
        ],
        5,
        PAINT,
      );
    }
  }
}

/** Gardens behind mud walls: a crooked path, and on both sides plots that belong to different people. */
function gardens(b, r, detail, trees, { split, shares, home }) {
  b.seed = r();
  const E = 20;
  for (const line of [
    [-E, -E, E, -E],
    [-E, E, E, E],
    [-E, -E, -E, E],
    [E, -E, E, E],
  ])
    wall(b, ...line, r.range(2.1, 2.8));
  b.paint(SOIL).level(-E, -E, E, E, 0.16, { edge: 1.6, shade: 0.7 });
  b.paint(COLORS.water).level(split + 1.1, -E + 0.4, split + 1.7, E - 0.4, 0.2, { kind: PAINT });
  for (const [side, cuts] of [
    [-1, shares[0]],
    [1, shares[1]],
  ]) {
    const x0 = side < 0 ? -E + 0.4 : split + 1.9,
      x1 = side < 0 ? split - 1.1 : E - 0.4;
    let z0 = -E + 0.4;
    wall(b, side < 0 ? x1 : x0, -E, side < 0 ? x1 : x0, E - 5, 1.3);
    cuts.forEach(([share, what], i) => {
      const z1 = z0 + share * (E * 2 - 0.8),
        plot = { x0: x0 + 0.4, z0, x1: x1 - 0.4, z1: z1 - 0.5 };
      if (i) wall(b, x0, z0 - 0.25, x1, z0 - 0.25, r.range(1, 1.7));
      if (what === 'beds') beds(b, r, plot, detail);
      else if (what === 'vines' && detail) shrubs(b, r, plot);
      else if (what === 'vines') beds(b, r, plot, detail);
      else if (what !== 'bare') grove(b, r, plot, trees, what);
      z0 = z1;
    });
  }
  const from = b.matrix.clone(),
    [x, z, w, d] = home;
  b.matrix.multiply(from.clone().makeTranslation(x, 0, z));
  house(b, { w, d }, r, detail, []);
  b.matrix.copy(from);
}

export const orchard = (b, r, detail, trees) =>
  gardens(b, r, detail, trees, {
    split: 3,
    shares: [
      [
        [0.44, 'apricot'],
        [0.24, 'beds'],
        [0.32, 'apricot'],
      ],
      [
        [0.3, 'beds'],
        [0.4, 'mulberry'],
        [0.3, 'bare'],
      ],
    ],
    home: [13.5, 13.6, 11, 10],
  });

export const kitchenGarden = (b, r, detail, trees) =>
  gardens(b, r, detail, trees, {
    split: -5,
    shares: [
      [
        [0.36, 'vines'],
        [0.34, 'beds'],
        [0.3, 'apricot'],
      ],
      [
        [0.26, 'beds'],
        [0.22, 'vines'],
        [0.25, 'beds'],
        [0.27, 'bare'],
      ],
    ],
    home: [11, 14.2, 13, 9.5],
  });

export const vineyard = (b, r, detail, trees) => {
  gardens(b, r, detail, trees, {
    split: 8,
    shares: [
      [
        [0.3, 'bare'],
        [0.42, 'vines'],
        [0.28, 'beds'],
      ],
      [
        [0.55, 'apricot'],
        [0.45, 'beds'],
      ],
    ],
    home: [-12, -13.6, 13, 11],
  });
  for (let i = 0; i < 5; i++) trees.push({ x: -14 + i * 4.4 + r.range(-0.8, 0.8), z: 21.6, kind: 'poplar', height: r.range(9, 15) });
};

/** Houses at given places in a block. */
function homes(b, r, detail, trees, list) {
  const from = b.matrix.clone();
  for (const [x, z, w, d, turn] of list) {
    const own = [],
      c = Math.round(Math.cos(turn)),
      s = Math.round(Math.sin(turn));
    b.matrix.multiply(from.clone().makeRotationY(turn).setPosition(x, 0, z));
    house(b, { w, d }, r, detail, own);
    b.matrix.copy(from);
    for (const t of own) trees.push({ ...t, x: x + c * t.x + s * t.z, z: z - s * t.x + c * t.z });
  }
}

/** A small square where lanes meet: a pool, an old tree, benches of clay and houses on three sides. */
export function littleSquare(b, r, detail, trees) {
  homes(b, r, detail, trees, [
    [-13.4, -13, 14, 15, 0],
    [1.6, -14.2, 15, 12.6, 0],
    [15, -11, 11, 18, 0],
    [-15, 5.4, 19, 11, Math.PI / 2],
    [15.4, 9.6, 16, 10, -Math.PI / 2],
  ]);
  b.seed = r();
  b.paint(COLORS.brick).round(
    2,
    6.6,
    [
      [4.2, -0.4],
      [4.2, 0.4],
      [3.7, 0.4],
      [3.7, 0.2],
    ],
    8,
  );
  b.paint(COLORS.water).round(
    2,
    6.6,
    [
      [3.75, 0.26],
      [0.05, 0.27],
    ],
    8,
    PAINT,
  );
  b.paint(CLAY).block(-7.6, 13, -3, 14.4, -0.6, 0.5);
  b.block(7.4, -1.4, 9, 3, -0.6, 0.5);
  trees.push({ x: -4, z: 2.4, kind: 'elm', height: r.range(10, 12) }, { x: 6.8, z: 12.6, kind: 'mulberry', height: r.range(6.5, 8) });
}

/** A rich family's house: one great court for guests, one for the family, and a garden with a pool. */
export function manor(b, r, detail, trees) {
  homes(b, r, detail, trees, [
    [-8, -8.8, 25, 23.4, 0],
    [13, -11.4, 15.4, 18.2, 0],
    [-13.6, 12.2, 14, 16, Math.PI],
  ]);
  b.seed = r();
  for (const [x0, z0, x1, z1] of [
    [-6, 20.2, 20.4, 20.2],
    [20.4, -2, 20.4, 20.2],
  ])
    wall(b, x0, z0, x1, z1, 2.7);
  b.paint(SOIL).level(-6, 3, 20.2, 20, 0.18, { edge: 1.3, shade: 0.6 });
  b.paint(COLORS.brick, 1.1).block(3, 7.4, 11, 13.4, 0, 0.42, { kind: PAINT });
  b.paint(COLORS.water).level(3.4, 7.8, 10.6, 13, 0.43, { kind: PAINT });
  for (const plot of [
    { x0: -5.4, z0: 4, x1: 1.6, z1: 19 },
    { x0: 12.4, z0: 4, x1: 19.4, z1: 19 },
  ])
    beds(b, r, plot, detail);
  for (const [x, z] of [
    [-3, 6],
    [-2.4, 15.6],
    [15.4, 6.4],
    [16.6, 16],
  ]) {
    trees.push({ x, z, kind: r.pick(['apricot', 'mulberry']), height: r.range(5, 7.5) });
  }
}
