import { rod, sheet, tube } from '../../../../world/bazaar/kit/shapes.js';
import { log, shift } from '../../../../world/bazaar/kit/joinery.js';
import { basket, bread, jar } from '../../../../world/bazaar/goods/pieces.js';
import { coil } from '../making/workshop.js';
import { palisade, matting } from '../making/reed.js';
import { HIDDEN_PATH, HIDE, POOL } from '../paths.js';

const RAG = { layer: 'cloth', tint: 0xb0503c };
/** Toward the pool. */
const HEADING = Math.atan2(POOL.x - HIDE.x, POOL.z - HIDE.z);
/** The hunter's log: its top above the ground, and the way one looks from it. */
export const SEAT = { ...HIDE, heading: HEADING, high: 0.34 };

/** A stick with a rag tied to it, beside the track: the only sign that a path begins behind the reeds. */
export function pathMark(kit) {
  const [[x, z]] = HIDDEN_PATH,
    k = kit(x + 0.35, z + 1.05, -1.2),
    knot = 1.7,
    slant = 0.07;
  const stick = [
    [0, -0.25, 0],
    [slant * 1.1, 1.1, 0],
    [slant * 2, 2, 0.02],
  ];
  k.solid(
    tube(stick, (t) => 0.016 - 0.007 * t, 8),
    { layer: 'log', shift: shift(k) },
  );
  const at = slant * knot;
  k.solid(rod([at - 0.02, knot - 0.02, 0], [at + 0.03, knot + 0.02, 0], 0.021, 8), RAG);
  for (const [long, turn] of [
    [0.36, 0.5],
    [0.26, -0.8],
  ]) {
    const hangs = (u, v) => {
      const across = u - 0.5;
      return [at + 0.02 + v * 0.05 + across * 0.06, knot - v * long, 0.02 * Math.sin(v * 7 + turn * 3) + across * turn * 0.05];
    };
    k.cloth(sheet(hangs, 4, 14, 0.06, long), { ...RAG, sway: (_x, y) => Math.max(0, knot - y) * 0.6 });
  }
}

/** Where somebody waits for ducks: a log behind a low screen of reeds, with what he left there. */
export function hide(kit) {
  const k = kit(HIDE.x, HIDE.z, HEADING);
  log(k, 0, 0.17, 0, { len: 1.35, r: 0.17 });
  k.collideBox(0, 0, 1.3, 0.3);
  for (const [a, b] of [
    [
      [1.5, 0.75],
      [0.55, 1.25],
    ],
    [
      [0.55, 1.25],
      [-0.6, 1.25],
    ],
    [
      [-0.6, 1.25],
      [-1.55, 0.7],
    ],
  ]) {
    matting(k, a, b, 0.92, 0.92, 0xe4d0a2);
    palisade(k, b, a, 1.04, 1.04);
    k.solid(rod([a[0], -0.2, a[1]], [a[0], 1.08, a[1]], 0.026, 8), { layer: 'log', shift: shift(k) });
  }
  k.collideBox(0, 1.25, 1.4, 0.12);
  // snares, a basket for the catch, and breakfast
  coil(k, 0.98, 0.01, 0.42, { r: 0.12, turns: 6, thick: 0.004 });
  basket(k, -0.98, 0, 0.3, { r: 0.2, h: 0.24 });
  jar(k, 0.95, 0, -0.1, { h: 0.26, kind: 1 });
  bread(k, 0.42, 0.335, 0.02, { r: 0.1 });
}
