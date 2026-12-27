import { clamp01, random } from '../../../../world/landscape/noise.js';
import { BED, HALF, LEDGE, PORTAL, R, STEP, TREADS, sink } from './plan.js';

export function stairs(b) {
  const N = TREADS,
    rise = -LEDGE.y / N,
    run = (STEP.to - STEP.from) / N,
    r = random(5);
  for (let i = 0; i < N; i++) {
    const x1 = STEP.to - i * run,
      x0 = x1 - run,
      y = -rise * (i + 1) + rise,
      cover = x0 < PORTAL.recess ? 0.13 + 0.17 * clamp01((x0 - R) / (PORTAL.recess - R)) : x0 < PORTAL.front ? 0.5 : 1,
      ao = cover * sink(y),
      damp = clamp01((-y - 2.0) / 1.2);
    // worn hollow in the middle
    const parts = 5,
      dip = Array.from({ length: parts + 1 }, (_, k) => -0.045 * Math.cos((k / parts - 0.5) * 3) ** 2 + r.range(-0.004, 0.004));
    for (let k = 0; k < parts; k++) {
      const z0 = -HALF + (STEP.width * k) / parts,
        z1 = z0 + STEP.width / parts,
        c = dip[k],
        a = dip[k + 1];
      b.quad(
        [x0 - 0.02, y + a * 0.4, z1],
        [x1, y + a, z1],
        [x1, y + c, z0],
        [x0 - 0.02, y + c * 0.4, z0],
        [x0, z1, x1, z0],
        [ao, damp, 1, 0.9],
      );
      b.quad([x1, y - rise, z1], [x1, y - rise, z0], [x1, y + c, z0], [x1, y + a, z1], [z1, y - rise, z0, y], [ao * 0.65, damp, 0, 0.6]);
    }
  }
  b.quad(
    [LEDGE.from, LEDGE.y, HALF],
    [STEP.from, LEDGE.y, HALF],
    [STEP.from, LEDGE.y, -HALF],
    [LEDGE.from, LEDGE.y, -HALF],
    [0, 0, 1.5, 2.6],
    [0.1, 1, 1, 0],
  );
  b.quad(
    [LEDGE.from, BED, HALF],
    [LEDGE.from, BED, -HALF],
    [LEDGE.from, LEDGE.y, -HALF],
    [LEDGE.from, LEDGE.y, HALF],
    [0, 0, 2.6, 1.2],
    [0.1, 1, 0, 0],
  );
  // side walls of the open cutting, and a low parapet with a rounded top so that nothing falls in
  const X0 = PORTAL.front,
    X1 = STEP.to,
    light = (y) => [0.35 + 0.65 * sink(y), y < -2.6 ? 1 : 0, 0, 0.6],
    w = 0.42,
    h = 0.46;
  for (const s of [1, -1]) {
    const z = HALF * s,
      o = (HALF + w) * s;
    const inner = [
      [X0, BED],
      [X1, BED],
      [X1, h],
      [X0, h],
    ].map(([x, y]) => [x, y, z]);
    if (s > 0) {
      const [d, c, q, a] = inner;
      b.quad(c, d, a, q, [X1, BED, X0, h], [light(BED), light(BED), light(h), light(h)]);
    } else b.quad(...inner, [X0, BED, X1, h], [light(BED), light(BED), light(h), light(h)]);
    const [za, zb] = s > 0 ? [z, o] : [o, z];
    b.box(X0, -0.3, za, X1 + 0.3, h, zb, { face: (u, v) => [0, 0, u, v], info: [0.95, 0, 0, 1] });
    b.box(X0, h, za - 0.04, X1 + 0.34, h + 0.09, zb + 0.04, { face: (u, v) => [0, 0, u, v], info: [1, 0, 1, 1], bottom: true });
  }
}
