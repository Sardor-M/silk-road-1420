import { box } from '../kit/shapes.js';
import { Kit } from '../kit/site.js';
import { rng } from '../kit/random.js';
import { shift } from '../kit/joinery.js';
import { basket, bolt, candlestick, carpet, carpetRoll, dish, jar, melon, pileOfCloth, sack, vase } from '../goods/pieces.js';
import { PITCHES } from '../plan.js';

const LYING = [-Math.PI / 2, 0, 0];
const MATS = [
  { layer: 'mat' },
  { layer: 'stripes' },
  { layer: 'sack', tint: 0xf0dfba },
  { layer: 'cloth', tint: 0x9a3a2c },
  { layer: 'cloth', tint: 0x2f6470 },
];

/** Calls `make(x, z, i)` for every place of a loose grid on the mat. */
function grid(r, across, deep, step, make) {
  const stray = () => r.range(-0.04, 0.04);
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < deep; j++) make((i - (across - 1) / 2) * step + stray(), (j - 0.35) * step + stray(), i + j);
  }
}

const GOODS = {
  melons(k) {
    grid(k.rnd, 6, 3, 0.33, (x, z) => melon(k, x, 0.13, z, { r: k.rnd.range(0.12, 0.16) }));
    for (const x of [-0.5, -0.17, 0.17, 0.5]) melon(k, x, 0.35, 0.05, { r: 0.13 });
  },
  pots(k) {
    grid(k.rnd, 5, 3, 0.42, (x, z, i) => jar(k, x, 0.02, z, { h: k.rnd.range(0.26, 0.5), kind: i % 3 }));
  },
  rugs(k) {
    carpet(k.within(0.1, 0.045, 0.35, LYING), 0, 0.7, 0, { w: 2.0, h: 1.3, sway: 0 });
    for (const [y, z] of [
      [0.14, -0.5],
      [0.14, -0.78],
      [0.38, -0.64],
    ])
      carpetRoll(k, 0, y, z, { r: 0.13, len: 1.9 });
  },
  cloth(k) {
    for (const x of [-0.95, -0.48, 0, 0.48, 0.95]) pileOfCloth(k, x, 0.02, -0.25, k.rnd.int(3, 6));
    for (const x of [-0.75, 0, 0.75]) for (const z of [0.3, 0.48]) bolt(k, x, 0.09, z);
  },
  fruit(k) {
    const kinds = ['apricot', 'raisin', 'walnut', 'goldraisin', 'almond', 'fig', 'mulberry', 'pistachio', 'date'];
    grid(k.rnd, 5, 2, 0.46, (x, z, i) => basket(k, x, 0.02, z, { r: 0.19, h: 0.14, what: kinds[i], dense: 0.4 }));
  },
  grain(k) {
    const kinds = ['cumin', 'coriander', 'turmeric', 'salt', 'sumac'];
    grid(k.rnd, 4, 2, 0.6, (x, z, i) => sack(k, x, 0.02, z, { r: 0.23, h: 0.36, what: kinds[i] }));
  },
  dishes(k) {
    grid(k.rnd, 5, 2, 0.42, (x, z) => dish(k, x, 0.03, z, { r: k.rnd.range(0.14, 0.19) }));
    for (const x of [-0.8, -0.35, 0.3, 0.85]) vase(k, x, 0.03, -0.5, { h: k.rnd.range(0.26, 0.4) });
  },
};

/** Goods on a mat, and what the seller keeps beside them. */
export function spread(k, goods, i) {
  k.solid(box(2.7, 0.016, 1.7, { bevel: 0.005 }), { ...MATS[i % MATS.length], shift: shift(k) }, 0, 0.004, 0);
  GOODS[goods](k);
  candlestick(k, 1.2, 0.02, -0.6, { h: 0.34, lit: true });
  basket(k, -1.55, 0, -0.9, { r: 0.24, h: 0.26 });
  k.collideBox(0, 0, 2.7, 1.7);
}

/** Sellers without a stall: goods spread on a cloth on the ground, a candle beside them after sunset. */
export function buildPitches(site) {
  const chunk = site.chunk('square-pitches');
  chunk.whole = true;
  PITCHES.forEach(({ goods, x, z, heading }, i) => {
    spread(new Kit(site, chunk, site.frame(x, z, heading), rng(`pitch${i}`)), goods, i);
  });
}
