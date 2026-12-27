import { rod, sheet } from '../../../../world/bazaar/kit/shapes.js';
import { book } from '../../../../world/bazaar/goods/pieces.js';
import { STYLES } from '../../../../surfaces/styles.js';

const RAGS = [0xb8452e, 0xe8dcc4, 0x3a5f8a, 0xd2a040, 0xe8dcc4, 0x7a2a3a];

/** On the ledge: a felt to sit on, a book, and a pole where everybody who came up has tied a strip of cloth. */
export function buildLookout(k) {
  k.cloth(
    sheet((u, v) => [(u - 0.5) * 1.5, 0.03 + 0.008 * Math.sin(u * 12 + v * 6), (v - 0.5) * 0.8], 12, 8, 1.5, 0.8),
    STYLES.felt,
    0.2,
    0,
    0.55,
  );
  book(k, 0.85, 0.04, 0.62, { turn: 0.5, tint: 0x24304a });
  k.solid(rod([-1.35, -0.3, 1.45], [-1.28, 2.7, 1.5], 0.032, 7), { layer: 'log', tint: 0xf4e0c8 });
  for (let i = 0; i < 26; i++) {
    const y = 0.9 + 1.75 * k.rnd.next(),
      long = k.rnd.range(0.18, 0.45),
      turn = k.rnd.next() * 6.3,
      bend = k.rnd.range(0.02, 0.09);
    const strip = (u, v) => [0.03 + bend * Math.sin(v * 5) + v * 0.03, -v * long, (u - 0.5) * 0.045];
    k.cloth(sheet(strip, 1, 7, 0.045, long), { layer: 'cloth', tint: k.rnd.pick(RAGS), sway: (x, h) => -h * 1.6 }, -1.32, y, 1.48, turn);
  }
}
