import { box, pole, rod, sheet, tube } from '../kit/shapes.js';
import { Kit } from '../kit/site.js';
import { rng } from '../kit/random.js';
import { plank, shift } from '../kit/joinery.js';
import { TRADES } from '../goods/trades.js';
import { bale, basket, carpet, drape, jar, lantern } from '../goods/pieces.js';
import { stalls } from '../plan.js';

const CANOPY = [
  { layer: 'cloth', tint: 0xc04a2e },
  { layer: 'stripes', tint: 0xfff0dc },
  { layer: 'cloth', tint: 0xe0cda6 },
  { layer: 'cloth', tint: 0xd8963a },
  { layer: 'sack', tint: 0xfff0d8 },
  { layer: 'cloth', tint: 0x3c7078 },
  { layer: 'cloth', tint: 0xb03a38 },
  { layer: 'brocade', tint: 0xd88a40 },
  { layer: 'cloth', tint: 0xd9c08c },
];
const W = 3.9,
  D = 3.1;

/** Cloth roof on four poles, pulled up to a point in the middle. */
function canopy(k, style, low, high) {
  const over = 0.35,
    fn = (u, v) => {
      const x = u * 2 - 1,
        z = v * 2 - 1,
        r = Math.max(Math.abs(x), Math.abs(z)) * 0.7 + Math.hypot(x, z) * 0.212,
        edge = Math.max(Math.abs(x), Math.abs(z)),
        side = Math.min(Math.abs(x), Math.abs(z));
      return [x * (W / 2 + over), low + (high - low) * Math.max(0, 1 - r) ** 1.35 - 0.1 * edge ** 6 * (1 - side ** 4), z * (D / 2 + over)];
    };
  k.cloth(sheet(fn, 18, 16, W + 0.7, D + 0.7), { ...style, sway: (x, y, z) => 0.5 * Math.max(Math.abs(x) / W, Math.abs(z) / D) });
  for (const [turn, len, far] of [
    [0, W + over * 2, D / 2 + over],
    [Math.PI, W + over * 2, D / 2 + over],
    [Math.PI / 2, D + over * 2, W / 2 + over],
    [-Math.PI / 2, D + over * 2, W / 2 + over],
  ]) {
    const n = Math.round(len / 0.36),
      hem = (u, v) => {
        const s = Math.abs(u * 2 - 1);
        return [(u - 0.5) * len, low - 0.1 * (1 - s ** 4) - v * (0.13 + 0.12 * Math.abs(Math.sin(u * n * Math.PI))), far + 0.01];
      };
    k.within(0, 0, 0, turn).cloth(sheet(hem, n * 5, 1, len, 0.25), { ...style, shift: [0.4, 0.55], sway: 0.6 });
  }
  const wood = { layer: 'log', shift: shift(k) };
  for (const x of [-W / 2, W / 2]) {
    for (const z of [-D / 2, D / 2]) {
      k.solid(pole(0.055, 0.042, low + 0.12, 8), wood, x, 0, z);
      k.collideCircle(x, z, 0.07);
      k.solid(rod([x, low, z], [x * 1.55, 0.05, z * 1.6], 0.009, 4), { layer: 'sack' });
      k.solid(pole(0.03, 0.02, 0.22, 5), wood, x * 1.55, -0.04, z * 1.6);
    }
  }
  for (const z of [-D / 2, D / 2]) k.solid(rod([-W / 2, low, z], [W / 2, low, z], 0.03, 6), wood);
  for (const x of [-W / 2, W / 2]) k.solid(rod([x, low - 0.02, -D / 2], [x, low - 0.02, D / 2], 0.03, 6), wood);
  k.solid(pole(0.06, 0.05, high + 0.06, 8), wood, 0, 0, -0.55);
  k.solid(
    tube(
      [
        [0, high, -0.55],
        [0, high + 0.35, -0.55],
      ],
      (t) => 0.05 - 0.045 * t,
      6,
    ),
    { layer: 'hammered', tint: 0xf0cc80, metal: 1 },
  );
}

export function buildStalls(site) {
  stalls.forEach((s, i) => {
    const k = new Kit(site, site.chunk(s.x < -40 ? 'square-south' : 'square-east'), site.frame(s.x, s.z, s.heading), rng(`stall${i}`)),
      r = k.rnd;
    const low = r.range(2.45, 2.65);
    canopy(k, { ...CANOPY[i % CANOPY.length], shift: shift(k) }, low, low + r.range(0.8, 1.15));
    // table, covered by a cloth down to the ground
    for (const x of [-1.3, 0, 1.3]) for (const z of [0.05, 0.8]) plank(k, 0.09, 0.62, 0.09, x, 0, z, { layer: 'log' });
    plank(k, 3.4, 0.05, 1.05, 0, 0.62, 0.42);
    k.cloth(
      sheet((u, v) => [(u - 0.5) * 3.44, 0.678 - v * 0.6, 0.955 + Math.sin(u * 40) * 0.02 * v], 60, 3, 3.44, 0.6),
      {
        ...r.pick([{ layer: 'stripes' }, { layer: 'ikat' }, { layer: 'cloth', tint: 0x8a2a28 }, { layer: 'brocade', tint: 0x2c5a78 }]),
        sway: (x, y) => (0.68 - y) * 0.25,
      },
    );
    k.solid(box(3.6, 0.03, 0.95, { bevel: 0.01 }), { layer: 'mat', shift: shift(k) }, 0, 0.0, 1.45);
    TRADES[s.trade](k, {
      w: 3.2,
      deck: { y: 0.67, z0: -0.05, z1: 0.88 },
      low: { y: 0.03, z0: 1.05, z1: 1.6 },
      bar: { y: low - 0.05, z: D / 2 - 0.05 },
    });
    k.solid(rod([-W / 2, low - 0.03, D / 2 - 0.05], [W / 2, low - 0.03, D / 2 - 0.05], 0.02, 5), { layer: 'log' });
    // behind the seller: a hanging, a rug and the spare stock
    for (let x = -1.5; x < 1.6; x += 1.0) drape(k, x, low - 0.02, -D / 2, { w: 1.0, h: 1.75, folds: 3 });
    carpet(k.within(0, 0.02, -0.75, [-Math.PI / 2, 0, 0]), 0, 0.6, 0, { w: 2.0, h: 1.2, sway: 0 });
    for (const x of [-1.5, 1.5]) {
      if (r.chance(0.7)) bale(k, x, 0, -1.1, { r: 0.24, h: 0.65 });
      else basket(k, x, 0, -1.0, { r: 0.25, h: 0.3 });
    }
    if (r.chance(0.6)) jar(k, 1.95, 0, 0.9, { h: 0.65 });
    k.collideBox(0, 0.15, 3.7, 3.1);
    lantern(k, 0.35, low - 0.62, 0.5, { size: 1.15, kind: i % 3 === 1 ? 1 : 0, rope: 0.35 });
    k.lamp(0.3, low - 0.42, 0.75, { intensity: 15, range: 9, color: 0xffa050 });
  });
}
