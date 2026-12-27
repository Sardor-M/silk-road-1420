import { MARKET } from '../layout.js';

/** A handful of straw lying flat: every stalk is a single thin strip, so hundreds of handfuls cost little. */
function tuft(r, count, spread) {
  const g = { p: [], n: [], uv: [], i: [] };
  for (let q = 0; q < count; q++) {
    const a = r.next() * 6.283,
      d = spread * Math.sqrt(r.next()),
      x = Math.cos(a) * d,
      z = Math.sin(a) * d * 0.7,
      t = r.next() * 6.283,
      l = r.range(0.05, 0.17),
      w = r.range(0.004, 0.0075),
      c = Math.cos(t),
      s = Math.sin(t),
      k = g.p.length / 3,
      y = r.range(0.006, 0.02);
    for (const [u, v] of [
      [-w, -l],
      [w, -l],
      [w, l],
      [-w, l],
    ]) {
      g.p.push(x + u * c + v * s, y + (v > 0 ? 0.008 : 0), z - u * s + v * c);
      g.n.push(0, 1, 0);
      g.uv.push(u, v);
    }
    g.i.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  return g;
}
/** Straw blown to the feet of the shops and trodden into the middle. */
export function buildLitter(site) {
  const k0 = site.kit('litter', 0, 0, 0, 'strew'),
    r = k0.rnd,
    lay = (shape, style, x, y, z, ...rest) =>
      site.kit(`straw ${Math.floor(x / 16)}`, 0, 0, 0, 's').solid(shape, style, x, site.heightAt(x, z) + y, z, ...rest),
    thick = [0, 1, 2, 3].map(() => tuft(r, 90, 0.55)),
    thin = [0, 1, 2, 3].map(() => tuft(r, 34, 0.7)),
    straw = () => ({ layer: 'mat', tint: r.pick([0xf4e0a0, 0xe0c884, 0xd8c890, 0xf0dcac]) });
  for (let x = MARKET.x0 + 1; x < MARKET.x1; x += 0.62) {
    for (const s of [-1, 1])
      if (r.chance(0.75))
        lay(r.pick(thick), straw(), x + r.around(0, 0.3), 0, s * r.range(2.15, 2.85), r.around(0, 0.4), r.range(0.8, 1.25));
    if (r.chance(0.7)) lay(r.pick(thin), straw(), x, 0, r.around(0, 1.9), r.next() * 6, r.range(0.8, 1.4));
  }
  for (let i = 0; i < 46; i++)
    lay(r.pick(thick), straw(), r.range(MARKET.yard.x0 + 1, MARKET.yard.x1 - 1), 0, r.range(-11.2, -4), r.next() * 6, r.range(0.9, 1.5));
  for (let i = 0; i < 120; i++)
    lay(r.pick(r.chance(0.6) ? thick : thin), straw(), r.range(0, 24), 0, r.range(-12.8, -6.8), r.next() * 6, r.range(0.9, 1.7));
  for (let i = 0; i < 200; i++)
    lay(r.pick(i % 3 ? thin : thick), straw(), r.range(-11, 43), 0, r.range(-13, 11), r.next() * 6, r.range(0.8, 1.6));
}
