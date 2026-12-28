import { archCurve, archFill, archWall, box, lathe, mudBox, panel, pole, rod, sheet, tube } from './shapes.js';

/** Building parts used all over the bazaar. Every function takes a kit first; y is the foot of the part. */
export const MUD = [0xffffff, 0xf4e6d4, 0xeadcc4, 0xfff2e2, 0xe6d2ba];
export const WOOD = [0xf4dcc0, 0xd2b494, 0xb8946f, 0xe8ccaa];
const shift = (k) => [k.rnd.next(), k.rnd.next()];

/** Wall of mud brick. x and z are its middle. */
export function wall(k, w, h, d, x, y, z, { tint = 0xffffff, layer = 'mud', warp = 0.05, block = true } = {}) {
  k.solid(mudBox(w, h, d, 1, y > 0), { layer, tint, warp, shift: shift(k) }, x, y, z);
  if (block) k.block(x, y, z, w, h, d);
}
/** Boards in the picture of `planks`, and its size in metres. */
const BOARDS = 8,
  BOARD = 0.3;
/** Middle of one of the eight sawn trunks in the picture of `endgrain`, chosen by a number from 0 to 1. */
const heartOf = (chance) => {
  const n = Math.floor(chance * 8);
  return [((n % 4) + 0.5) / 4, 0.5 + (Math.floor(n / 4) + 0.5) / 4];
};

/** Plank, post or beam: sawn wood is cut out of one painted board, with its rings on the ends. */
export function plank(k, w, h, d, x, y, z, { tint = 0xffffff, layer = 'planks', turn = 0, bevel = 0.012 } = {}) {
  const [a, b] = shift(k);
  if (layer !== 'planks' && layer !== 'log') {
    k.solid(box(w, h, d, { bevel }), { layer, tint, shift: [a, b] }, x, y, z, turn);
    return;
  }
  const wide = Math.max(1, Math.round([w, h, d].sort((p, q) => p - q)[1] / BOARD)),
    row = Math.floor(b * BOARDS);
  const middle = (row + (wide % 2 ? 0.5 : 0)) / BOARDS;
  k.solid(box(w, h, d, { grain: 'u', bevel, part: 'sides' }), { layer: 'planks', tint, shift: [a, middle] }, x, y, z, turn);
  k.solid(box(w, h, d, { bevel, part: 'ends' }), { layer: 'endgrain', tint, shift: heartOf(a) }, x, y, z, turn);
}
/** The cut end of a round pole, facing +z. */
function sawnEnd(r, n = 10) {
  const g = { p: [0, 0, 0], n: [0, 0, 1], uv: [0, 0], i: [] };
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2,
      x = Math.cos(a) * r,
      y = Math.sin(a) * r;
    g.p.push(x, y, 0);
    g.n.push(0, 0, 1);
    g.uv.push(x, y);
    if (i < n) g.i.push(0, i + 1, i + 2);
  }
  return g;
}
/** A log lying along x, with both cut ends showing. */
export function log(k, x, y, z, { len, r }) {
  const half = len / 2;
  k.detail(
    tube(
      [
        [-half, 0, 0],
        [half, 0, 0],
      ],
      r,
      14,
    ),
    { layer: 'log' },
    x,
    y,
    z,
  );
  for (const side of [-1, 1]) {
    k.detail(
      sawnEnd(r, 14),
      { layer: 'endgrain', shift: heartOf(side < 0 ? 0.2 : 0.7) },
      x + side * (half + 0.002),
      y,
      z,
      (side * Math.PI) / 2,
    );
  }
}

/** Round roof beams whose ends stick out over the street. */
export function joists(k, w, y, z0, z1, { gap = 0.55, r = 0.065, tint = 0xffffff } = {}) {
  const n = Math.round(w / gap);
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n) * w - w / 2 + k.rnd.around(0, 0.03),
      q = r * k.rnd.range(0.85, 1.15);
    const drop = k.rnd.around(0, 0.015),
      end = z1 + k.rnd.around(0, 0.07),
      at = shift(k);
    k.solid(
      tube(
        [
          [x, y + drop, z0],
          [x, y, end],
        ],
        q,
        10,
      ),
      { layer: 'log', tint, shift: at },
    );
    k.solid(sawnEnd(q), { layer: 'endgrain', tint, shift: heartOf(at[0]) }, x, y, end + 0.002);
  }
}

