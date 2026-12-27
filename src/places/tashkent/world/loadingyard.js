import { box, heap, mudBox, pole, rod, sheet, tube } from '../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../world/bazaar/kit/joinery.js';
import * as P from '../../../world/bazaar/goods/pieces.js';
import { tetherRing } from '../../../surfaces/fittings.js';
import { STYLES } from '../../../surfaces/styles.js';
import { EARTH, barWindow, beamEnds, boardDoor, mudWall } from './parts.js';
import { GRAIN } from './yardthings.js';
import { load } from './load.js';
import { MARKET } from '../layout.js';

const { wall: WALL, roof: ROOF, yard: YARD } = MARKET;

/** The recess where the caravan is loaded: bales in stacks, saddles on a rail, chests, ropes and fodder. */
export function buildLoadingYard(site) {
  const w = YARD.x1 - YARD.x0,
    cx = (YARD.x0 + YARD.x1) / 2,
    deep = YARD.z,
    k = site.kit('yard', cx, deep, 0, 'yard'),
    r = k.rnd,
    H = ROOF + 0.35;
  mudWall(k, w + 1, H, 0, -0.3, { mud: EARTH[2], d: 0.6 });
  k.collideBox(0, -0.3, w + 1, 0.7);
  for (const s of [-1, 1]) {
    const side = k.within((s * w) / 2, 0, (-WALL - deep) / 2 - 0.4, (-s * Math.PI) / 2),
      long = -WALL - deep + 0.8;
    mudWall(side, long, H, 0, -0.25, { mud: EARTH[1] });
    side.collideBox(0, -0.2, long, 0.6);
    beamEnds(side, long, 3.1, 0, { out: 0.3 });
    corner(k, (s * w) / 2, s, H);
    walls(side, long);
  }
  boardDoor(k, 0.4, 0.05, 0.08, { w: 2.0, h: 2.4 });
  for (const x of [-5.4, 5.2]) barWindow(k, x, 2.5, 0.05, { w: 0.7, h: 0.7 });
  sums(k);
  const stack = (x, z, n, high) => {
    for (let j = 0; j < high; j++)
      for (let i = 0; i < n - (j > 1 ? 1 : 0); i++)
        load(k, x + (i - (n - 1) / 2) * 0.98 + (j % 2) * 0.12, j * 0.52, z + r.around(0, 0.05), r.around(0, 0.05));
    k.collideBox(x, z, n * 0.98 + 0.1, 0.8);
  };
  stack(-6.3, 0.75, 4, 3);
  stack(-3.0, 0.7, 2, 2);
  stack(4.3, 0.75, 3, 3);
  stack(7.2, 0.8, 2, 2);
  const rail = k.within(w / 2 - 0.95, 0, 3.6, Math.PI / 2);
  rail.solid(rod([-1.8, 0.95, 0], [1.8, 0.95, 0], 0.06, 7), { layer: 'log' });
  for (const x of [-1.6, 0, 1.6]) rail.solid(pole(0.07, 0.06, 1.0, 7), { layer: 'log' }, x, 0, 0);
  for (const x of [-1.15, -0.1, 0.95]) P.saddle(rail, x, 0.8, 0, { turn: Math.PI / 2 });
  rail.collideBox(0, 0, 3.7, 0.5);
  for (let i = 0; i < 5; i++) P.straps(k, -w / 2 + 0.12, 2.3, 2.2 + i * 0.35, { h: 1.0 });
  // open goods still being packed: silk on a cloth, copper, melons in a net of straw, sacks of grain
  const mat = k.within(-1.6, 0.0, 2.6, 0.08);
  mat.solid(box(2.6, 0.014, 1.7, { bevel: 0.003 }), { layer: 'carpetA' }, 0, 0.005, 0);
  for (let i = 0; i < 4; i++) P.pileOfCloth(mat, -0.85 + i * 0.52, 0.02, -0.4, r.int(4, 8));
  for (let i = 0; i < 5; i++) P.bolt(mat, -0.7 + (i % 3) * 0.7, 0.02 + (i > 2 ? 0.12 : 0), 0.35, { len: 0.62, turn: r.around(0, 0.1) });
  k.collideBox(-1.6, 2.6, 2.5, 1.5);
  for (const [x, z] of [
    [-w / 2 + 1.0, 5.2],
    [-w / 2 + 1.1, 6.0],
    [w / 2 - 0.9, 6.4],
    [2.4, 0.6],
  ]) {
    P.sack(k, x, 0, z, { r: 0.3, h: 0.55, what: r.pick(GRAIN) });
    k.collideCircle(x, z, 0.3);
  }
  for (const [x, z] of [
    [1.4, 1.15],
    [1.75, 0.95],
  ])
    P.ewer(k, x, 0, z, { h: 0.45 });
  P.cauldron(k, 1.0, 0, 0.9, { r: 0.28 });
}

