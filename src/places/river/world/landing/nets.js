import { ball, empty, pole, quad, rod, tube } from '../../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../../world/bazaar/kit/joinery.js';
import { lerp } from '../making/reed.js';

const THREAD = 0.0042,
  LINE = [0, 0, 0.01, 0, 0.01, 0.1, 0, 0.1];
const FLOAT = { layer: 'mat', tint: 0xf0dcac },
  SINKER = { layer: 'clay', tint: 0xb09c86 },
  CORD = { layer: 'wicker', tint: 0xdcc598 };

/** One thread of a net as a thin strip. */
const thread = (g, p, q) =>
  quad(g, [p[0] - THREAD, p[1], p[2]], [p[0] + THREAD, p[1], p[2]], [q[0] + THREAD, q[1], q[2]], [q[0] - THREAD, q[1], q[2]], LINE);

/** Crossed threads on a surface at(u, v), n by m meshes. */
function meshes(at, n, m) {
  const g = empty(),
    knot = (u, v) => at(u / n, v / m);
  for (let v = 0; v < m; v++) {
    for (let u = v % 2; u < n; u += 2) {
      thread(g, knot(u + 1, v + 1), knot(u, v));
      if (u > 0) thread(g, knot(u - 1, v + 1), knot(u, v));
    }
  }
  return g;
}

/** A net hung up to dry between poles, sagging, with stone sinkers and reed floats. */
export function netRack(k, { poles = 4, gap = 2.3, high = 1.95 } = {}) {
  const x0 = -((poles - 1) * gap) / 2,
    { rnd } = k;
  for (let i = 0; i < poles; i++) {
    const x = x0 + i * gap,
      lean = [rnd.around(0, 0.05), 0, rnd.around(0, 0.05)];
    k.solid(pole(0.045, 0.034, high + 0.35, 7, 0.08, i), { layer: 'log', shift: shift(k) }, x, -0.25, 0, lean);
    k.collideCircle(x, 0, 0.12);
  }
  for (let i = 0; i < poles - 1; i++) {
    const a = x0 + i * gap,
      sag = rnd.range(0.14, 0.3),
      long = rnd.range(1.1, 1.55);
    const at = (u, v) => [
      a + gap * u,
      high - 4 * sag * u * (1 - u) - v * long * (0.82 + 0.2 * Math.sin(u * 7 + i)),
      0.1 * Math.sin(u * 8 + i * 2) * v + 0.05 * Math.sin(v * 5 + u * 13),
    ];
    k.solid(
      tube(
        Array.from({ length: 9 }, (_, j) => at(j / 8, 0)),
        0.011,
        6,
      ),
      CORD,
    );
    k.cloth(meshes(at, 34, 20), { layer: 'sack', tint: 0xc4a274, sway: (_x, y) => 0.35 * Math.max(0, high - y) });
    for (let j = 0; j <= 8; j++) {
      const [x, y, z] = at(j / 8, 1);
      k.solid(ball(0.026, 0.02, 9, 6), SINKER, x, y - 0.03, z);
    }
    for (let j = 1; j < 6; j++) {
      const [x, y, z] = at(j / 6, 0);
      k.solid(rod([x - 0.05, y + 0.02, z], [x + 0.05, y + 0.02, z], 0.02, 8), FLOAT);
    }
  }
}

/** A net thrown down in folds, with its floats on top. */
export function netHeap(k, r = 0.55) {
  const wave = (a, q) => 0.05 * Math.sin(a * 5 + q * 9) + 0.03 * Math.sin(a * 11);
  const at = (u, v) => {
    const a = u * Math.PI * 2,
      q = v * r * (1 + 0.16 * Math.sin(a * 3 + 1));
    return [Math.cos(a) * q, 0.015 + (0.26 + wave(a, v)) * (1 - v) ** 0.8 * (1 + 0.3 * Math.sin(a * 2)), Math.sin(a) * q];
  };
  for (const size of [1, 0.9, 0.78]) {
    k.cloth(meshes(at, 54, 16), { layer: 'sack', tint: k.rnd.pick([0xc4a274, 0xb08e62]) }, 0, 0, 0, size * 4, [size, size, size]);
  }
  for (let i = 0; i < 16; i++) {
    const [x, y, z] = at(k.rnd.next(), k.rnd.range(0.2, 1)),
      a = k.rnd.next() * 3;
    const dx = Math.cos(a) * 0.05,
      dz = Math.sin(a) * 0.05;
    k.solid(rod([x - dx, y + 0.02, z - dz], [x + dx, y + 0.02, z + dz], 0.02, 8), FLOAT);
  }
}

/** A long net standing in shallow water between two fishermen: a curve of floats and the wet meshes below them. */
export function seine(k, from, to, belly) {
  const N = 60,
    HELD = 9;
  const line = (t) => [0, 1].map((i) => lerp(from[i], to[i], t) + belly[i] * 4 * t * (1 - t));
  const high = (t) => 0.02 + 0.78 * Math.max(0, 1 - Math.min(t, 1 - t) * 9) ** 1.5;
  const at = (t, up = 0) => {
    const [x, z] = line(t);
    return [x, high(t) + up, z];
  };
  k.solid(
    tube(
      Array.from({ length: N + 1 }, (_, i) => at(i / N)),
      0.012,
      5,
    ),
    CORD,
  );
  for (let i = 4; i < N - 3; i += 2) k.solid(rod(at(i / N, 0.012), at((i + 0.5) / N, 0.012), 0.03, 8), FLOAT);
  // the men lift the net out of the water at both ends
  for (const start of [0, N - HELD]) {
    const held = (u, v) => {
      const t = (start + u * HELD) / N,
        [x, z] = line(t);
      return [x, high(t) * (1 - v), z];
    };
    k.cloth(meshes(held, 18, 12), { layer: 'sack', tint: 0xa08a64 });
  }
}
