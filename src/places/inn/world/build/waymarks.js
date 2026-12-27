import { ball } from '../../../../world/bazaar/kit/shapes.js';
import { STYLES } from '../../../../surfaces/styles.js';
import { WAYMARKS } from '../camps.js';
import { sheet, tube } from './parts.js';

const TAU = Math.PI * 2;
const RAGS = [0xc8483a, 0xe8dcc4, 0x3a5a9a, 0xd8a83a, 0x4a7a5a];

/** Heap of stones with a pole. Whoever passes adds a stone or a strip of cloth, and in fog it shows the way. */
function cairn(k, { x, z, size }) {
  const m = k.within(x, 0, z, k.rnd.next() * 6);
  for (let ring = 0; ring < 5; ring++) {
    const r = (0.62 - ring * 0.14) * size,
      n = Math.max(1, Math.round((r * TAU) / (0.24 * size)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + ring,
        s = k.rnd.range(0.12, 0.19) * size;
      const shape = ball(s, s * k.rnd.range(0.55, 0.8), 12, 8, { wobble: 0.2, seed: k.rnd.range(0, 60) });
      const look = {
        layer: 'ground',
        tint: k.rnd.pick([0xd8c8b0, 0xb8a890, 0xc8b8a4]),
        rough: 1.1,
        shift: [k.rnd.next(), k.rnd.next()],
      };
      m.solid(shape, look, Math.sin(a) * r, ring * 0.16 * size - 0.03, Math.cos(a) * r, a);
    }
  }
  const top = 2.3 * size,
    lean = 0.16;
  m.solid(
    tube(
      [
        [0, 0, 0],
        [lean * 0.4, top * 0.55, 0.03],
        [lean, top, 0],
      ],
      0.028,
      8,
    ),
    { layer: 'log', tint: 0xb8a890 },
  );
  for (let i = 0; i < 9; i++) {
    const y = top * (0.62 + 0.04 * i),
      long = k.rnd.range(0.22, 0.5),
      a = k.rnd.next() * TAU,
      wide = k.rnd.range(0.03, 0.06);
    const strip = (u, v) => [
      Math.sin(a) * (0.03 + 0.12 * v) + (u - 0.5) * wide,
      -v * long,
      Math.cos(a) * (0.03 + 0.12 * v) + 0.02 * Math.sin(v * 7 + i),
    ];
    const cloth = { layer: 'cloth', tint: RAGS[i % RAGS.length], sway: (px, py) => (-py / long) * 0.09 };
    m.cloth(sheet(strip, 2, 7, wide, long), cloth, (lean * y) / top, y, 0);
    m.detail(
      tube(
        [
          [-0.034, 0, 0],
          [0, 0.012, 0.034],
          [0.034, 0, 0],
          [0, -0.012, -0.034],
          [-0.034, 0, 0],
        ],
        0.008,
        5,
      ),
      STYLES.rope,
      (lean * y) / top,
      y,
      0,
    );
  }
  m.collideCircle(0, 0, 0.75 * size);
}

export function waymarks(k) {
  for (const plan of WAYMARKS) cairn(k, plan);
}
