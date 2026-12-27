import { ball, sheet, tube, archCurve } from '../kit/shapes.js';
import { BRASS } from './metalware.js';

export function saddle(k, x, y, z, { turn = 0, tint } = {}) {
  tint ??= k.rnd.pick([0x6a2c18, 0x4a2a1c, 0x7a4420]);
  const m = k.within(x, y, z, turn),
    hide = { layer: 'clay', tint, rough: 0.75 },
    wood = { layer: 'planks', tint: k.rnd.pick([0xc84030, 0x2f7a70, 0xffd090]) };
  // seat: high at both ends, falling away over the horse's back
  const seat = (u, v) => {
    const a = (u - 0.5) * 2.5,
      l = (v - 0.5) * 0.52,
      rise = 0.1 * (Math.abs(v - 0.5) * 2) ** 3;
    return [Math.sin(a) * (0.2 + 0.05 * Math.sin(v * Math.PI)), 0.14 + Math.cos(a) * 0.12 + rise * Math.cos(a * 0.9), l];
  };
  m.cloth(
    sheet(
      (u, v) => {
        const p = seat(u, v);
        return [p[0] * 1.35, p[1] - 0.035 - Math.abs(u - 0.5) * 0.16, p[2] * 1.45];
      },
      14,
      6,
      0.8,
      0.8,
    ),
    { layer: k.rnd.pick(['stripes', 'ikat', 'carpetA']) },
  );
  m.cloth(sheet(seat, 14, 10, 0.8, 0.6), hide);
  for (const [e, h] of [
    [-0.27, 0.2],
    [0.27, 0.15],
  ]) {
    const arc = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 6 - 1;
      arc.push([t * 0.2, 0.12 + (0.13 + h) * archCurve(t) * 0.9, e * (1 + 0.12 * archCurve(t))]);
    }
    m.detail(tube(arc, 0.021, 7), wood);
  }
  for (const s of [-1, 1]) {
    m.detail(
      tube(
        [
          [s * 0.24, 0.12, 0.02],
          [s * 0.27, -0.06, 0.02],
          [s * 0.27, -0.2, 0.02],
        ],
        0.011,
        5,
      ),
      hide,
    );
    m.detail(
      tube(
        [
          [s * 0.27, -0.2, 0.02],
          [s * 0.27, -0.26, 0.08],
          [s * 0.27, -0.33, 0.08],
          [s * 0.27, -0.33, -0.04],
          [s * 0.27, -0.26, -0.04],
          [s * 0.27, -0.2, 0.02],
        ],
        0.008,
        5,
      ),
      BRASS,
    );
  }
}

/** Bridles, belts and ropes hanging from a peg. */
export function straps(k, x, y, z, { n = 4, h = 0.8, tint = 0x5a3018 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = k.rnd.around(0, 0.05),
      w = k.rnd.range(0.03, 0.08),
      l = h * k.rnd.range(0.7, 1);
    k.detail(
      tube(
        [
          [a, 0, 0],
          [a - w, -l * 0.4, 0.02],
          [a - w * 0.8, -l * 0.9, 0.01],
          [a, -l, 0],
          [a + w * 0.8, -l * 0.9, 0.01],
          [a + w, -l * 0.4, 0.02],
          [a, 0, 0],
        ],
        0.007,
        4,
      ),
      { layer: 'clay', tint: i % 3 ? tint : 0x8a2a1a, rough: 0.8 },
      x,
      y,
      z + i * 0.015,
    );
    k.detail(ball(0.014, 0.014, 6, 4), BRASS, x + a, y - l - 0.02, z + i * 0.015);
  }
}
