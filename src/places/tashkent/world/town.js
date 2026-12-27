import { box, mudBox } from '../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../world/bazaar/kit/joinery.js';
import { house } from './houseparts.js';
import { EARTH } from './parts.js';
import { household, smokeHole } from './household.js';
import { buildFarWall } from './citywall.js';
import { buildFarms } from './farms.js';
import { buildLandmarks } from './landmarks.js';

/** The town behind the street fronts, never seen close, and the farms outside. Returns its trees. */
export function buildTown(site, plan) {
  const trees = [];
  buildFarWall(site);
  buildLandmarks(site, trees);
  buildFarms(site, trees);
  plan.plots.forEach((plot, i) => {
    const chunk = `filler-${plot.x < 140 ? 'a' : 'b'}${plot.z < 12 ? 'w' : 'e'}${Math.abs(plot.z - 12) > 78 ? 'o' : ''}`;
    const k = site.kit(chunk, plot.x, plot.z, plot.heading, `plot${i}`);
    if (Math.min(plot.w, plot.d) < 4.8) corner(k, plot, trees);
    else courtyardHouse(k, plot, trees);
  });
  return trees;
}

/** Notes a tree for site.trees, given in the kit's own axes. */
export function plant(k, trees, x, z, kinds = ['mulberry', 'elm', 'apricot'], [low, high] = [6, 9.5]) {
  const p = k.f.point(x, 0, z);
  trees.push({ x: p.x, z: p.z, height: k.rnd.range(low, high), kind: k.rnd.pick(kinds), far: true });
}

/** A leftover corner between houses: a shed, or a tree behind a wall. */
function corner(k, { w, d }, trees) {
  const o = { mud: k.rnd.pick(EARTH), wood: 0xe0d0b8 };
  if (k.rnd.chance(0.55)) {
    house(k, 0, d / 2, w, k.rnd.range(2.2, 3), d, o, false);
    streetDoor(k, w * 0.4, d / 2, o, 0);
    return;
  }
  for (const s of [-1, 1]) fence(k, s * (w / 2 - 0.15), 0, 0.3, d, o);
  for (const s of [-1, 1]) fence(k, 0, s * (d / 2 - 0.15), w, 0.3, o);
  plant(k, trees, 0, 0, ['mulberry', 'elm', 'poplar', 'apricot'], [6, 11]);
}

/** A house at the back of its plot, often with wings, and a wall round the yard. +z runs from the house into the yard. */
export function courtyardHouse(k, { w: wide, d: long, onStreet = false }, trees) {
  const r = k.rnd,
    w = wide - 0.2,
    d = long - 0.2,
    o = { mud: r.pick(EARTH), wood: 0xe0d0b8 },
    small = d < 8.4 || w < 6.8,
    deep = small ? Math.min(d, r.range(4.4, 6)) : r.range(4, Math.min(5.8, d * 0.5)),
    high = r.chance(0.18) ? r.range(4.9, 5.9) : r.range(2.8, 3.8),
    front = -d / 2 + deep;
  house(k, 0, front, w, high, deep, o, false);
  if (onStreet) streetDoor(k, w, -d / 2, o, Math.PI);
  if (r.chance(0.55)) smokeHole(k, r.around(0, w / 2 - 1), high - 0.02, -d / 2 + r.range(0.9, 1.6));
  if (d - deep < 1.6) return;

  const free = [-w / 2 + 0.5, w / 2 - 0.5],
    wings = small ? 0 : r.pick([0, 1, 1, w > 11 ? 2 : 1]),
    first = r.pick([-1, 1]);
  for (const [i, side] of [first, -first].entries()) {
    if (i >= wings) {
      fence(k, side * (w / 2 - 0.2), front + (d - deep) / 2, 0.4, d - deep, o);
      continue;
    }
    const across = r.range(2.8, Math.min(4.2, w * 0.33)),
      along = (d - deep) * r.pick([1, 1, 0.6]);
    free[side < 0 ? 0 : 1] = side * (w / 2 - across - 0.1);
    house(k.within(side * (w / 2 - across / 2), 0, 0), 0, front + along, across, r.range(2.5, 3.3), along, o, false);
    if (along < d - deep) fence(k, side * (w / 2 - 0.2), front + (along + d - deep) / 2, 0.4, d - deep - along, o);
  }
  fence(k, 0, d / 2 - 0.2, w, 0.4, o);
  if (!onStreet) streetDoor(k, w * 0.6, d / 2, o, 0);
  if (free[1] - free[0] < 3 || d - deep < 4) return;
  if (r.chance(0.5)) plant(k, trees, r.around((free[0] + free[1]) / 2, 1), front + (d - deep) * r.range(0.4, 0.7));
  household(k, { w: Math.min(w, free[1] - free[0]), high, wood: o.wood, z: front, end: d / 2 - 0.4, x0: free[0], x1: free[1] });
}

export const fence = (k, x, z, w, d, o) =>
  k.solid(mudBox(w, k.rnd.range(2.4, 2.8), d, 3, false), { layer: 'mud', tint: o.mud, warp: 0.05, shift: shift(k) }, x, -0.4, z);

/** The door to the street in a wall at `z`, under a small mud head. */
function streetDoor(k, w, z, o, turn) {
  const m = k.within(k.rnd.around(0, w * 0.3), 0, z, turn);
  m.solid(box(1.3, 1.95, 0.08, { bevel: 0 }), {
    layer: 'log',
    tint: k.rnd.pick([0xa89478, 0x8a765e, 0xb8a084]),
    shift: shift(k),
  });
  m.solid(mudBox(1.9, 0.3, 0.5, 2, false), { layer: 'mud', tint: o.mud, warp: 0.04 }, 0, 1.98, 0);
}
