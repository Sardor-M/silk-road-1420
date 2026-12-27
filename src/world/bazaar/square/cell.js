import { ball, box, lathe, mudBox, pole, rod, sheet } from '../kit/shapes.js';
import { Frame, Kit } from '../kit/site.js';
import { rng } from '../kit/random.js';
import { plank, shift } from '../kit/joinery.js';
import { book, bowl, bread, candlestick, carpet, drape, ewer, folded, jar, oilLamp, papers, pileOfCloth } from '../goods/pieces.js';
import { CELL, COURT, FLOOR } from '../../madrasa/plan.js';

const FRONT = COURT.halfX + CELL.porch + CELL.wall,
  { half, deep } = CELL;

/** The space inside the open cell, for the light. */
export const CELL_ROOM = {
  min: [FRONT - 0.1, FLOOR - 0.2, CELL.z - half - 0.2],
  max: [FRONT + deep + 0.3, FLOOR + 3.8, CELL.z + half + 0.2],
};

function shelf(k, side, z, y) {
  const r = k.rnd,
    x = side * (half - 0.15);
  plank(k, 0.28, 0.035, 1.15, x, y, z);
  for (const s of [-1, 1]) plank(k, 0.2, 0.14, 0.03, x, y - 0.14, z + s * 0.42);
  // books lie flat in a madrasa, titles inked on the lower edge
  for (let i = 0, at = z - 0.38; i < 3; i++, at += 0.37) {
    let top = y + 0.035;
    for (let n = r.int(2, 5); n--;) {
      const h = r.range(0.03, 0.06);
      book(k, x - side * 0.01, top, at, { w: r.range(0.17, 0.22), d: r.range(0.24, 0.31), h, turn: r.around(0, 0.12) });
      top += h + 0.007;
    }
  }
}

/** A drawing of the sky: circles within circles, in red and black ink. */
export function skyDrawing(k, x, y, z, turn) {
  const m = k.within(x, y, z, turn),
    ink = (tint) => ({ layer: 'clay', tint, rough: 1.2 });
  m.solid(box(0.46, 0.002, 0.34, { bevel: 0 }), ink(0xf0e4c6));
  for (const [r, cx, tint] of [
    [0.14, 0, 0x2a2018],
    [0.105, 0.012, 0x8c2a18],
    [0.07, -0.008, 0x2a2018],
    [0.022, 0.03, 0x8c2a18],
  ]) {
    m.solid(
      sheet((u, v) => [cx + Math.cos(u * 6.2832) * (r + v * 0.0024), 0.0028, Math.sin(u * 6.2832) * (r + v * 0.0024)], 40, 1, 1, 0.01),
      ink(tint),
    );
  }
}

