import { ball, box, heap, rod, tube } from '../kit/shapes.js';
import { Kit } from '../kit/site.js';
import { rng } from '../kit/random.js';
import { SPICES } from '../goods/pieces.js';
import { STREET, bays } from '../plan.js';
import { ABOVE } from './floor.js';

const TAU = Math.PI * 2;
/** A blade of straw 1 m long, lying along z with one end lifted. */
const BLADE = {
  p: [-0.5, 0, 0, 0.5, 0, 0, 0.5, 0.012, 0.5, -0.5, 0.012, 0.5, 0.3, 0.05, 1, -0.3, 0.05, 1],
  n: Array(6).fill([0, 1, 0]).flat(),
  uv: [0, 0, 0.004, 0, 0.004, 0.05, 0, 0.05, 0.004, 0.1, 0, 0.1],
  i: [0, 2, 1, 0, 3, 2, 3, 4, 2, 3, 5, 4],
};
const STRAW = [0xd2b06a, 0xb8944c, 0xe0c488, 0x9a7c44];

/** Calls put(x, z) for `count` places crowded round a middle. */
function strew(k, x, z, spread, count, put) {
  for (let i = 0; i < count; i++) {
    const a = k.rnd.next() * TAU,
      d = spread * k.rnd.next() ** 0.75;
    put(x + Math.cos(a) * d, z + Math.sin(a) * d, i);
  }
}
const flat = (k) => [k.rnd.around(0, 0.12), k.rnd.next() * TAU, k.rnd.around(0, 0.12)];

function straw(k, x, z, count = 26, spread = 0.45) {
  strew(k, x, z, spread, count, (px, pz) => {
    const style = { layer: 'clay', tint: k.rnd.pick(STRAW), rough: 0.9 };
    k.detail(BLADE, style, px, 0.002, pz, flat(k), [k.rnd.range(0.004, 0.008), 0.5, k.rnd.range(0.06, 0.2)]);
  });
}
/** Something loose that feet have spread: thick in the middle, crumbs at the edge. */
function trodden(k, x, z, r, count, style) {
  strew(k, x, z, r, count, (px, pz) => {
    const far = Math.hypot(px - x, pz - z) / r,
      size = r * k.rnd.range(0.1, 0.42) * (1.08 - far);
    k.detail(heap(size, 0.0035, 8, 2, k.rnd.next() * 50), style, px, 0, pz, k.rnd.next() * 6, [1, 1, k.rnd.range(0.6, 1)]);
  });
}
const dust = (k, x, z, r, tint) => trodden(k, x, z, r * 1.5, 46, { layer: 'powder', tint });

function dung(k, x, z) {
  const fresh = k.rnd.chance(0.6),
    tint = fresh ? 0x5a4026 : 0x94784e;
  trodden(k, x, z, 0.2, 26, { layer: 'powder', tint });
  strew(k, x, z, 0.13, fresh ? 15 : 5, (px, pz) => {
    const r = k.rnd.range(0.016, 0.026);
    k.detail(ball(r, r * 0.85, 9, 6), { layer: 'lumpy', tint }, px, 0.003, pz, flat(k));
  });
}
function grain(k, x, z) {
  const tint = k.rnd.pick([0xc99a4c, 0xd8b878, 0xb88a48]);
  trodden(k, x, z, 0.12, 12, { layer: 'lumpy', tint });
  const seed = ball(0.003, 0.005, 5, 3);
  strew(k, x, z, 0.32, 170, (px, pz) => k.detail(seed, { layer: 'clay', tint }, px, 0.002, pz, [1.4, k.rnd.next() * 6, 0]));
}
/** Small flat bits: potsherds, leather, paper. */
function scraps(k, x, z, count, tints, { size = 0.035, thick = 0.004, layer = 'clay' } = {}) {
  strew(k, x, z, 0.5, count, (px, pz) => {
    const w = size * k.rnd.range(0.4, 1.2);
    const piece = box(w, thick, w * k.rnd.range(0.5, 1), { bevel: thick * 0.3 });
    k.detail(piece, { layer, tint: k.rnd.pick(tints) }, px, 0, pz, flat(k));
  });
}
function threads(k, x, z, tints) {
  strew(k, x, z, 0.45, 7, (px, pz) => {
    const l = k.rnd.range(0.03, 0.09),
      line = [
        [0, 0.003, 0],
        [l * 0.4, 0.003, l],
        [-l * 0.3, 0.003, l * 1.8],
        [l * 0.5, 0.003, l * 2.4],
      ];
    k.detail(tube(line, 0.0016, 3), { layer: 'cloth', tint: k.rnd.pick(tints) }, px, 0, pz, k.rnd.next() * 6);
  });
}
function chips(k, x, z, r, count, tint, layer = 'clay') {
  strew(k, x, z, 0.4, count, (px, pz) => {
    const s = r * k.rnd.range(0.5, 1.2);
    k.detail(ball(s, s * 0.7, 6, 4), { layer, tint }, px, 0, pz, flat(k));
  });
}
const withies = (k, x, z) =>
  strew(k, x, z, 0.5, 9, (px, pz) => {
    const l = k.rnd.range(0.08, 0.3);
    k.detail(rod([-l / 2, 0.005, 0], [l / 2, 0.007, 0], 0.003, 5), { layer: 'log', tint: 0xd8b888 }, px, 0, pz, k.rnd.next() * 6);
  });

