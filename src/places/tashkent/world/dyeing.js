import { lathe, mudBox, pole, rod, sheet } from '../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../world/bazaar/kit/joinery.js';

/** Madder, indigo, safflower, walnut, pomegranate rind, undyed. */
export const DYES = [0xa8302a, 0x2c4a7c, 0xd8787a, 0x5a3a26, 0xd0a03a, 0xf2e6cc];

/** A hank of thread hung over a rod: a flat loop, twisted a little. */
export function skein(k, x, y, z, tint, long = 0.62) {
  const a = k.rnd.next() * 6,
    wide = k.rnd.range(0.1, 0.14);
  for (const s of [-1, 1])
    k.cloth(
      sheet(
        (u, v) => {
          const swell = Math.sin(Math.PI * Math.min(1, v * 1.1)) * 0.012;
          return [
            x + (u - 0.5) * wide * (1 - 0.35 * v) + Math.sin(v * 3 + a) * 0.006,
            y + 0.02 - v * long + Math.abs(u - 0.5) * 0.03 * v,
            z + s * (0.018 + swell + 0.006 * Math.sin(u * 22 + a)),
          ];
        },
        8,
        7,
        wide,
        long,
      ),
      { layer: 'brocade', tint, shift: shift(k), sway: (px, py) => Math.min(1, (y - py) / 1.6) * 0.35 },
    );
}

/** Vats with a wooden paddle, and dyed hanks dripping on rods. */
export function buildDyeing(k, half) {
  const r = k.rnd,
    wood = { layer: 'log', tint: 0xcdbca4 },
    vats = k.within(half - 0.95, 0, -2.6);
  vats.solid(mudBox(1.15, 0.52, 3.1, 0.4, false), { layer: 'mud', tint: 0xe8d8c0, warp: 0.05, care: 0.5 }, 0, -0.06, 0);
  vats.collideBox(0, 0, 1.2, 3.1);
  [0, 1, 4].forEach((n, i) => {
    const z = (i - 1) * 0.96,
      tint = DYES[n];
    vats.solid(
      lathe(
        [
          [0.3, 0],
          [0.36, 0.1],
          [0.4, 0.2],
          [0.385, 0.235],
          [0.34, 0.2],
          [0.32, 0.08],
        ],
        22,
      ),
      { layer: 'clay', tint: 0xb67a50 },
      0,
      0.42,
      z,
    );
    vats.solid(
      lathe(
        [
          [0.335, 0],
          [0, 0.002],
        ],
        22,
      ),
      { layer: 'clay', tint, rough: 0.12 },
      0,
      0.56,
      z,
    );
    vats.mark('stain', -0.44, 0.475, z + 0.2, { flat: true, tint, size: 0.55, strength: 0.75 });
    vats.mark('stain', -0.95, 0.03, z + r.around(0, 0.2), { flat: true, tint, size: 0.9, strength: 0.5 });
  });
  vats.solid(rod([0.1, 0.5, -0.9], [-0.38, 1.25, -0.72], 0.018, 6), wood);
  const racks = [
    [-half + 0.7, -1.35, -1.9, 0],
    [-half + 0.7, -2.75, -1.9, 2],
  ];
  for (const [x0, z, x1, first] of racks) {
    for (const x of [x0, x1 + 1.5]) {
      k.solid(pole(0.045, 0.036, 1.85, 7), { ...wood, shift: shift(k) }, x, 0, z);
      k.collideCircle(x, z, 0.1);
    }
    k.solid(rod([x0 - 0.15, 1.8, z], [x1 + 1.65, 1.78, z], 0.022, 7), wood);
    const n = Math.floor((x1 + 1.3 - x0) / 0.17);
    for (let i = 0; i < n; i++) {
      const tint = DYES[(first + Math.floor(i / 3)) % DYES.length];
      skein(k, x0 + 0.2 + i * 0.17, 1.8, z, tint, r.range(0.56, 0.7));
      if (i % 3 === 1) k.mark('stain', x0 + 0.2 + i * 0.17, 0.03, z, { flat: true, tint, size: 0.5, strength: 0.35 });
    }
  }
}
