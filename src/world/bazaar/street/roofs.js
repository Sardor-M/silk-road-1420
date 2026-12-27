import { box, heap, lathe, mudBox, pole, rod, sheet } from '../kit/shapes.js';
import { Kit } from '../kit/site.js';
import { lattice, plank, shift, wall } from '../kit/joinery.js';
import { bale, basket, carpet, jar } from '../goods/pieces.js';
import { BAY } from '../plan.js';

const SILKS = [0xc23b2c, 0xe0a030, 0x2f6f86, 0x7c2548, 0xdccba0, 0x3f7a4c];
const EDGE = 0.32;

/** Low parapets round a flat mud roof `w` by `d`, whose surface lies at y. */
export function parapets(k, w, d, y, tint, high = 0.55) {
  for (const s of [-1, 1]) {
    wall(k, w, high + k.rnd.range(-0.08, 0.12), EDGE, 0, y, (s * (d - EDGE)) / 2, { tint, warp: 0.08, block: false });
    wall(k, EDGE, high + k.rnd.range(-0.08, 0.12), d - EDGE, (s * (w - EDGE)) / 2, y, 0, { tint, warp: 0.08, block: false });
  }
}

/** A brick dome on a low drum with a hole for light, as over the shops of every covered bazaar. */
export function shopDome(k, x, y, z, r) {
  k.solid(
    lathe(
      [
        [r + 0.16, 0],
        [r + 0.14, 0.42],
        [r, 0.5],
        [r * 0.96, r * 0.42 + 0.3],
        [r * 0.7, r * 0.74 + 0.36],
        [r * 0.24, r * 0.93 + 0.4],
      ],
      20,
    ),
    { layer: 'brickmud', tint: 0xf0d8bc, shift: shift(k) },
    x,
    y,
    z,
  );
  k.solid(
    lathe(
      [
        [0.4, 0],
        [0.4, 0.22],
        [0.27, 0.22],
        [0.26, 0.02],
        [0, 0],
      ],
      10,
    ),
    { layer: 'clay', tint: 0x9a7050 },
    x,
    y + r * 0.88 + 0.36,
    z,
  );
}

/** Lengths of dyed silk on a line between two poles. */
export function dryingLine(k, x, y, z, long) {
  const r = k.rnd,
    wood = { layer: 'log' };
  for (const s of [-1, 1]) k.solid(pole(0.045, 0.035, 2.1, 6), wood, x + (s * long) / 2, y, z);
  k.solid(rod([x - long / 2, y + 2, z], [x + long / 2, y + 2, z], 0.02, 4), wood);
  const n = Math.round(long / 0.72),
    tint = r.pick(SILKS);
  for (let i = 0; i < n; i++) {
    if (r.chance(0.15)) continue;
    const drop = r.range(1.1, 1.75),
      at = x + ((i + 0.5) / n - 0.5) * long;
    k.cloth(
      sheet((u, v) => [(u - 0.5) * 0.6, -v * drop, 0.05 * Math.sin(u * 9 + i) * v], 5, 5, 0.6, drop),
      {
        layer: 'cloth',
        tint: r.chance(0.7) ? tint : r.pick(SILKS),
        shift: shift(k),
        sway: (_x, dy) => -dy * 0.4,
      },
      at,
      y + 2.02,
      z,
    );
  }
}

