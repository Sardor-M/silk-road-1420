import { box, mudBox, pole } from '../../../world/bazaar/kit/shapes.js';
import { column, lattice, plank, shift } from '../../../world/bazaar/kit/joinery.js';
import { barWindow, beamEnds, boardDoor } from './parts.js';
import { quilt } from './yardthings.js';
import { backYard, house, recess } from './houseparts.js';

/** An upper room of plastered mud built out over the street on beam ends, with a small open veranda (ayvan) in it. */
export function buildUpperHouse(k, w, o) {
  const r = k.rnd,
    h = 3.4,
    up = 2.3,
    out = 0.75,
    floor = h + 0.14,
    plaster = r.pick([0xffffff, 0xfff2e0, 0xf8ead6]),
    mud = { layer: 'mud', tint: plaster, warp: 0.04 };
  const vw = Math.min(3.3, w * 0.44),
    vx = r.pick([-1, 1]) * (w / 2 - vw / 2 - 0.75),
    deep = 1.45;
  house(k, 0, 0, w, h, 4.8, o, true, true);
  recess(k, r.around(0, w * 0.2), o);
  beamEnds(k, w, h + 0.02, 0, { tint: o.wood, out: out + 0.2, gap: 0.5 });
  plank(k, w, 0.09, out + 0.35, 0, h + 0.07, out / 2 - 0.12, { tint: 0xe0ccb0 });
  // the room behind, and a plastered wall on each side of the veranda
  k.solid(mudBox(w, up, 4.2 - deep, 0.8), { ...mud, shift: shift(k) }, 0, floor, out - deep - (4.2 - deep) / 2);
  for (const [a, b] of [
    [-w / 2, vx - vw / 2],
    [vx + vw / 2, w / 2],
  ]) {
    const m = (a + b) / 2,
      wide = b - a;
    k.solid(mudBox(wide, up, deep + 0.1, 0.6), { ...mud, shift: shift(k) }, m, floor, out - deep / 2 - 0.03);
    for (let i = 0, n = Math.floor(wide / 1.5); i < n; i++)
      lattice(k, 0.62, 0.95, m + ((i + 0.5) / n - 0.5) * wide, floor + 0.8, out + 0.035, {
        tint: o.wood,
        frame: 0.07,
        glow: 0.12,
      });
  }
  k.solid(mudBox(vw + 0.1, 0.34, 0.3, 0.6), { ...mud, shift: shift(k) }, vx, floor + up - 0.34, out - 0.17);
  plank(k, vw + 0.05, 0.06, deep, vx, floor, out - deep / 2, { tint: 0xd8c4a4 });
  plank(k, vw + 0.3, 0.15, 0.18, vx, floor + up - 0.48, out - 0.1, { layer: 'log', tint: o.wood, bevel: 0.03 });
  for (const q of [-0.5, 0, 0.5])
    column(k, vx + q * (vw - 0.2), floor + 0.03, out - 0.1, up - 0.5, { r: 0.062, tint: o.wood, bracket: 0.42 });
  for (const y of [0.16, 0.8]) plank(k, vw - 0.1, 0.06, 0.07, vx, floor + y, out - 0.04, { layer: 'log', tint: o.wood });
  for (let i = 1, n = Math.round(vw / 0.17); i < n; i++)
    k.solid(pole(0.02, 0.018, 0.62, 5), { layer: 'log', tint: o.wood }, vx + (i / n - 0.5) * (vw - 0.1), floor + 0.2, out - 0.04);
  const back = k.within(vx, floor + 0.03, out - deep);
  boardDoor(back, -vw * 0.2, 0, 0.05, { w: 0.86, h: 1.6, tint: o.wood });
  barWindow(back, vw * 0.28, 0.75, 0.03, { w: 0.55, h: 0.7, tint: o.wood });
  beamEnds(k, w, h + up + 0.2, out, { tint: o.wood, out: 0.42 });
  k.solid(box(w + 0.2, 0.07, 5.0, { bevel: 0.01 }), { layer: 'mat', tint: 0xd8c4a0, shift: shift(k) }, 0, h + up + 0.26, out - 2.1);
  k.solid(mudBox(w + 0.12, 0.24, 4.9, 0.8), { layer: 'mud', tint: o.mud, warp: 0.09, shift: shift(k) }, 0, h + up + 0.32, out - 2.12);
  k.site.roofs.push({ f: k.f.sub(0, h + up + 0.55, out - 2.12), w: w - 0.4, d: 4.4 });
  quilt(k, vx + vw * 0.22, floor + 0.86, out + 0.02, { w: 0.85, front: 0.72, d: 0.1 });
  backYard(k, w, o, 4.8, h);
}