/** Carved wooden column in the Khorezm manner: slim foot, swelling bulb, long taper, bracket on top. */
export function column(k, x, y, z, h, { r = 0.1, tint = 0xffffff, bracket = 0.5 } = {}) {
  k.solid(
    lathe(
      [
        [r * 1.5, 0],
        [r * 1.5, 0.08],
        [r * 1.2, 0.13],
        [r * 0.55, 0.17],
      ],
      12,
    ),
    { layer: 'ground', tint: 0xd8d0c0 },
    x,
    y,
    z,
  );
  const s = h - 0.17;
  k.solid(
    lathe(
      [
        [r * 0.55, 0],
        [r * 0.62, 0.03],
        [r * 1.12, 0.12],
        [r * 1.3, 0.22],
        [r * 1.16, 0.34],
        [r * 0.74, 0.42],
      ],
      14,
    ),
    { layer: 'carved', tint, shift: shift(k) },
    x,
    y + 0.17,
    z,
  );
  k.solid(
    lathe(
      [
        [r * 0.74, 0.42],
        [r * 0.86, 0.45],
        [r * 0.82, 0.48],
        [r * 0.98, 0.52],
        [r * 0.92, s * 0.5],
        [r * 0.72, s * 0.86],
        [r * 0.95, s * 0.88],
        [r * 0.95, s * 0.9],
        [r * 0.8, s * 0.93],
        [r * 1.35, s],
      ],
      12,
    ),
    { layer: 'log', tint, shift: shift(k) },
    x,
    y + 0.17,
    z,
  );
  if (bracket) {
    const b = box(bracket, 0.12, r * 2, { bevel: 0.03 });
    k.solid(b, { layer: 'carved', tint }, x, y + h - 0.02, z);
  }
}

/** Window or railing panel of wooden lattice. glow: warm room behind it. */
export function lattice(k, w, h, x, y, z, { glow = 0, frame = 0.06, tint = 0xffffff, turn = 0 } = {}) {
  const m = k.within(x, y, z, turn);
  m.solid(panel(w, h), { layer: 'lattice', tint, glow, shift: shift(k) }, 0, 0, 0);
  if (!frame) return;
  for (const s of [-1, 1]) m.solid(box(frame, h, 0.07), { layer: 'planks', tint }, (s * w) / 2, 0, 0.01);
  for (const q of [0, h]) m.solid(box(w + frame * 1.6, frame, 0.085), { layer: 'planks', tint }, 0, q - frame / 2, 0.012);
}
/** Upright boards in a frame, closing the gap above a lintel. */
export function boards(k, w, h, x, y, z, { tint = 0xffffff } = {}) {
  const n = Math.max(3, Math.round(w / 0.3));
  for (let i = 0; i < n; i++) {
    plank(k, w / n - 0.012, h, 0.035, x + ((i + 0.5) / n - 0.5) * w, y, z + (i % 2) * 0.01, { layer: 'log', tint });
  }
}

/** Low railing of turned balusters under a flat handrail. */
export function balustrade(k, w, h, x, y, z, { tint = 0xffffff } = {}) {
  const n = Math.max(3, Math.round(w / 0.17));
  const post = [
    [0.02, 0],
    [0.02, h * 0.12],
    [0.032, h * 0.3],
    [0.016, h * 0.52],
    [0.026, h * 0.72],
    [0.018, h * 0.9],
    [0.018, h],
  ];
  for (let i = 0; i < n; i++) k.detail(lathe(post, 7), { layer: 'log', tint }, x + ((i + 0.5) / n - 0.5) * w, y, z);
  plank(k, w, 0.06, 0.09, x, y - 0.03, z, { tint });
}

/** Window closed by two plain wooden shutters, one of them sometimes ajar. */
export function shutters(k, w, h, x, y, z, { tint = 0xffffff } = {}) {
  plank(k, w, h, 0.03, x, y, z - 0.015, { layer: 'log', tint: 0x4a3a2c });
  const ajar = k.rnd.chance(0.35) ? k.rnd.pick([-1, 1]) : 0;
  for (const s of [-1, 1]) {
    const open = s === ajar;
    plank(k, open ? w * 0.2 : w / 2 - 0.02, h - 0.06, 0.03, x + (open ? s * w * 0.42 : (s * w) / 4), y + 0.03, z + (open ? 0.09 : 0.02), {
      tint,
      turn: open ? s * 1.15 : 0,
    });
  }
  for (const s of [-1, 1]) plank(k, 0.07, h + 0.1, 0.08, x + (s * w) / 2, y - 0.05, z + 0.02, { tint });
  for (const q of [-0.07, h]) plank(k, w + 0.2, 0.08, 0.1, x, y + q, z + 0.03, { tint });
}

