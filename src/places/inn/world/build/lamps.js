import { lantern, oilLamp } from '../../../../world/bazaar/goods/pieces.js';
import { archFill, archRing, box, lathe, tube } from './parts.js';

/** The colour of a lamp burning oil. */
export const FLAME = 0xffa858;

/** Blown glass oil lamp with a blue enamel line, on three chains. The oil glows, the flare above it stays clear. */
function glassLamp(k, x, y, z, top, size) {
  const m = k.within(x, y, z, 0.4, size),
    glass = (tint, glow) => ({ layer: 'clay', tint, rough: 0.14, glow, sway: 0.004 }),
    brass = { layer: 'hammered', tint: 0xd8a860, metal: 1, sway: 0.004 };
  m.detail(
    lathe(
      [
        [0, 0],
        [0.05, 0],
        [0.036, 0.025],
        [0.085, 0.07],
        [0.112, 0.13],
        [0.092, 0.185],
      ],
      22,
    ),
    glass(0xffb060, 0.24),
  );
  m.detail(
    lathe(
      [
        [0.092, 0.185],
        [0.074, 0.215],
      ],
      22,
    ),
    glass(0x2a58b0, 0.05),
  );
  m.detail(
    lathe(
      [
        [0.074, 0.215],
        [0.098, 0.27],
        [0.138, 0.33],
        [0.132, 0.33],
        [0.092, 0.27],
        [0, 0.21],
      ],
      22,
    ),
    glass(0xe8c898, 0.09),
  );
  m.detail(
    lathe(
      [
        [0.139, 0.326],
        [0.143, 0.333],
        [0.136, 0.338],
      ],
      22,
    ),
    glass(0x2a58b0, 0.05),
  );
  const up = (top - y) / size;
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094;
    m.detail(
      tube(
        [
          [Math.sin(a) * 0.108, 0.16, Math.cos(a) * 0.108],
          [Math.sin(a) * 0.145, 0.33, Math.cos(a) * 0.145],
          [0, 0.62, 0],
        ],
        0.0035,
        4,
      ),
      brass,
    );
  }
  m.detail(
    tube(
      [
        [0, 0.62, 0],
        [0, up, 0],
      ],
      0.005,
      4,
    ),
    brass,
  );
}

/** Lantern on a chain from (x, y) up to `top`, with a real light inside. */
export function hangingLantern(k, x, y, z, top, { size = 1.9, intensity = 16, range = 13, kind = 0 } = {}) {
  if (kind === 0) lantern(k, x, y, z, { size, kind, rope: top - y - 0.34 * size });
  else glassLamp(k, x, y, z, top, size);
  k.lamp(x, y + 0.14 * size, z, { color: FLAME, intensity, range, flicker: 0.12, pierced: kind === 0 });
}

/** Little arched niche pressed into a wall, with a clay lamp in it. */
export function lampNiche(k, x, y, z, { real = false, turn = 0 } = {}) {
  const m = k.within(x, y, z, turn);
  m.tile('white_plaster', archFill({ aw: 0.42, spring: 0.34, rise: 0.24, n: 8 }), 0, 0, 0.012);
  archRing(m, 'brick_plain', 0.46, 0.34, 0.26, 0.045, 0, 0, 0.02);
  m.tile('brick_plain', box(0.56, 0.07, 0.2, { bevel: 0.015 }), 0, -0.07, 0.07);
  oilLamp(m, 0, 0, 0.085);
  if (real) m.lamp(0.045, 0.16, 0.3, { color: FLAME, intensity: 3.2, range: 6, flicker: 0.25 });
  else m.glow(0.045, 0.2, 0.35, 2.6, 5);
}
