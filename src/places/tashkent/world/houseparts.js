import { mudBox, rod } from '../../../world/bazaar/kit/shapes.js';
import { plank, shift } from '../../../world/bazaar/kit/joinery.js';
import { bale, basket, jar, lidBasket } from '../../../world/bazaar/goods/pieces.js';
import { beamEnds, boardDoor, mudBench, spout } from './parts.js';
import { dungCakes, firewood, quilt } from './yardthings.js';
import { household } from './household.js';

/** The walled ground behind a house that is `from` deep and `high`, seen from the roofs and from the air. */
export function backYard(k, w, o, from, high) {
  const deep = 12.6 - from;
  for (const s of [-1, 1])
    k.solid(mudBox(0.4, 2.5, deep, 2, false), { layer: 'mud', tint: o.mud, warp: 0.06 }, s * (w / 2 - 0.2), -0.3, -from - deep / 2);
  k.solid(mudBox(w, 2.5, 0.4, 2, false), { layer: 'mud', tint: o.mud, warp: 0.06 }, 0, -0.3, -12.6);
  k.solid(mudBox(w * 0.45, 2.3, 2.6, 2, false), { layer: 'mud', tint: o.mud, warp: 0.06 }, -w * 0.24, -0.1, -11.2);
  household(k.within(0, 0, 0, Math.PI), { w, high, wood: o.wood, z: from, end: 9.7, x0: 0.4 - w / 2, x1: w / 2 - 0.4 });
}

/** Planks over the ditch in front of a door. */
function bridge(k, x, w) {
  const middle = k.f.point(x, 0, 0.72);
  k.site.bridges.push({ x: middle.x, z: middle.z, r: w / 2 });
  for (let i = 0; i < 5; i++) {
    const long = 1.35 + k.rnd.around(0, 0.08),
      turn = k.rnd.around(0, 0.02);
    plank(k, w / 5 - 0.02, 0.07, long, x + ((i - 2) * w) / 5, 0.07, 0.72, { layer: 'log', tint: 0xd0c0a8, turn });
  }
}
/** A tree of the yard, given to site.trees in world metres. */
export function tree(k, x, z, height, kind) {
  const p = k.f.point(x, 0, z);
  k.site.trees.push({ x: p.x, z: p.z, height, kind });
}

/** Two mud piers, a timber head with brushwood on it, and a double door between them. */
export function porch(k, x, w, o, h, open = 0) {
  const H = Math.max(h + 0.25, 2.85);
  for (const s of [-1, 1])
    k.solid(
      mudBox(0.52, H + 0.2, 0.86, 0.5, false),
      { layer: 'mud', tint: o.mud, warp: 0.05, shift: shift(k) },
      x + s * (w / 2 + 0.26),
      -0.2,
      -0.12,
    );
  for (const z of [0.12, -0.18]) plank(k, w + 0.9, 0.16, 0.2, x, 2.24, z, { layer: 'log', tint: o.wood, bevel: 0.03 });
  k.solid(mudBox(w + 0.1, H - 2.38, 0.7, 0.5), { layer: 'brickmud', tint: o.mud, warp: 0.04, shift: shift(k) }, x, 2.38, -0.15);
  k.solid(mudBox(w + 1.3, 0.16, 1.15, 0.5), { layer: 'mud', tint: o.mud, warp: 0.1, shift: shift(k) }, x, H, -0.08);
  beamEnds(k, w + 0.9, H - 0.03, 0.3, { tint: o.wood, out: 0.2, gap: 0.34, x });
  boardDoor(k, x, 0.05, -0.2, { w, h: 2.12, tint: o.wood, open });
  if (o.wet) bridge(k, x, w + 0.2);
  for (const s of [-1, 1]) if (!o.wet && k.rnd.chance(0.7)) mudBench(k, x + s * (w / 2 + 0.72), 0.42, 0.85, { d: 0.5, mat: false });
}
/** Door set into a wall face, with a worn sill. */
export function recess(k, x, o) {
  boardDoor(k, x, 0.06, 0.06, { w: 1.2, h: 1.95, tint: o.wood });
  if (o.wet) bridge(k, x, 1.3);
  else k.solid(mudBox(1.7, 0.16, 0.55, 0.4, false), { layer: 'ground', tint: 0xd8cab4, warp: 0.03, shift: shift(k) }, x, -0.08, 0.3);
}