/** Everything a student owns. In the kit, +z looks at the door and x runs across the room. */
export function furnishCell(site) {
  const chunk = site.chunk('student-cell');
  chunk.whole = true;
  const k = new Kit(site, chunk, Frame.at(FRONT + deep / 2, FLOOR, CELL.z, -Math.PI / 2), rng('student')),
    r = k.rnd;
  k.solid(box(half * 2 - 0.1, 0.012, deep - 0.3, { bevel: 0.004 }), { layer: 'mat', shift: shift(k) }, 0, 0, 0);
  carpet(k.within(0.05, 0.045, -0.55, [-Math.PI / 2, 0, 0]), 0, 0.95, 0, { w: 1.5, h: 2.1, sway: 0 });

  // the low desk, a book open on its stand, ink, pens and tonight's problem
  const desk = k.within(-0.12, 0, -0.12);
  plank(desk, 1.05, 0.035, 0.48, 0, 0.27, 0);
  for (const s of [-1, 1]) plank(desk, 0.04, 0.27, 0.42, s * 0.46, 0, 0, { layer: 'carved' });
  skyDrawing(desk, 0.2, 0.306, 0.02, 0.12);
  for (const s of [-1, 1]) {
    desk.solid(box(0.17, 0.02, 0.25, { bevel: 0.008 }), { layer: 'clay', tint: 0xf0e4c6 }, -0.24 + s * 0.085, 0.325, 0, [0, 0, s * 0.16]);
    desk.solid(box(0.18, 0.006, 0.265, { bevel: 0.002 }), { layer: 'brocade', tint: 0x6e2418 }, -0.24 + s * 0.09, 0.312, 0, [
      0,
      0,
      s * 0.16,
    ]);
  }
  jar(desk, 0.45, 0.305, -0.12, { h: 0.06, kind: 1 });
  for (let i = 0; i < 3; i++) {
    desk.solid(rod([0.47, 0.35, -0.12], [0.45 + i * 0.03, 0.47, -0.18 + i * 0.02], 0.003, 5), { layer: 'mat', tint: 0xa88850 });
  }
  candlestick(desk, -0.44, 0.305, -0.13, { h: 0.24, lit: true });
  k.lamp(-0.5, 0.86, -0.2, { intensity: 5.5, range: 5, color: 0xffb06a });
  k.collideBox(-0.12, -0.12, 1.05, 0.5);

  for (const y of [1.05, 1.6]) shelf(k, -1, -0.9, y);
  shelf(k, 1, 0.35, 1.35);
  for (const [x, y] of [
    [-half + 0.12, 1.3],
    [half - 0.12, 1.15],
  ]) {
    k.solid(mudBox(0.2, 0.05, 0.22, 0.3), { layer: 'mud' }, x, y - 0.05, 0.95);
    oilLamp(k, x, y, 0.95);
  }

  // the bed is rolled up by day; the chest holds the rest
  k.solid(box(0.85, 0.36, 0.5, { bevel: 0.015 }), { layer: 'carved', tint: 0xd2b494 }, 1.0, 0.01, -1.45);
  pileOfCloth(k, 1.0, 0.37, -1.45, 5, { w: 0.74, d: 0.42 });
  k.solid(box(0.62, 0.17, 0.4, { bevel: 0.08 }), { layer: 'stripes', shift: shift(k) }, 1.0, 0.66, -1.45, 0.1);
  drape(k, -1.0, 2.15, -deep / 2 + 0.16, { w: 0.62, h: 1.35, folds: 5 });
  k.solid(rod([-1.35, 2.17, -deep / 2 + 0.16], [-0.65, 2.17, -deep / 2 + 0.16], 0.012, 6), { layer: 'log' });
  k.collideBox(1.0, -1.45, 0.9, 0.6);

  ewer(k, 1.32, 0.012, -0.55, { h: 0.34 });
  bowl(k, 1.12, 0.012, -0.72, { r: 0.12 });
  bread(k, 0.72, 0.03, -0.62, { r: 0.13 });
  folded(k, 0.72, 0.016, -0.62, { w: 0.4, d: 0.36, h: 0.012 });
  for (const [x, z, n] of [
    [-1.05, 0.55, 5],
    [0.62, -1.4, 7],
  ]) {
    for (let i = 0; i < n; i++) book(k, x + r.around(0, 0.02), 0.014 + i * 0.054, z, { h: 0.046, turn: r.around(0, 0.3) });
  }
  papers(k, -0.95, 0.014, 0.05, { h: 0.05, turn: 0.3 });
  // a wooden globe that waits for its stars
  k.solid(pole(0.1, 0.05, 0.16, 12), { layer: 'planks' }, 0.98, 0.012, 0.42);
  k.solid(ball(0.13, 0.13, 24, 16), { layer: 'clay', tint: 0xe8d8b4 }, 0.98, 0.29, 0.42, [0.3, 0.2, 0.35]);
  k.solid(
    lathe(
      [
        [0.137, -0.006],
        [0.142, 0],
        [0.137, 0.006],
      ],
      32,
    ),
    { layer: 'hammered', tint: 0xf0cc80, metal: 1 },
    0.98,
    0.29,
    0.42,
    [0.3, 0.2, 0.35],
  );
}
