import { EARTH, TIMBER, barWindow, mudBench, mudWall } from './parts.js';
import { ladder, trellis } from './yardthings.js';
import { backYard, dressWall, house, porch, recess, tree } from './houseparts.js';
import { household } from './household.js';
import { buildBakery } from './bakery.js';
import { buildOpenYard } from './openyard.js';
import { buildSilkHouse } from './silkhouse.js';
import { buildUpperHouse } from './upperhouse.js';

/**
 * Street fronts of courtyard houses. Each function builds one plot of width w: x runs along the street,
 * +z is the street, the wall line is z = 0. `o` holds the plot's mud colour, wood colour and height.
 * A plot one can walk into returns true and brings its own collision shapes.
 */
const PLOTS = {
  bakery: buildBakery,
  silk: buildSilkHouse,
  upper: buildUpperHouse,
  yard: buildOpenYard,
  /** Yard wall with a covered gate. */
  gate(k, w, o) {
    const r = k.rnd,
      h = o.h ?? r.range(2.45, 2.85),
      gx = r.around(0, Math.max(0, w / 2 - 2.2)),
      gw = 1.4;
    for (const [a, b] of [
      [-w / 2, gx - gw / 2 - 0.45],
      [gx + gw / 2 + 0.45, w / 2],
    ])
      if (b - a > 0.1) mudWall(k, b - a + 0.05, h, (a + b) / 2, -0.25, { mud: o.mud });
    porch(k, gx, gw, o, h);
    const sunny = [-1, 1].map((s) => (s < 0 ? [-w / 2, gx - 1.4] : [gx + 1.4, w / 2])).filter(([a, b]) => b - a > 1.5);
    for (const [a, b] of sunny) dressWall(k, (a + b) / 2, b - a, h, o);
    if (o.tree !== false)
      tree(k, r.around(0, w * 0.25), -r.range(2.8, 4), r.range(6.5, 9), r.pick(['mulberry', 'mulberry', 'elm', 'apricot']));
    const at = r.around(0, w * 0.1),
      back = -r.range(7, 9),
      wide = w * r.range(0.6, 0.9),
      high = r.range(3.0, 3.9);
    house(k, at, back, wide, high, 4.2, o, false);
    if (r.chance(0.6))
      trellis(k, {
        x0: gx - 2.6,
        x1: gx + 1.1,
        z0: -0.25,
        z1: 0.5,
        y: h + 0.5,
        stems: [[gx + 1.15, 0.24]],
        hang: 0.7,
        grapes: 1.6,
        seed: r.int(1, 99),
      });
    household(k.within(at, 0, 0), { w: wide, high, wood: o.wood, z: back, end: -1.4, x0: -wide / 2, x1: wide / 2 });
  },
  /** A house standing right on the street. */
  house(k, w, o) {
    const r = k.rnd,
      h = o.h ?? r.range(3.1, 3.7),
      doorAt = r.chance(0.7) ? r.around(0, w * 0.25) : null;
    house(k, 0, 0, w, h, 4.6, o, true);
    if (doorAt !== null) {
      recess(k, doorAt, o);
      if (!o.wet && r.chance(0.6)) mudBench(k, doorAt + r.pick([-1, 1]) * 1.75, 0.32, 1.4);
    }
    for (let x = -w / 2 + 1.1; x < w / 2 - 0.6; x += r.range(1.7, 2.4))
      if (doorAt === null || Math.abs(x - doorAt) > 1.15)
        barWindow(k, x, h - r.range(1.15, 1.3), 0.03, { tint: o.wood, shutter: r.chance(0.35), w: r.range(0.42, 0.6) });
    dressWall(k, doorAt === null ? 0 : doorAt > 0 ? -w / 4 : w / 4, w / 2 - 0.6, h, o, true);
    if (!o.wet && r.chance(0.5)) ladder(k, (doorAt ?? 0) > 0 ? -w / 2 + 0.6 : w / 2 - 0.6, 0.12, h + 0.4);
    backYard(k, w, o, 4.6, h);
  },
};

/** Fills the line from a to b with plots that face the right-hand side of someone walking that way. */
export function row(site, chunk, a, b, kinds, seed, { widths = [6.5, 9.5], heights, wet = false } = {}) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    long = Math.hypot(dx, dz),
    heading = Math.atan2(-dz, dx);
  const count = Math.max(1, Math.round(long / ((widths[0] + widths[1]) / 2))),
    weights = kinds.slice(0, count);
  while (weights.length < count) weights.push(kinds[weights.length % kinds.length]);
  const w = long / count;
  weights.forEach((kind, i) => {
    const t = (i + 0.5) / count,
      k = site.kit(chunk, a[0] + dx * t, a[1] + dz * t, heading, `${seed}${i}`),
      o = { mud: k.rnd.pick(EARTH), wood: k.rnd.pick(TIMBER), h: heights?.[i], wet };
    const open = PLOTS[kind](k, w, o);
    if (!open) k.collideBox(0, -1.9, w + 0.3, 3.8);
  });
}
