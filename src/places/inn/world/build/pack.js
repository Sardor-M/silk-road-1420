import { sheet, tube } from './parts.js';

const TAU = Math.PI * 2,
  soft = (c, p) => Math.sign(c) * Math.abs(c) ** p;

/** A camel's pack lying on its side: sackcloth sewn round the goods and tied with rope. w is its length, along x. */
export function pack(k, x, y, z, { w = 0.86, h = 0.4, d = 0.5, turn = 0 } = {}) {
  const sag = k.rnd.range(0.02, 0.07),
    lump = k.rnd.next() * 6,
    m = k.within(x, y, z, turn);
  const at = (a, t, out = 1) => {
    const end = Math.max(0, 1 - Math.abs(t) ** 5) ** 0.42,
      bulge = 1 + sag * Math.cos(t * 5 + lump) + 0.03 * Math.sin(a * 3 + lump + t * 4);
    return [
      (t * w) / 2,
      h / 2 + ((soft(Math.sin(a), 0.62) * h) / 2) * (0.25 + 0.75 * end) * bulge * out,
      ((soft(Math.cos(a), 0.62) * d) / 2) * (0.25 + 0.75 * end) * bulge * out,
    ];
  };
  const cloth = {
    layer: 'sack',
    tint: k.rnd.pick([0xf4e4cc, 0xd8c4a4, 0xc4ac8a, 0xb89c7c, 0xe4d0b0]),
    shift: [k.rnd.next(), k.rnd.next()],
  };
  m.detail(
    sheet((u, v) => at(-u * TAU, v * 2 - 1), 20, 12, 1.5, w),
    cloth,
    0,
    0,
    0,
  );
  for (const s of [-1, 1])
    m.detail(
      sheet(
        (u, v) => {
          const p = at(u * TAU * s, s);
          const q = 0.03 + 0.97 * v;
          return [p[0], h / 2 + (p[1] - h / 2) * q, p[2] * q];
        },
        14,
        1,
        0.5,
        0.2,
      ),
      cloth,
    );
  for (const t of [-0.52, 0, 0.52]) {
    const ring = [];
    for (let i = 0; i <= 20; i++) ring.push(at((i / 20) * TAU, t + 0.03 * Math.sin(i), 1.02));
    m.detail(tube(ring, 0.011, 4), { layer: 'sack', tint: 0x7a5c3c });
  }
  m.detail(
    tube(
      [-0.7, -0.35, 0, 0.35, 0.7].map((t) => at(TAU / 4 + 0.15 * Math.sin(t * 6), t, 1.04)),
      0.011,
      4,
    ),
    { layer: 'sack', tint: 0x7a5c3c },
  );
}
