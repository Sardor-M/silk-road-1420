import { archWall, box, rod, sheet, tube } from '../kit/shapes.js';
import { shift } from '../kit/joinery.js';
import { drape, herbs, lantern } from '../goods/pieces.js';
import { AWNINGS } from './houses.js';
import { BAY, STREET } from '../plan.js';

const REACH = 3.0; // awnings hang between the balconies
const CLEAR = 4.35; // nothing hangs lower than this over the lane

/** Fresh from the dyers: madder, indigo, weld and cotton that has not been dyed yet. */
const DYED = [0x9c4a3c, 0x3f5a80, 0xc9a45c, 0xdccdaa].map((tint) => ({ layer: 'cloth', tint, rough: 0.8 }));

/** Line sagging between the two sides at height y0 (south) and y1 (north). */
const line = (y0, y1, z, sag, n = 10) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return [(t - 0.5) * 8, y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * sag, z];
  });

/** Everything over the lane. The kit's frame is the street: x across, z along, y = 0 the ground. */
export function overhead(kitAt) {
  let z = STREET.startZ - 3,
    last = -1;
  while (z > STREET.endZ + 9) {
    const k = kitAt(z),
      r = k.rnd,
      late = z < STREET.endZ + 26,
      w = r.range(1.7, 3.1);
    let pick;
    do pick = r.int(0, AWNINGS.length - 1);
    while (pick === last);
    last = pick;
    const style = { ...AWNINGS[pick], shift: shift(k) },
      stiff = style.layer === 'mat';
    const y0 = r.range(5.55, 6.15),
      y1 = r.range(5.55, 6.15),
      sag = stiff ? 0.12 : r.range(0.3, Math.min(0.75, Math.min(y0, y1) - CLEAR - 0.35)),
      skew = r.around(0, 0.5),
      a = r.next() * 6;
    const rope = { layer: 'sack', tint: 0xb89a70 };
    if (!(late && r.chance(0.45))) {
      const fn = (u, v) => {
        const t = (u - 0.5) * 2,
          edge = Math.sin(v * Math.PI);
        return [
          t * REACH,
          y0 +
            (y1 - y0) * u -
            Math.cos((t * Math.PI) / 2) * sag * (0.82 + 0.18 * edge) -
            (stiff ? 0 : Math.sin(u * 9 + a) * 0.035 + edge * 0.1),
          (v - 0.5) * w * (1 - 0.1 * Math.sin(u * Math.PI)) + skew * t,
        ];
      };
      k.cloth(
        sheet(fn, 16, 7, REACH * 2, w),
        { ...style, sway: (x) => (stiff ? 0.06 : 0.75) * Math.cos(((x / REACH) * Math.PI) / 2) },
        0,
        0,
        z,
      );
      if (!stiff && r.chance(0.5)) {
        // a patch sewn on
        const pu = r.range(0.3, 0.6),
          pv = r.range(0.2, 0.5);
        k.cloth(
          sheet(
            (u, v) => {
              const p = fn(pu + u * 0.13, pv + v * 0.28);
              return [p[0], p[1] - 0.012, p[2]];
            },
            4,
            3,
            0.8,
            0.7,
          ),
          { layer: 'sack', tint: 0xc9b48c, sway: (x) => 0.75 * Math.cos(((x / REACH) * Math.PI) / 2) },
          0,
          0,
          z,
        );
      }
      for (const v of [0, 1]) {
        for (const s of [0, 1]) {
          const p = fn(s, v),
            y = p[1];
          k.solid(rod([p[0], y, p[2] + z], [(s ? 1 : -1) * 4.05, y + 0.25, p[2] + z + (v - 0.5) * 0.4], 0.011, 4), rope);
        }
      }
      if (stiff) {
        for (const v of [0.08, 0.5, 0.92]) {
          k.solid(
            tube(
              [0, 0.5, 1].map((u) => {
                const p = fn(u, v);
                return [p[0] * 1.32, p[1] - 0.035, p[2] + z];
              }),
              0.035,
              6,
            ),
            { layer: 'log' },
          );
        }
      }
      k.block(0, Math.min(y0, y1) - sag * 0.6, z, REACH * 2, 0.35, w, stiff ? 0.12 : 0.35);
    }
    z -= w + (late ? r.range(2.4, 4.5) : r.range(1.1, 3.4));
  }

  // a lantern over every third bay, to one side and the other in turn
  for (let i = 1; i < STREET.bays - 1; i += 3) {
    const at = STREET.startZ - (i + 0.5) * BAY + (i % 2 ? 0.5 : -0.5),
      k = kitAt(at),
      x = (i % 2 ? 1 : -1) * k.rnd.range(0.5, 1.5),
      y = k.rnd.range(5.2, 5.6),
      sag = 0.3,
      size = 1.35;
    const hang = y - Math.sin((x / 8 + 0.5) * Math.PI) * sag;
    k.solid(tube(line(y, y, at, sag), 0.012, 4), { layer: 'sack', tint: 0xa88a62 });
    const foot = Math.max(CLEAR - 0.05, hang - 1.0);
    lantern(k, x, foot, at, { size, rope: hang - foot - 0.34 * size, kind: i % 2 });
    k.lamp(x, foot - 0.15, at, { intensity: k.rnd.range(12, 18), range: 7.5, color: 0xffbe88 });
  }

  // drying cloth on poles
  for (const at of [209.5, 171.5, 137]) {
    const k = kitAt(at),
      y = 6.0;
    k.solid(rod([-4.1, y, at], [4.1, y + 0.1, at], 0.04, 6), { layer: 'log' });
    for (let x = -2.3; x < 2.4; x += k.rnd.range(0.75, 1.1)) {
      if (k.rnd.chance(0.8))
        drape(k, x, y + 0.03, at + 0.05, { w: 0.7, h: k.rnd.range(0.9, y - CLEAR - 0.1), folds: 2, style: k.rnd.pick(DYED) });
    }
  }
}

/** Brick arches that brace the houses against each other; they frame the view down the street. */
export function braces(kitAt) {
  for (const i of [9, 20]) {
    const z = STREET.startZ - i * BAY,
      k = kitAt(z);
    k.tile('brick_plain', archWall({ w: 8.3, h: 6.9, aw: 5.7, spring: 2.7, rise: 3.1, depth: 0.95, n: 24 }), 0, 0, z + 0.475);
    k.block(-3.45, 0, z, 1.2, 6.9, 0.95);
    k.block(3.45, 0, z, 1.2, 6.9, 0.95);
    k.block(0, 5.9, z, 6, 1, 0.95);
    for (const s of [-1, 1]) {
      k.collideBox(s * 3.45, z, 1.25, 0.95);
      k.solid(box(1.35, 0.5, 1.1, { bevel: 0.04 }), { layer: 'ground' }, s * 3.5, 0, z);
    }
    herbs(k, 2.2, 5.0, z + 0.5);
  }
}