/** The body of a house with a flat roof behind a low parapet. */
export function house(k, x, z, w, h, d, o, detailed, flat = false) {
  k.solid(
    mudBox(w, h + 0.3, d, detailed ? 0.8 : 2, false),
    { layer: 'mud', tint: o.mud, warp: detailed ? 0.07 : 0.05, shift: shift(k) },
    x,
    -0.3,
    z - d / 2,
  );
  if (detailed)
    k.solid(
      mudBox(w + 0.03, 0.7, d + 0.08, 0.7, false),
      { layer: 'brickmud', tint: 0xdccab0, warp: 0.06, shift: shift(k) },
      x,
      -0.25,
      z - d / 2,
    );
  if (flat) return;
  k.site.roofs.push({ f: k.f.sub(x, h, z - d / 2), w: w - 0.7, d: d - 0.7 });
  for (const [pw, pd, px, pz] of [
    [w + 0.1, 0.36, 0, -0.14],
    [w + 0.1, 0.36, 0, -d + 0.14],
    [0.36, d - 0.3, -w / 2 + 0.14, -d / 2],
    [0.36, d - 0.3, w / 2 - 0.14, -d / 2],
  ])
    k.solid(
      mudBox(pw, 0.36, pd, detailed ? 0.7 : 1.6),
      { layer: 'mud', tint: o.mud, warp: 0.1, shift: shift(k) },
      x + px,
      h - 0.06,
      z + pz,
    );
  beamEnds(k.within(x, 0, z), w - 0.5, h - 0.24, 0, { tint: o.wood });
  if (detailed) {
    spout(k, x + k.rnd.around(0, w * 0.35), h + 0.06, z);
  }
}
/** Something at the foot of a wall or on it, so that no stretch is bare. */
export function dressWall(k, x, w, h, o, small = false) {
  const r = k.rnd,
    things = [
      () => dungCakes(k, x, 1.02, 0.03, Math.min(w - 0.4, 2.4), Math.min(1.2, h - (small ? 2.45 : 1.6)), o.mud),
      () => {
        for (let i = 0; i < 3; i++)
          jar(k, x + (i - 1) * 0.5 + r.around(0, 0.08), 0, 0.38 + r.around(0, 0.08), {
            h: r.range(0.4, 0.75),
            kind: r.int(0, 1),
          });
        k.collideBox(x, 0.4, 1.5, 0.5);
      },
      () => {
        mudBench(k, x, 0.32, Math.min(w, 1.9));
        k.collideBox(x, 0.3, 1.9, 0.55);
        if (r.chance(0.6)) basket(k, x + 0.5, 0.43, 0.3, { r: 0.18, h: 0.18, what: r.pick(['apricot', 'walnut', 'raisin']) });
      },
      () => firewood(k, x, 0.36, Math.min(w, 1.7), r.range(0.6, 1.0)),
      () => {
        for (let i = 0; i < 26; i++) {
          const q = x + (i - 13) * 0.045 + r.around(0, 0.02);
          k.solid(rod([q, 0, 0.55 + r.around(0, 0.08)], [q + r.around(0, 0.2), r.range(2.0, 2.6), 0.1], 0.011, 4), {
            layer: 'mat',
            tint: 0xe8d8a8,
          });
        }
      },
      () => {
        bale(k, x - 0.3, 0, 0.36, { r: 0.24, h: 0.65 });
        lidBasket(k, x + 0.35, 0, 0.36, { r: 0.22, h: 0.45 });
        k.collideBox(x, 0.36, 1.2, 0.5);
      },
    ];
  if (!o.wet) r.pick(things)();
  else if (r.chance(0.5)) things[0]();
  if (!small && r.chance(0.45)) quilt(k, x + r.around(0, w * 0.25), h, 0, { front: r.range(0.8, 1.15) });
}
