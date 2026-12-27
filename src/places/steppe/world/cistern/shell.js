import { clamp01 } from '../../../../world/landscape/noise.js';
import { BED, DOOR, HALF, OUT, R, SPRING, archY } from './plan.js';

/** One turn of brickwork between two circles. */
const turn = (b, from, to, info, around = 72) => b.lathe([from, to], around, { info });

/** Drum and dome. The shell is laid in five rings that step back, as on the cisterns that still stand. */
export function outside(b) {
  const open = [0.85, 0, 0, 1],
    full = [1, 0, 0, 1];
  const foot = OUT + 0.12;
  turn(b, [foot, -0.3], [foot, 0.35], open);
  turn(b, [foot, 0.35], [OUT, 0.42], full);
  turn(b, [OUT, 0.42], [OUT, SPRING], full);
  turn(b, [OUT, SPRING], [OUT - 0.26, SPRING + 0.02], full);
  const RINGS = 6,
    rise = 5.7,
    at = (k) => {
      const a = k * 1.46;
      return [(OUT - 0.26) * Math.cos(a) ** 0.92, SPRING + rise * Math.sin(a) ** 1.04];
    };
  for (let i = 0; i < RINGS; i++) {
    const back = 0.13 * i,
      pts = [0, 0.33, 0.67, 1].map((t) => {
        const [r, y] = at((i + t) / RINGS);
        return [Math.max(0.95, r - back), y];
      });
    b.lathe(pts, 72, { info: full });
    const [r, y] = pts[3];
    if (r > 1.1) turn(b, [r, y], [r - 0.13, y + 0.012], [0.8, 0, 0, 1]);
  }
  // a low collar round the opening in the crown
  const top = at(1)[1];
  turn(b, [1.02, top - 0.35], [1.02, top + 0.34], full, 28);
  turn(b, [1.02, top + 0.34], [0.66, top + 0.36], full, 28);
  turn(b, [0.66, top + 0.36], [0.66, top - 0.5], [0.5, 0, 0, 0], 28);
}

/** Inside: a round wall going down into the water and the inner face of the dome. */
export function hall(b) {
  const N = 72,
    dim = (y) => [y < SPRING ? 0.16 : 0.22, clamp01((-y - 1.8) / 1.2), 0, 0];
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * 6.28319,
      a1 = ((i + 1) / N) * 6.28319,
      p = (a, y) => [Math.cos(a) * R, y, Math.sin(a) * R],
      low = (a) => (Math.cos(a) > 0 && Math.abs(Math.sin(a) * R) < HALF ? archY(DOOR, Math.sin(a) * R) : BED);
    const y0 = low(a0),
      y1 = low(a1);
    b.quad(p(a0, y0), p(a1, y1), p(a1, SPRING), p(a0, SPRING), [a0 * R, y0, a1 * R, SPRING], [dim(y0), dim(y1), dim(SPRING), dim(SPRING)]);
  }
  const pts = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * 1.44;
    pts.unshift([Math.max(0.66, R * Math.cos(a) ** 0.92), SPRING + 5.3 * Math.sin(a) ** 1.04]);
  }
  b.lathe(pts, 56, { info: [0.22, 0, 0, 0] });
}
