import { box, mudBox, rod } from '../../../world/bazaar/kit/shapes.js';
import { column, plank, shift } from '../../../world/bazaar/kit/joinery.js';
import * as P from '../../../world/bazaar/goods/pieces.js';
import { barWindow, beamEnds, mudWall } from './parts.js';
import { porch } from './houseparts.js';
import { DYES, buildDyeing, skein } from './dyeing.js';
import { buildLoom } from './loom.js';
import { BASIN, buildReeling } from './reeling.js';
import { HALL } from './silkhall.js';

const GATE = { x: 0.9, w: 1.9 };

/** A workshop on the square: cocoons are boiled and reeled, the thread is dyed in the yard and woven at the back. */
export function buildSilkHouse(k, w, o) {
  const half = w / 2;
  for (const [a, b] of [
    [-half, GATE.x - GATE.w / 2 - 0.5],
    [GATE.x + GATE.w / 2 + 0.5, half],
  ]) {
    mudWall(k, b - a + 0.1, 2.2, (a + b) / 2, -0.25, { mud: o.mud });
    k.collideBox((a + b) / 2, -0.25, b - a + 0.1, 0.62);
  }
  porch(k, GATE.x, GATE.w, o, 2.2, 1.8);
  for (const s of [-1, 1]) {
    k.collideBox(GATE.x + s * (GATE.w / 2 + 0.26), -0.2, 0.52, 0.9);
    mudWall(k.within(s * (half - 0.1), 0, HALL.z0 / 2, (-s * Math.PI) / 2), -HALL.z0, 3.0, 0, 0, { mud: o.mud });
    k.collideBox(s * (half - 0.1), HALL.z0 / 2, 0.6, -HALL.z0);
  }
  hall(k, w, o);
  buildDyeing(k, half);
  buildReeling(k);
  buildLoom(k.within(-2.25, HALL.floor, -8.0));
  stores(k, half);
  sign(k, half);
  return true;
}

function hall(k, w, o) {
  const { z0, z1, floor, high } = HALL,
    deep = z1 - z0,
    mid = (z0 + z1) / 2,
    inner = w - 0.7;
  k.solid(mudBox(w - 0.2, floor + 0.2, deep, 0.6, false), { layer: 'ground', tint: 0xecdcc4, warp: 0.015, shift: shift(k) }, 0, -0.2, mid);
  k.solid(
    mudBox(w, high + 0.6, 0.4, 0.8, false),
    { layer: 'mud', tint: 0xfff2e2, warp: 0.05, care: 0.8, shift: shift(k) },
    0,
    -0.2,
    z0 - 0.1,
  );
  k.collideBox(0, z0 - 0.1, w, 0.45);
  for (const x of [-1.28, 1.28, -3.6, 3.6]) {
    column(k, x, floor, z1 - 0.25, high - floor - 0.3, { r: 0.085, tint: 0xd8bc98, bracket: 0.55 });
    k.collideCircle(x, z1 - 0.25, 0.14);
  }
  plank(k, w - 0.3, 0.18, 0.2, 0, high - 0.26, z1 - 0.25, { layer: 'log', tint: o.wood, bevel: 0.03 });
  for (let i = 0; i < 13; i++)
    k.solid(rod([(i / 12 - 0.5) * inner, high - 0.02, z0], [(i / 12 - 0.5) * inner, high - 0.02, z1 + 0.4], 0.055, 7), {
      layer: 'log',
      tint: o.wood,
    });
  k.solid(box(w - 0.1, 0.06, deep + 0.5, { bevel: 0.01 }), { layer: 'mat', tint: 0xd8c4a0, shift: shift(k) }, 0, high + 0.04, mid + 0.2);
  k.solid(mudBox(w, 0.28, deep + 0.4, 0.7), { layer: 'mud', tint: o.mud, warp: 0.08, shift: shift(k) }, 0, high + 0.1, mid + 0.18);
  k.site.roofs.push({ f: k.f.sub(0, high + 0.38, mid + 0.2), w: w - 0.6, d: deep - 0.3 });
  beamEnds(k, w - 0.6, high - 0.02, z1 + 0.35, { tint: o.wood, out: 0.16, gap: 0.7 });
  const back = k.within(0, floor, z0 + 0.1);
  barWindow(back, 2.6, 1.5, 0.03, { w: 0.6, h: 0.7, tint: o.wood });
  back.mark('hand', 1.1, 1.3, 0.02, { warp: 0.05, tint: 0x2c4a7c });
  back.mark('tally', 1.65, 1.5, 0.02, { warp: 0.05, tint: 0x3a2a20 });
  back.mark('tally', 1.95, 1.46, 0.02, { warp: 0.05, tint: 0x3a2a20 });
  back.mark('soot', 0.3, 1.9, 0.02, { warp: 0.05, size: 1.5, strength: 0.5 });
}

