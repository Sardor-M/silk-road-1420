import { box, lathe, mudBox, pole, rod } from '../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../world/bazaar/kit/joinery.js';
import { rng } from '../../../world/bazaar/kit/random.js';
import { MARKET } from '../layout.js';
import { LOW } from './shops.js';

/** What people keep and do on their flat roofs. Every maker takes a kit whose y = 0 is the roof. */

const WOOD = { layer: 'log', tint: 0xcfc4b4 },
  DARK = { layer: 'clay', tint: 0x17120e, rough: 1.6 };
const BEDDING = [
  { layer: 'stripes' },
  { layer: 'ikat' },
  { layer: 'cloth', tint: 0xa8382e },
  { layer: 'cloth', tint: 0x4a6272 },
  { layer: 'cloth', tint: 0xc89034 },
  { layer: 'cloth', tint: 0xd8ccb4 },
];
const FRUIT = [
  ['lumpy', 0xe08a2c],
  ['lumpy', 0x6a3a2c],
  ['lumpy', 0xc8b060],
  ['lumpy', 0x9a4a2c],
  ['powder', 0xe0cc94],
];

/** A heap of fodder or brushwood with loose stalks. */
export function roofStore(k, x, y, z) {
  const r = k.rnd,
    s = r.range(0.7, 1.3),
    outline = [
      [s, 0],
      [s * 1.02, 0.3],
      [s * 0.72, 0.75],
      [s * 0.3, 1.0],
      [0, 1.06],
    ];
  k.solid(
    lathe(outline, 14, { wobble: 0.12, seed: r.range(0, 50) }),
    { layer: 'mat', tint: r.pick([0xe8d49c, 0xb8a878, 0xa8b070]), shift: shift(k) },
    x,
    y,
    z,
  );
  for (let i = 0; i < 18; i++) {
    const a = r.next() * 6.3,
      q = s * r.range(0.5, 1);
    k.solid(
      rod(
        [x + Math.cos(a) * q * 0.6, y + 0.65 * (1.4 - q / s), z + Math.sin(a) * q * 0.6],
        [x + Math.cos(a) * q * 1.25, y + 0.3 + r.around(0, 0.25), z + Math.sin(a) * q * 1.25],
        0.014,
        3,
      ),
      { layer: 'mat', tint: 0xf0dca0 },
    );
  }
}

/** Bundles of tamarisk and mulberry twigs for the oven, laid crosswise. */
function brushwood(k) {
  const r = k.rnd;
  for (let level = 0; level < 3; level++)
    for (let i = 0; i < 6 - level; i++) {
      const at = (i - (5 - level) / 2) * 0.26,
        y = 0.1 + level * 0.17,
        long = r.range(0.7, 1.0),
        skew = r.around(0, 0.18),
        put = (a, b, thick, tint) =>
          k.solid(
            rod(
              ...(level % 2
                ? [
                    [a, y, -long],
                    [b, y, long],
                  ]
                : [
                    [-long, y, a],
                    [long, y, b],
                  ]),
              thick,
              8,
            ),
            {
              layer: 'mat',
              tint,
              shift: shift(k),
            },
          );
      put(at, at + skew, r.range(0.07, 0.115), r.pick([0x9c8262, 0xb09674, 0x867054]));
      put(at + r.around(0, 0.2), at + skew + r.around(0, 0.3), 0.022, 0x8a7256);
    }
}

function dryingFruit(k) {
  const r = k.rnd;
  for (const x of [-0.75, 0.75]) {
    const [layer, tint] = r.pick(FRUIT),
      turn = r.around(0, 0.12);
    k.solid(box(1.35, 0.03, 1.7, { bevel: 0 }), { layer: 'mat', tint: 0xf0dcae, shift: shift(k) }, x, 0, 0, turn);
    k.solid(box(1.15, 0.03, 1.5, { bevel: 0 }), { layer, tint, shift: shift(k) }, x, 0.03, 0, turn);
  }
}

/** Mud bricks set out in the sun, and a few already stacked. */
function bricks(k) {
  const r = k.rnd,
    mud = { layer: 'mud', tint: 0xd8c0a0 },
    brick = box(0.32, 0.12, 0.2, { bevel: 0 });
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 4; i++) if (r.chance(0.85)) k.solid(brick, mud, (i - 2.4) * 0.42, 0, (j - 1.5) * 0.34, r.around(0, 0.08));
  k.solid(box(0.7, 0.6, 0.62, { bevel: 0 }), { layer: 'brickmud', tint: 0xe0c8a8, shift: shift(k) }, 0.95, 0, 0);
}