const DYED = [0xb5262e, 0x1f4f8a, 0xd9a02c, 0x3f7f5a];
const spice = (k) => k.rnd.pick(Object.values(SPICES));
/** What each trade lets fall in front of its shop. */
const DROPS = {
  spice: (k, x, z) => {
    dust(k, x, z, 0.12, spice(k));
    dust(k, x + 0.3, z + 0.5, 0.08, spice(k));
  },
  jars: (k, x, z) => scraps(k, x, z, 11, [0xc98d62, 0xb67a50, 0x2f9aa0], { size: 0.05, thick: 0.007 }),
  porcelain: (k, x, z) => {
    scraps(k, x, z, 6, [0xe8ecf0], { thick: 0.004 });
    straw(k, x, z, 40);
  },
  glass: (k, x, z) => straw(k, x, z, 40),
  baskets: withies,
  copper: (k, x, z) => scraps(k, x, z, 14, [0xf09a6c, 0xf0c468], { size: 0.02, thick: 0.0015 }),
  silk: (k, x, z) => threads(k, x, z, DYED),
  carpet: (k, x, z) => {
    threads(k, x, z, DYED);
    threads(k, x, z + 0.4, [0xe6dcc6, 0x7a2a22]);
  },
  saddle: (k, x, z) => scraps(k, x, z, 8, [0x6a2c18, 0x4a2a1c], { size: 0.06, thick: 0.003 }),
  bread: (k, x, z) => {
    dust(k, x, z, 0.2, 0xe9dfc8);
    grain(k, x + 0.2, z - 0.6);
  },
  cook: (k, x, z) => {
    dust(k, x, z, 0.2, 0x8c857a);
    chips(k, x, z, 0.014, 16, 0x1c1814);
  },
  fruit: (k, x, z) => {
    chips(k, x, z, 0.01, 12, 0x8a5a34, 'lumpy');
    straw(k, x, z, 14);
  },
  melon: (k, x, z) => {
    chips(k, x, z, 0.006, 30, 0xe8d8a8);
    straw(k, x, z + 0.3, 24);
  },
  paper: (k, x, z) => scraps(k, x, z, 6, [0xf2e8cc, 0xe4d4b0], { size: 0.06, thick: 0.001 }),
};

/** What has been dropped, blown together and left behind on the street. Swept toward the shops, trodden in the middle. */
export function spills(site) {
  const rnd = rng('spills');
  for (const b of bays) {
    const at = (x, z) => {
      const [wx, wz] = [STREET.x + x, b.z + z];
      const frame = site.frame(wx, wz).sub(0, ABOVE, 0);
      return new Kit(site, null, frame, rnd);
    };
    const front = b.side * rnd.range(2.2, 2.6);
    DROPS[b.trade]?.(at(front, rnd.around(0, 1)), 0, 0);
    straw(at(b.side * rnd.range(2.4, 3.3), rnd.around(0, 2)), 0, 0, rnd.int(30, 80), rnd.range(0.3, 0.7));
    if (rnd.chance(0.4)) straw(at(rnd.around(0, 1.8), rnd.around(0, 2)), 0, 0, rnd.int(16, 45), 0.6);
    if (rnd.chance(0.3)) dung(at(rnd.around(0, 1.6), rnd.around(0, 2)), 0, 0);
    if (rnd.chance(0.16)) grain(at(rnd.around(b.side * 1.9, 0.5), rnd.around(0, 2)), 0, 0);
  }
}
