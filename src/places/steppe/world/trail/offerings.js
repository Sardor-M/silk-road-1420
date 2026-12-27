import { ball, lathe, pole, sheet, tube } from '../../../../world/bazaar/kit/shapes.js';
import { bowl, bread } from '../../../../world/bazaar/goods/pieces.js';
import { STYLES } from '../../../../surfaces/styles.js';
import { LAYOUT } from '../../layout.js';

const { cairn } = LAYOUT;
/** Height of the flat stone on which gifts are laid, and where it lies before the heap. */
export const ALTAR = { x: cairn.x - 0.62, z: cairn.z, y: 0.34 };
const CLOTHS = [0xa83426, 0xe6dcc4, 0x3c5c74, 0xd8a23c, 0xe9e2d2, 0x7a2c40, 0x4c6a4a];

/** What people left at the cairn: rags on a pole, a camel bell, beads, coins, bread and butter for the spirits of the road. */
export function buildOfferings(site) {
  const k = site.kit('cairn', cairn.x, cairn.z, -Math.PI / 2, 'cairn');
  k.solid(pole(0.045, 0.026, 3.3, 9), { layer: 'log', tint: 0xb8a48a }, -0.1, 0, -0.08);
  rags(k);
  belt(k);
  gifts(k.within(0, ALTAR.y, 0.62));
}

function rags(k) {
  for (let i = 0; i < 34; i++) {
    const y = 1.25 + (i / 34) * 1.95 + k.rnd.around(0, 0.03),
      long = k.rnd.range(0.22, 0.62),
      wide = k.rnd.range(0.025, 0.075),
      turn = i * 2.4;
    const strip = (u, v) => {
      const out = 0.05 + v * long * 0.45;
      return [out, y - v * long * 0.86 + 0.02 * Math.sin(v * 6 + i), (u - 0.5) * wide * (1 + 0.4 * Math.sin(v * 5 + i))];
    };
    const worn = { layer: 'cloth', tint: k.rnd.pick(CLOTHS), shift: [k.rnd.next(), k.rnd.next()] };
    k.cloth(sheet(strip, 1, 7, wide, long), { ...worn, sway: (x) => Math.max(0, x) * 2.6 }, -0.1, 0, -0.08, turn);
    const knot = Array.from({ length: 7 }, (_, q) => [Math.sin(q) * 0.043, y + 0.006 * q - 0.02, Math.cos(q) * 0.043]);
    k.detail(tube(knot, wide * 0.16 + 0.004, 5), worn, -0.1, 0, -0.08, turn);
  }
}

/** A string of blue beads and knuckle bones, laid round the heap. */
function belt(k) {
  const at = (i) => {
    const a = -1.1 + (i / 30) * 2.4;
    return [Math.sin(a) * 0.63, 0.66 + 0.07 * Math.sin(a * 3), Math.cos(a) * 0.44];
  };
  k.detail(
    tube(
      Array.from({ length: 31 }, (_, i) => at(i)),
      0.0035,
      4,
    ),
    STYLES.rope,
  );
  for (let i = 0; i < 31; i++) {
    const bone = i % 5 === 2;
    k.detail(
      ball(bone ? 0.019 : 0.013, bone ? 0.014 : 0.012, 9, 6),
      { layer: 'clay', tint: bone ? 0xe4d6b8 : 0x2f6f8c, rough: bone ? 1 : 0.35 },
      ...at(i),
    );
  }
}

function gifts(k) {
  bread(k, -0.22, 0.004, -0.05, { r: 0.1, turn: 0.4 });
  bowl(k, 0.24, 0, -0.07, { r: 0.075, h: 0.045, style: { layer: 'planks', tint: 0x9c6238, rough: 0.8 } });
  k.detail(ball(0.045, 0.02, 12, 6, { wobble: 0.15, seed: 2 }), { layer: 'clay', tint: 0xf0dca0, rough: 0.55 }, 0.24, 0.014, -0.07);
  const coin = lathe(
    [
      [0, 0],
      [0.0115, 0],
      [0.012, 0.0008],
      [0.0115, 0.0016],
      [0, 0.0015],
    ],
    18,
  );
  for (const [x, z, y] of [
    [0.05, 0.1, 0],
    [0.066, 0.108, 0.0016],
    [-0.03, 0.13, 0],
    [0.13, 0.12, 0],
    [0.02, 0.155, 0],
  ]) {
    k.detail(coin, { ...STYLES.brass, tint: 0xb89a70 }, x, y + 0.002, z);
  }
}
