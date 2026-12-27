import { pole, tube } from '../../../world/bazaar/kit/shapes.js';
import * as P from '../../../world/bazaar/goods/pieces.js';
import { roofStore } from './rooftops.js';
import { platform } from './yardthings.js';

/** A melon field beside the road, with the hut on poles where its keeper spends the summer. */
export function buildMelonField(site) {
  const hut = site.kit('road-1', -133, -39.5, 0.5, 'hut'),
    r = hut.rnd;
  for (const x of [-1.3, 1.3]) for (const z of [-1, 1]) hut.solid(pole(0.07, 0.055, 2.5, 7), { layer: 'log', tint: 0xcdbca4 }, x, 0, z);
  platform(hut, 0, 0, 0, { w: 2.5, d: 1.9 });
  roofStore(hut.within(0, 0, 0, 0, [1.55, 1, 1.35]), 0, 2.4, 0);
  for (let l = 0; l < 3; l++)
    for (let j = 0; j < 4 - l; j++)
      for (let i = 0; i < 7 - l; i++)
        P.melon(hut, 2.8 + (i - (6 - l) / 2) * 0.3, l * 0.21, 1.2 + (j - (3 - l) / 2) * 0.32, {
          r: 0.14 * r.range(0.86, 1.1),
          long: r.pick([1.1, 1.35, 1.6]),
        });
  hut.collideBox(1, 0.4, 5.6, 3.0);
  for (let i = 0; i < 26; i++) {
    const x = -140 - r.range(0, 34),
      z = -46 - r.range(0, 9),
      k = site.kit('road-1', x, z, r.next() * 6, `field${i}`);
    vine(
      k,
      [
        [0, 0.03, 0],
        [0.7, 0.08, 0.2],
        [1.5, 0.06, 0],
        [2.3, 0.05, 0.4],
      ],
      { leaves: 46, spread: 0.4, size: 0.2 },
    );
    if (r.chance(0.6)) P.melon(k, 0.9, 0, 0.35, { r: 0.13 });
  }
}

/** One leaf with five lobes, a little cupped. */
const LEAF = (() => {
  const rim = [
      [0, 0],
      [0.24, -0.12],
      [0.5, 0.12],
      [0.34, 0.34],
      [0.52, 0.62],
      [0.22, 0.66],
      [0, 1.02],
      [-0.22, 0.66],
      [-0.52, 0.62],
      [-0.34, 0.34],
      [-0.5, 0.12],
      [-0.24, -0.12],
    ],
    g = { p: [0, 0, 0.36], n: [0, 1, 0], uv: [0.05, 0.036], i: [] };
  for (const [x, z] of rim) {
    g.p.push(x, 0.13 * Math.abs(x) + 0.1 * (z - 0.36) ** 2, z);
    g.n.push(x * 0.3, 1, 0);
    g.uv.push(0.05 + x * 0.1, z * 0.1);
  }
  for (let i = 0; i < 12; i++) g.i.push(0, 1 + ((i + 1) % 12), 1 + i);
  g.i = g.i.flatMap((_, q, a) => (q % 3 ? [] : [a[q], a[q + 2], a[q + 1]]));
  return g;
})();
/** Melon plants that trail over a field. */
function vine(k, pts, { leaves = 260, spread = 0.45, size = 0.15 } = {}) {
  const r = k.rnd;
  k.solid(
    tube(pts, (t) => 0.03 - 0.018 * t, 6),
    { layer: 'log', tint: 0xa89880 },
  );
  for (let i = 0; i < leaves; i++) {
    const t = (0.3 + 0.7 * Math.sqrt(r.next())) * (pts.length - 1),
      a = Math.min(pts.length - 2, Math.floor(t)),
      f = t - a,
      at = pts[a].map((v, j) => v + (pts[a + 1][j] - v) * f),
      s = spread * (0.25 + (0.75 * t) / pts.length);
    k.cloth(
      LEAF,
      { layer: 'clay', tint: r.pick([0x5c8a34, 0x6f9a3c, 0x4a7830, 0x86a048, 0xa89840]), rough: 0.8, sway: 0.55 },
      at[0] + r.around(0, s),
      at[1] + r.around(-0.05, s * 0.5),
      at[2] + r.around(0, s),
      [r.around(0.7, 0.8), r.next() * 6.3, r.around(0, 0.5)],
      size * r.range(0.6, 1.1),
    );
  }
}