/** Mud smeared round the inside of a corner. Without it the sun leaks through the crack between the two walls. */
function corner(k, x, side, high) {
  const at = (u, v) => {
    const t = side > 0 ? u : 1 - u,
      hollow = 0.07 * Math.sin(t * Math.PI);
    return [x + side * (0.6 * t - 0.5 + hollow), -0.2 + v * (high + 0.2), 0.6 * t - 0.1 - hollow];
  };
  k.solid(sheet(at, 6, 8, 0.8, high), { layer: 'mud', tint: EARTH[1], warp: 0.03, shift: shift(k) });
}

/** A side wall of the yard: rings for the camels, a manger, and what hangs on pegs. */
function walls(k, long) {
  const r = k.rnd,
    peg = (x, y) => k.solid(rod([x, y, -0.05], [x, y + 0.03, 0.17], 0.018, 6), { layer: 'log', tint: 0xb89a78 });
  for (const x of [-long / 2 + 1.6, -0.4, long / 2 - 2.2]) {
    tetherRing(k, x, 1.05, 0.06);
    k.mark('scrape', x + r.around(0, 0.2), 0.95, 0.04, { warp: 0.075, size: r.range(0.5, 0.8) });
    k.mark('stain', x, 0.4, 0.05, { warp: 0.075, size: 0.8, strength: 0.6 });
  }
  const mx = long / 2 - 3.3;
  k.solid(mudBox(1.7, 0.5, 0.12, 0.35, false), { layer: 'mud', tint: EARTH[3], warp: 0.04 }, mx, -0.05, 0.56);
  for (const s of [-1, 1])
    k.solid(mudBox(0.12, 0.5, 0.55, 0.35, false), { layer: 'mud', tint: EARTH[3], warp: 0.04 }, mx + s * 0.8, -0.05, 0.3);
  k.solid(heap(0.7, 0.16, 5), { layer: 'mat', tint: 0xb8b070, warp: 0.05 }, mx, 0.3, 0.3, 0, [1, 1, 0.34]);
  k.collideBox(mx, 0.3, 1.75, 0.65);
  for (const [x, y] of [
    [0.5, 1.75],
    [0.95, 1.8],
    [1.6, 1.72],
  ]) {
    peg(x, y);
    const turns = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 6;
      turns.push([x + Math.sin(a) * (0.13 + 0.01 * Math.sin(i)), y - 0.2 + Math.cos(a) * 0.21, 0.1 + 0.025 * Math.sin(a * 0.34)]);
    }
    k.detail(tube(turns, 0.011, 5), STYLES.rope);
  }
  peg(-1.4, 1.9);
  P.drape(k, -1.4, 1.92, 0.2, { w: 0.75, h: 0.95, folds: 2, style: { layer: 'stripes', shift: shift(k) } });
}

/** The count of the loads, kept in charcoal beside the door by people who do not trust each other. */
function sums(k) {
  for (let i = 0; i < 5; i++) k.mark('tally', 1.95 + (i % 3) * 0.36, 1.7 - Math.floor(i / 3) * 0.3, 0.04, { warp: 0.075 });
  for (let i = 0; i < 4; i++) k.mark('tally', -1.35 - (i % 2) * 0.36, 1.75 - Math.floor(i / 2) * 0.3, 0.04, { warp: 0.075 });
  k.mark('hand', -0.85, 1.35, 0.04, { warp: 0.075, tint: 0x4a3224, strength: 0.6 });
  k.mark('hand', 1.6, 1.25, 0.04, { warp: 0.075, tint: 0x4a3224, strength: 0.6 });
  k.mark('crack', 3.1, 2.9, 0.04, { warp: 0.075, size: 1.6 });
  k.mark('crack', -5.0, 3.4, 0.04, { warp: 0.075, size: 1.9, turn: 1 });
}
