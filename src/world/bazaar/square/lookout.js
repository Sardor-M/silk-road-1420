import { box, rod, sheet, tube } from '../kit/shapes.js';
import { Frame, Kit } from '../kit/site.js';
import { rng } from '../kit/random.js';
import { plank, shift } from '../kit/joinery.js';
import { book, bread, candlestick, carpet, ewer, folded, jar, papers } from '../goods/pieces.js';
import { LOOKOUT } from '../../madrasa/plan.js';
import { skyDrawing } from './cell.js';

const LYING = [-Math.PI / 2, 0, 0];

/** A brass quarter circle on a wooden stand, with a sighting bar: the height of a star is read off its rim. */
function quadrant(k, x, z, turn) {
  const m = k.within(x, 0, z, turn),
    R = 1.25,
    foot = 0.35,
    wood = { layer: 'log', tint: 0xd2b494, shift: shift(k) };
  const brass = { layer: 'engraved', tint: 0xe8c078, metal: 1 };
  const at = (a, r, off) => [r * Math.cos(a) - 0.5, foot + r * Math.sin(a), off];
  for (const off of [-0.012, 0.012]) {
    const rim = (u, v) => at((off > 0 ? u : 1 - u) * (Math.PI / 2), R - 0.16 + v * 0.16, off);
    m.solid(sheet(rim, 28, 1, R * 1.57, 0.16), brass);
  }
  for (let i = 0; i <= 18; i++) {
    const a = (i / 18) * (Math.PI / 2),
      long = i % 3 ? 0.05 : 0.1;
    m.solid(rod(at(a, R, 0.016), at(a, R - long, 0.016), 0.0035, 4), { layer: 'clay', tint: 0x2a2018 });
  }
  for (const a of [0, Math.PI / 4, Math.PI / 2]) m.solid(rod(at(a, 0, 0), at(a, R - 0.02, 0), 0.022, 6), wood);
  m.solid(tube([at(0.92, -0.18, 0.05), at(0.92, R + 0.1, 0.05)], 0.014, 7), { layer: 'hammered', tint: 0xf0cc80, metal: 1 });
  for (const s of [-1, 1]) m.solid(rod([-0.5, foot, 0], [-0.62, 0, s * 0.45], 0.035, 7), wood);
  m.solid(rod([R - 0.6, foot, 0], [R - 0.5, 0, 0], 0.035, 7), wood);
}

/** Where the nights are spent on the roof of the portal: a carpet, a chart, something to eat and the instrument. */
export function furnishLookout(site) {
  const chunk = site.chunk('lookout');
  chunk.whole = true;
  const { x, y, z } = LOOKOUT,
    k = new Kit(site, chunk, Frame.at(x, y, z, 0), rng('lookout')),
    r = k.rnd;
  k.solid(box(3.9, 0.014, 2.6, { bevel: 0.005 }), { layer: 'mat', shift: shift(k) }, 0, 0, 0);
  carpet(k.within(0, 0.05, -1.05, LYING), 0, 1.05, 0, { w: 3.1, h: 2.1, sway: 0 });
  for (const [cx, layer] of [
    [-1.05, 'stripes'],
    [-0.35, 'ikat'],
  ]) {
    k.solid(box(0.6, 0.15, 0.36, { bevel: 0.07 }), { layer, shift: shift(k) }, cx, 0.05, -0.75, r.around(0, 0.1));
  }
  plank(k, 0.95, 0.035, 0.5, 0.75, 0.24, 0.1);
  for (const s of [-1, 1]) plank(k, 0.04, 0.24, 0.42, 0.75 + s * 0.42, 0, 0.1, { layer: 'carved' });
  skyDrawing(k, 0.7, 0.276, 0.1, 0.1);
  candlestick(k, 1.12, 0.275, 0.02, { h: 0.22, lit: true });
  k.lamp(1.1, 0.95, 0.3, { intensity: 5, range: 6, color: 0xffbe88 });
  for (let i = 0; i < 4; i++) book(k, 1.45, 0.05 + i * 0.05, -0.6, { h: 0.043, turn: r.around(0, 0.3) });
  papers(k, 0.05, 0.05, 0.35, { h: 0.03, turn: 0.4 });
  folded(k, -0.95, 0.05, 0.35, { w: 0.42, d: 0.36, h: 0.012 });
  bread(k, -0.95, 0.064, 0.35, { r: 0.13 });
  ewer(k, -1.4, 0.05, 0.25, { h: 0.3 });
  jar(k, -2.25, 0, -0.5, { h: 0.62 });
  quadrant(k, 3.0, 0.2, 0.35);
}