/** What stands along the walls of the hall. */
function stores(k, half) {
  const { z0, floor } = HALL,
    r = k.rnd,
    shelf = k.within(0.15, floor, z0 + 0.1);
  for (const y of [0.75, 1.2]) {
    plank(shelf, 2.2, 0.04, 0.34, 0, y, 0.2, { tint: 0xc8a888 });
    for (let i = 0; i < 5; i++) {
      if (y < 1) P.pileOfCloth(shelf, (i - 2) * 0.43, y + 0.04, 0.2, r.int(2, 5), { w: 0.36, d: 0.28 });
      else P.bolt(shelf, (i - 2) * 0.42, y + 0.1, 0.2, { len: 0.34, r: 0.055, turn: Math.PI / 2 });
    }
  }
  for (const s of [-1, 0, 1]) plank(shelf, 0.05, 1.26, 0.32, s * 1.08, 0, 0.2, { tint: 0xb89878 });
  shelf.collideBox(0, 0.2, 2.3, 0.45);
  const rail = k.within(half - 0.55, floor, -7.4);
  rail.solid(rod([0, 1.95, -1.5], [0, 1.95, 1.4], 0.02, 6), { layer: 'log' });
  for (let i = 0; i < 9; i++) skein(rail.within(0, 0, -1.3 + i * 0.3, Math.PI / 2), 0, 1.95, 0, r.pick([DYES[5], DYES[5], 0xe8d8b0]), 0.7);
  P.lidBasket(rail, 0.0, 0, -1.1, { r: 0.24, h: 0.52 });
  P.lidBasket(rail, 0.05, 0, -0.5, { r: 0.21, h: 0.42 });
  P.jar(rail, 0.0, 0, 0.6, { h: 0.55, kind: 1 });
  rail.collideBox(0.05, -0.5, 0.5, 2.6);
  k.solid(box(1.5, 0.014, 1.0, { bevel: 0.004 }), { layer: 'mat', shift: shift(k) }, BASIN.x - 0.1, floor + 0.006, BASIN.z - 0.95);
  k.solid(box(0.62, 0.07, 0.56, { bevel: 0.025 }), { layer: 'stripes', shift: shift(k) }, BASIN.x, floor + 0.02, BASIN.z - 0.9);
}

/** Hanks of dyed silk over the street wall tell the square what is made here. */
function sign(k, half) {
  k.solid(rod([-half + 0.5, 1.95, 0.32], [GATE.x - GATE.w / 2 - 0.55, 1.97, 0.32], 0.022, 7), { layer: 'log', tint: 0xcdbca4 });
  for (const x of [-half + 0.7, GATE.x - GATE.w / 2 - 0.7])
    k.solid(rod([x, 1.95, 0.34], [x, 1.98, -0.1], 0.018, 6), { layer: 'log', tint: 0xcdbca4 });
  const n = 13;
  for (let i = 0; i < n; i++) skein(k, -half + 0.85 + i * 0.165, 1.96, 0.32, DYES[[0, 0, 4, 1, 1, 2, 5, 0, 3, 4, 1, 2, 0][i]], 0.72);
}
