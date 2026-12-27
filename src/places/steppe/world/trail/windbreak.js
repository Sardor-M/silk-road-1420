import { pole, rod, sheet, tube } from '../../../../world/bazaar/kit/shapes.js';
import { bale, carpetRoll, folded, jar, saddle } from '../../../../world/bazaar/goods/pieces.js';
import { STYLES } from '../../../../surfaces/styles.js';
import { LAYOUT } from '../../layout.js';

const { windbreak } = LAYOUT;
/** Felt cloaks lie ready behind the camels: x across the wind, z away from it. */
export const SHELTER = { seat: { x: -0.25, z: 1.75 } };
/** Where the bell hangs, on the pole at the end of the screen. */
export const BELL = { x: 1.25, y: 1.3, z: 1.0 };

/** Another caravan sits the storm out: camels in a row across the wind, their loads between them, a felt stretched behind. */
export function buildWindbreak(site) {
  const k = site.kit('windbreak', windbreak.x, windbreak.z, 0, 'windbreak');
  for (const [x, z, turn, tint] of [
    [-1.15, 0.25, 0.1, 0xffffff],
    [-1.3, 1.0, 0.9, 0xd8b890],
    [1.5, 0.3, 0.4, 0xeeddc4],
    [1.75, 1.05, -0.4, 0xffffff],
  ]) {
    bale(k, x, -0.02, z, { r: 0.35, h: 0.85, turn, tint });
    k.stop(x, z, 0.38);
  }
  screen(k);
  k.solid(rod([1.25, 1.33, 0.7], [1.25, 1.36, 1.06], 0.014, 6), { layer: 'log' });
  saddle(k, 2.4, 0.03, 1.9, { turn: 0.6 });
  carpetRoll(k, -1.9, 0, 1.9, { len: 1.4, turn: 1.3 });
  jar(k, 1.3, 0, 1.75, { h: 0.36, kind: 1 });
  const { x, z } = SHELTER.seat;
  folded(k, x, 0, z, { w: 0.7, d: 0.6, h: 0.16, style: { ...STYLES.felt, tint: 0x8c7a62 } });
}

/** A felt on three poles, held down with ropes; the wind fills it. */
function screen(k) {
  const WIDE = 2.5,
    HIGH = 1.25;
  for (const x of [-WIDE / 2, 0, WIDE / 2]) {
    k.solid(pole(0.03, 0.022, HIGH + 0.12, 7), { layer: 'log', tint: 0xb8a48a }, x, -0.05, 0.62, [0.14, 0, 0]);
    k.solid(rod([x, HIGH, 0.8], [x * 1.1, 0, -0.35], 0.007, 4), STYLES.rope);
  }
  const felt = (u, v) => [
    (u - 0.5) * WIDE,
    HIGH * (1 - v) + 0.01 - 0.05 * Math.sin(u * Math.PI * 2) ** 2 * (1 - v),
    0.8 - v * 0.18 + 0.16 * Math.abs(Math.sin(u * Math.PI * 2)) * Math.sin(v * Math.PI),
  ];
  k.cloth(sheet(felt, 28, 10, WIDE, HIGH), { ...STYLES.felt, tint: 0xb3a184 });
  const hem = Array.from({ length: 25 }, (_, i) => felt(i / 24, 0));
  k.solid(tube(hem, 0.014, 5), STYLES.rope);
}