/** Summer beds: quilts spread on felt, and one rolled up. */
function bedding(k) {
  const r = k.rnd;
  k.solid(box(2.0, 0.04, 1.9, { bevel: 0 }), { layer: 'mat', tint: 0xc8b494, shift: shift(k) });
  for (const x of [-0.5, 0.45])
    k.solid(box(0.8, 0.12, 1.7, { bevel: 0.03 }), { ...r.pick(BEDDING), shift: shift(k) }, x, 0.04, 0, r.around(0, 0.08));
  k.solid(rod([-0.9, 0.2, -1.1], [0.1, 0.2, -1.05], 0.17, 9), { ...r.pick(BEDDING), shift: shift(k) });
}

function domedOven(k) {
  const outline = [
    [0.62, 0],
    [0.62, 0.35],
    [0.5, 0.7],
    [0.26, 0.92],
    [0, 0.98],
  ];
  k.solid(lathe(outline, 18, { wobble: 0.05 }), { layer: 'mud', tint: 0xe0c8ac });
  k.solid(box(0.36, 0.4, 0.06, { bevel: 0 }), DARK, 0, 0.1, 0.59);
  k.solid(rod([0.9, 0.1, -0.3], [0.95, 0.1, 0.5], 0.09, 6), { layer: 'log', tint: 0xa88a68 });
}

function pots(k) {
  const r = k.rnd;
  for (let i = 0; i < 4; i++) {
    const h = r.range(0.4, 0.85),
      outline = [
        [h * 0.2, 0],
        [h * 0.4, h * 0.45],
        [h * 0.32, h * 0.8],
        [h * 0.17, h * 0.92],
        [h * 0.21, h],
        [0, h * 0.96],
      ];
    k.solid(
      lathe(outline, 16),
      { layer: 'clay', tint: r.pick([0xd8a888, 0xc89878, 0xb8947c, 0xe0c0a0]), shift: shift(k) },
      (i % 2) * 0.62 - 0.3 + r.around(0, 0.1),
      0,
      Math.floor(i / 2) * 0.6 - 0.3,
    );
  }
}

/** A small mud room where the family sleeps in the cool months, with its door to the roof. */
function upperRoom(k) {
  const r = k.rnd,
    w = r.range(2.4, 3.2),
    h = r.range(1.9, 2.3);
  k.solid(mudBox(w, h, 2.3, 1.6, false), {
    layer: 'mud',
    tint: r.pick([0xffffff, 0xf0dfc8, 0xe4d2b8]),
    warp: 0.05,
    shift: shift(k),
  });
  k.solid(mudBox(w + 0.3, 0.2, 2.6, 1.6), { layer: 'mud', tint: 0xe8d8c0, warp: 0.05 }, 0, h, 0);
  k.solid(box(0.8, 1.55, 0.05, { bevel: 0 }), { layer: 'log', tint: 0x9a866c }, -w * 0.15, 0, 1.16);
  k.solid(box(0.4, 0.4, 0.05, { bevel: 0 }), DARK, w * 0.28, 0.95, 1.15);
}

/** Reed mats on four sticks, for the hot hours. */
function awning(k) {
  const r = k.rnd;
  for (const x of [-1, 1]) for (const z of [-0.8, 0.8]) k.solid(pole(0.045, 0.04, 1.8 + z * 0.15, 6), WOOD, x, 0, z);
  k.solid(box(2.5, 0.05, 2.1, { bevel: 0 }), { layer: 'mat', tint: r.pick([0xf0dcae, 0xd8c49c]), shift: shift(k) }, 0, 1.8, 0, [
    -0.15,
    0,
    r.around(0, 0.03),
  ]);
  k.solid(box(1.5, 0.08, 1.1, { bevel: 0 }), { ...r.pick(BEDDING), shift: shift(k) });
}

/** A short ladder left lying, or leaning on the parapet. */
function shortLadder(k) {
  const lean = k.rnd.chance(0.5) ? 0.75 : 0.06;
  for (const x of [-0.2, 0.2]) k.solid(rod([x, 0.05, -0.9], [x, lean, 0.9], 0.032, 5), WOOD);
  for (let i = 0; i < 6; i++) {
    const t = (i + 0.5) / 6;
    k.solid(rod([-0.24, 0.05 + (lean - 0.05) * t, -0.9 + 1.8 * t], [0.24, 0.05 + (lean - 0.05) * t, -0.9 + 1.8 * t], 0.02, 4), WOOD);
  }
}