function household(k, w, y, z) {
  const r = k.rnd,
    x = r.around(0, Math.max(0, w / 2 - 2));
  r.pick([
    () => dryingLine(k, 0, y, z, Math.min(w - 1.2, 6)),
    () => {
      k.solid(heap(r.range(0.9, 1.3), r.range(0.9, 1.4), 12, 5, r.int(1, 40)), { layer: 'mat', tint: 0xe8d090 }, x, y - 0.05, z);
      k.solid(heap(0.7, 0.6, 10, 4, r.int(1, 40)), { layer: 'mat', tint: 0xd8c890 }, x + 1.4, y - 0.05, z + 0.3);
    },
    () => {
      // the sleeping platform for hot nights
      k.solid(box(2.1, 0.1, 1.5), { layer: 'planks' }, x, y + 0.42, z);
      for (const a of [-0.95, 0.95]) for (const c of [-0.65, 0.65]) k.solid(pole(0.05, 0.05, 0.45, 6), { layer: 'log' }, x + a, y, z + c);
      carpet(k.within(x, y + 0.53, z, [-Math.PI / 2, 0, Math.PI / 2]), 0, 0.9, 0, { w: 1.3, h: 1.9, sway: 0 });
      jar(k, x + 1.5, y, z, { h: 0.5 });
    },
    () => {
      // apricots halved and laid out in the sun
      for (let i = 0; i < 3; i++) {
        k.solid(box(1.25, 0.03, 1.9, { bevel: 0.01 }), { layer: 'mat', shift: shift(k) }, x + (i - 1) * 1.35, y, z);
        k.solid(
          box(1.05, 0.03, 1.7, { bevel: 0.01 }),
          { layer: 'ground', tint: r.pick([0xf08a28, 0xd8602c, 0x5a2a30]), rough: 0.6 },
          x + (i - 1) * 1.35,
          y + 0.025,
          z,
        );
      }
      basket(k, x + 2, y, z + 0.6, { r: 0.28, h: 0.3 });
    },
    () => {
      for (let i = 0; i < 5; i++) bale(k, x + r.around(0, 1.4), y, z + r.around(0, 0.7), { r: 0.28, h: 0.7 });
    },
  ])();
}

/** The side toward the back lane: piers, beam ends, spouts, small windows, and here and there a door. `top` is the roof. */
function backWall(k, w, bays, top, tint) {
  const r = k.rnd,
    bay = w / bays;
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.5) * bay - w / 2,
      side = r.pick([-1, 1]) * bay * 0.22;
    const pier = mudBox(0.7, top * r.range(0.45, 0.8), 0.55, 0.5);
    k.solid(pier, { layer: 'mud', tint, warp: 0.06, shift: shift(k) }, i * bay - w / 2, -0.1, 0.2);
    for (let beam = x - 1.5; beam < x + 1.6; beam += 0.6) {
      k.solid(rod([beam, top - 0.75, -0.1], [beam, top - 0.77, 0.32], 0.06, 6), { layer: 'log' });
    }
    if (r.chance(0.75)) lattice(k, 0.75, 0.95, x + side, top - r.range(2, 2.4), 0.05, { glow: r.chance(0.5) ? 0.7 : 0 });
    if (r.chance(0.4)) plank(k, 0.16, 0.1, 0.9, x - side, top - 0.2, 0.4);
    if (r.chance(0.35)) {
      plank(k, 1, 1.95, 0.08, x - side, 0, 0.05, { tint: 0xc8a888 });
      plank(k, 1.35, 0.16, 0.2, x - side, 1.95, 0.06);
    }
  }
}

/** The long roof behind the upper floor of a house in the street, `w` wide and `d` deep round the kit's own middle. */
export function streetRoof(k, w, d, y, tint) {
  const own = new Kit(k.site, k.site.chunk(`${k.chunk.name}-roof`), k.f, k.rnd),
    bays = Math.round(w / BAY);
  parapets(own, w, d, y - 0.06, tint);
  for (let i = 0; i < bays; i++) shopDome(own, ((i + 0.5) / bays - 0.5) * w, y - 0.04, d / 2 - 1.75, own.rnd.range(1.2, 1.42));
  household(own, w, y, -d / 2 + 1.7);
  backWall(own.within(0, 0, -d / 2, Math.PI), w, bays, y, tint);
  if (bays > 1) {
    // a hatch with its ladder leaning out
    const x = -w / 2 + 1.1;
    own.solid(mudBox(1.3, 0.8, 1.2, 0.6), { layer: 'mud', tint, warp: 0.05 }, x, y - 0.05, -d / 2 + 1.2);
    for (const s of [0, 0.4]) {
      own.solid(rod([x - 0.2 + s, y, -d / 2 + 2.1], [x - 0.2 + s, y + 1.7, -d / 2 + 1.7], 0.03, 5), { layer: 'log' });
    }
  }
}
