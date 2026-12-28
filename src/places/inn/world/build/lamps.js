import { lantern, oilLamp } from '../../../../world/bazaar/goods/pieces.js';
import { archFill, archRing, box } from './parts.js';

/** The colour of a lamp burning oil. */
export const FLAME = 0xffb87c;

/** Lantern on a cord from (x, y) up to `top`, with a real light inside. */
export function hangingLantern(k, x, y, z, top, { size = 1.9, intensity = 16, range = 13, kind = 0 } = {}) {
  lantern(k, x, y, z, { size, kind, rope: top - y - 0.34 * size });
  k.lamp(x, y + 0.14 * size, z, { color: FLAME, intensity: intensity * 0.8, range, flicker: 0.12 });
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