/** Makers with the room they need, and how often they are chosen. */
const THINGS = [
  { make: (k) => roofStore(k, 0, 0, 0), w: 2.6, d: 2.6, often: 3 },
  { make: brushwood, w: 2.2, d: 2.2, often: 4 },
  { make: dryingFruit, w: 3.0, d: 1.9, often: 4 },
  { make: bricks, w: 2.7, d: 1.6, often: 1.5 },
  { make: bedding, w: 2.2, d: 2.5, often: 2.5 },
  { make: domedOven, w: 2.0, d: 1.6, often: 1.5 },
  { make: pots, w: 1.5, d: 1.4, often: 3 },
  { make: upperRoom, w: 3.6, d: 2.9, often: 2 },
  { make: awning, w: 2.7, d: 2.3, often: 1.2 },
  { make: shortLadder, w: 0.8, d: 2.0, often: 1.5 },
];
const OFTEN = THINGS.reduce((sum, t) => sum + t.often, 0);
function choose(r) {
  let at = r.next() * OFTEN;
  return THINGS.find((t) => (at -= t.often) < 0) ?? THINGS[0];
}

/** Fills one roof from one end to the other, leaving gaps. */
function dress(k, w, d, { plain = false, full = 0.86 }) {
  const r = k.rnd,
    along = w >= d,
    long = along ? w : d,
    across = along ? d : w;
  let last = null;
  for (let s = r.range(0.2, 1.2); s < long - 1;) {
    const thing = choose(r),
      tall = thing.make === upperRoom;
    if (thing === last || (plain && tall) || !r.chance(full)) {
      s += r.range(0.6, 1.4);
      continue;
    }
    const turned = along ? thing.d > across : thing.w > across,
      long1 = along !== turned ? thing.w : thing.d,
      across1 = along !== turned ? thing.d : thing.w;
    if (across1 > across || s + long1 > long) {
      s += 0.9;
      continue;
    }
    const at = s + long1 / 2 - long / 2,
      off = r.pick([-1, 1]) * r.range(0.5, 1) * ((across - across1) / 2);
    thing.make(k.within(along ? at : off, 0, along ? off : at, (turned ? Math.PI / 2 : 0) + r.around(0, 0.06)));
    last = thing;
    s += long1 + r.range(0.15, 0.9);
  }
}

/** Squares of the map in which roof goods are drawn together, in metres. */
const CELL = 90;

/** Things for every flat roof that the builders have noted on the site, and for the roofs of the shops. */
export function buildRooftops(site) {
  const roofs = [...site.roofs];
  for (const side of [-1, 1])
    for (let x = MARKET.x0 + 8; x < MARKET.x1 - 6; x += 15) {
      if (side < 0 && x > MARKET.yard.x0 - 9 && x < MARKET.yard.x1 + 9) continue;
      const f = site.frame(x, side * (side < 0 ? 6.3 : 6.1), side < 0 ? 0 : Math.PI).sub(0, LOW + 0.12, 0);
      roofs.push({ f, w: 13, d: 2.4, plain: true, full: 0.8 });
    }
  roofs.forEach(({ f, w, d, ...how }, i) => {
    const { x, z } = f.point(0, 0, 0),
      k = site.kit(`tops-${Math.floor(x / CELL)},${Math.floor(z / CELL)}`, 0, 0, 0, `roof${i}`);
    k.f = f;
    // a deep roof has room for two rows of things
    if (Math.min(w, d) < 5) dress(k, w, d, how);
    else
      for (const s of [-1, 1])
        dress(w > d ? k.within(0, 0, (s * d) / 4) : k.within((s * w) / 4, 0, 0), w > d ? w : w / 2, w > d ? d / 2 : d, how);
  });
}

/** Somebody on every so many roofs near the ride: at rest, at work, or watching the caravan. */
export function roofPeople(roofs, near) {
  const r = rng('on the roofs'),
    spots = [];
  for (const { f, w, d } of roofs) {
    const p = f.point(w * 0.5 - 0.6, 0, d * 0.5 - 0.6);
    if (spots.length >= 8 || p.y > 5 || near(p.x, p.z) > 22 || !r.chance(0.5)) continue;
    const [kind, clip, outfit] = r.pick([
      ['talk', 'stand_clasped', 'woman'],
      ['sit', 'sit_talk', 'seated'],
      ['talk', 'stand', 'child'],
      ['talk', 'lean_staff', 'chapan'],
    ]);
    spots.push({ kind, clip, outfit, x: p.x, y: p.y, z: p.z, heading: f.heading + r.around(0, 0.6) });
  }
  return spots;
}

/** Cats asleep in the sun on a few of the lower roofs. */
export function roofCats(roofs, near) {
  const r = rng('cats'),
    cats = [];
  for (const { f, w, d } of roofs) {
    const p = f.point(0.5 - w / 2, 0, d / 2 - 0.5);
    if (cats.length < 3 && p.y < 4 && near(p.x, p.z) < 14 && r.chance(0.2))
      cats.push({ kind: 'cat', x: p.x, y: p.y, z: p.z, heading: r.range(0, 6), doing: 'lie' });
  }
  return cats;
}
