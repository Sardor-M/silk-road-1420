import { lathe } from '../../../world/bazaar/kit/shapes.js';

/** Widest point of a crown as a part of the height, and where the crown starts and ends. */
const FORM = { poplar: [0.05, 0.16, 0.86], apricot: [0.3, 0.42, 0.88], mulberry: [0.27, 0.4, 0.86], elm: [0.25, 0.4, 0.86] };
const GREEN = { poplar: 0x4e6434, apricot: 0x5c7038, mulberry: 0x506a34, elm: 0x4c6632 };

/** A heart in the crown of trees that are seen from afar, where few of their leaves are drawn. In town, where you come near, it is small and dark, like the shade between the leaves. */
export function buildCrowns(site, trees) {
  trees.forEach(({ kind, x, z, height, far = false }, i) => {
    const k = site.kit(`filler-crowns${x > 140 ? 'n' : 's'}${z > 10 ? 'e' : 'w'}`, x, z, i, `crown${i}`),
      [wide, from, to] = FORM[kind],
      r = height * wide * (far ? 0.36 : 1),
      at = (t) => height * (from + (to - from) * (far ? 0.24 + 0.42 * t : t));
    const outline = [
      [r * 0.2, at(0)],
      [r, at(0.35)],
      [r * 0.8, at(0.7)],
      [0, at(1)],
    ];
    k.solid(lathe(outline, 13, { wobble: 0.22, seed: i }), { layer: 'lumpy', tint: far ? 0x2c3a1c : GREEN[kind], warp: 0.1 });
  });
}
