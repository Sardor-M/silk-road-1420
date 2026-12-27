import { candlestick } from '../../../../world/bazaar/goods/pieces.js';
import { COURT, HEIGHT } from '../../layout.js';
import { IWAN } from '../plan.js';
import { latticeWindow } from './bays.js';
import { archFill, archRing, archWall, box, face, floor, parapet, sheet, surround } from './parts.js';
import { FLAME, hangingLantern, lampNiche } from './lamps.js';

const WALL = HEIGHT.court;

/** The tall arch of the west side, where the storyteller sits. */
export function iwan(kit) {
  const k = kit('iwan', IWAN.x, COURT.west, 0),
    w = IWAN.half * 2,
    a = 5.6,
    s = 4.0,
    r = 2.7,
    H = 9.0,
    d = 1.75;
  k.tile('brick_plain', archWall({ w, h: H, aw: a, spring: s, rise: r, depth: d, n: 20 }), 0, 0, 0.3);
  surround(k, 'weave_brick', { w: a + 0.9, h: s + r + 0.45, aw: a + 0.02, spring: s, rise: r }, 0, 0, 0.36);
  archRing(k, 'brick_plain', a + 0.06, s, r, 0.09, 0, 0, 0.38);
  for (const q of [-1, 1]) {
    face(k, 'star_band', 0.62, 7.1, q * 3.62, 0.5, 0.33);
    k.tile('rope_band', box(7.1, 0.24, 0.1, { bevel: 0.02 }), q * 3.3 + 0.12 - q * 0.02, 4.05, 0.3, [0, 0, Math.PI / 2]);
    lampNiche(k, q * 2.35, 1.75, -d + 0.35, { real: true });
  }
  k.tile('rope_band', box(w - 0.1, 0.24, 0.12, { bevel: 0.02 }), 0, s + r + 0.45, 0.3);
  face(k, 'kufic_brick', w - 0.2, 1.3, 0, s + r + 0.72, 0.34);
  parapet(k, w + 0.16, 0.3, 1.9, 0, H - 0.05, -0.6);
  face(k, 'fort_brick', w, H - HEIGHT.roof, 0, HEIGHT.roof, 0.3 - d - 0.01, Math.PI);
  for (const q of [-1, 1]) face(k, 'brick_plain', d, H - WALL, (q * w) / 2, WALL, 0.3 - d / 2, (q * Math.PI) / 2);
  // back wall: a wide lit lattice over a dado of patterned brick
  k.tile('bow_brick', archFill({ aw: a + 0.1, spring: s, rise: r, n: 16 }), 0, 0, 0.32 - d);
  face(k, 'weave_brick', a, 1.0, 0, 0.5, 0.35 - d);
  for (const [x, y, tw, th] of [
    [-0.98, 1.75, 1.5, 2.6],
    [0.98, 1.75, 1.5, 2.6],
    [0, 4.45, 1.15, 1.35],
  ])
    latticeWindow(k, x, y, 0.37 - d, tw, th, 0.55);
  k.tile('brick_plain', box(a, 0.45, d - 0.2, { bevel: 0.02 }), 0, 0, 0.32 - d / 2);
  floor(k, 'paving', a, d - 0.2, 0, 0.455, 0.32 - d / 2);
  k.cloth(
    sheet((u, v) => [(u - 0.5) * 3, 0, (0.5 - v) * 1.35], 6, 3),
    { layer: 'carpetA' },
    0,
    0.47,
    -0.55,
  );
  hangingLantern(k, 0, 3.35, -0.35, 6.6, { size: 2.1, intensity: 20, range: 14 });
  for (const q of [-1, 1]) {
    candlestick(k, q * 1.0, 0.47, -0.25, { h: 0.42, lit: true });
    k.lamp(q * 1.0, 1.1, -0.1, { color: FLAME, intensity: 4, range: 7, flicker: 0.2 });
  }
  k.collideBox(0, -0.8, w, 2.2);
  k.block(0, 0, -d, w, H, 0.6);
  for (const q of [-1, 1]) k.block(q * 3.4, 0, -0.6, 1.2, H, 1.8);
  k.block(0, s + r + 0.7, -0.6, w, 1.6, 1.8);
}