/** Arched window in a wall face at z, with a mud surround. */
export function archWindow(k, w, h, x, y, z, { glow = 0.6, tint = 0xffffff, mud = 0xffffff } = {}) {
  const spring = h * 0.62,
    rise = h * 0.38;
  k.solid(archFill({ aw: w, spring, rise, n: 10 }), { layer: 'lattice', tint, glow, shift: shift(k) }, x, y, z + 0.03);
  const edge = [
    [-w / 2, 0],
    [-w / 2, spring],
  ];
  for (let i = 1; i < 10; i++) {
    const t = Math.sin((i / 10 - 0.5) * Math.PI);
    edge.push([(t * w) / 2, spring + rise * archCurve(t)]);
  }
  edge.push([w / 2, spring], [w / 2, 0]);
  k.solid(
    tube(
      edge.map(([a, b]) => [a, b, 0]),
      0.05,
      6,
    ),
    { layer: 'mud', tint: mud, warp: 0.02 },
    x,
    y,
    z + 0.03,
  );
  k.solid(box(w + 0.24, 0.07, 0.2, { bevel: 0.02 }), { layer: 'planks', tint }, x, y - 0.07, z + 0.06);
}

/** Double door with carved leaves in a pointed arch. */
export function door(k, x, y, z, { w = 1.5, h = 2.5, tint = 0xffffff, ring = true } = {}) {
  const spring = h * 0.66,
    rise = h * 0.34;
  k.solid(archFill({ aw: w, spring, rise }), { layer: 'carved', tint, shift: [0.5 + w * 0.625, 0] }, x, y, z);
  k.solid(box(0.07, h - 0.1, 0.06), { layer: 'planks', tint }, x, y, z + 0.01);
  for (const q of [0.35, 1.0, 1.6]) {
    for (const s of [-1, 1]) {
      k.detail(
        box(w * 0.42, 0.04, 0.016, { bevel: 0.004 }),
        { layer: 'hammered', tint: 0x50483e, metal: 1, rough: 1.7 },
        x + s * w * 0.25,
        y + q,
        z + 0.012,
      );
    }
  }
  if (ring) {
    for (const s of [-1, 1]) {
      const c = [];
      for (let i = 0; i <= 12; i++) c.push([Math.cos((i / 6) * Math.PI) * 0.06, Math.sin((i / 6) * Math.PI) * 0.06 - 0.06, 0.03]);
      k.detail(tube(c, 0.009, 5), { layer: 'hammered', tint: 0xc09050, metal: 1 }, x + s * 0.13, y + 1.25, z + 0.01);
    }
  }
}

/** Cloth or mat roof sloping from a wall to poles or ropes. */
export function awning(k, { w, y0, y1, z0, z1, x = 0, sag = 0.12, style, poles = true, ground = 0, valance = true }) {
  const n = Math.max(2, Math.round(w / 1.3)),
    stiff = style.layer === 'mat';
  const fn = (u, v) => [
    x + (u - 0.5) * w,
    y0 + (y1 - y0) * v - Math.sin(v * Math.PI) * sag - (stiff ? 0 : Math.abs(Math.sin(u * n * Math.PI)) * 0.07 * v),
    z0 + (z1 - z0) * v,
  ];
  k.cloth(sheet(fn, stiff ? 6 : n * 6, 7, w, Math.hypot(z1 - z0, y1 - y0)), {
    ...style,
    sway: (px, py, pz) => (stiff ? 0.08 : 0.55) * Math.sin(Math.min(1, Math.max(0, (pz - z0) / (z1 - z0))) * 2.4),
  });
  if (valance && !stiff) {
    k.cloth(
      sheet(
        (u, v) => {
          const p = fn(u, 1);
          return [p[0], p[1] - v * (0.16 + 0.05 * Math.sin(u * n * 8 * Math.PI)), p[2] + 0.01];
        },
        n * 16,
        1,
        w,
        0.2,
      ),
      { ...style, shift: [0.3, 0.6], sway: 0.6 },
    );
  }
  const bar = { layer: 'log', shift: shift(k) };
  k.solid(rod([x - w / 2 - 0.12, y1 + 0.01, z1], [x + w / 2 + 0.12, y1 + 0.02, z1], 0.028, 6), bar);
  for (const s of [-1, 1]) {
    const px = x + s * (w / 2 - 0.04);
    if (poles) k.solid(pole(0.04, 0.032, y1 + 0.12 - ground, 7), bar, px, ground, z1);
    else k.solid(rod([px, y1, z1], [px, y0 + 0.75, z0 + 0.05], 0.009, 4), { layer: 'sack' });
  }
  k.block(x, (y0 + y1) / 2, (z0 + z1) / 2, w, 0.12, z1 - z0, stiff ? 0.25 : 0.45);
}
export { archWall, shift };
