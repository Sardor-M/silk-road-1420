import { ball, tube } from '../world/bazaar/kit/shapes.js';
import { STYLES } from './styles.js';

/** An iron ring in a wall for tying up animals, about `r` metres in radius. `k` is a Kit whose +z points out of the wall. */
export function tetherRing(k, x, y, z, { r = 0.075 } = {}) {
  const loop = (radius, tall, turn = 0) =>
    Array.from({ length: 17 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      return [Math.cos(a) * radius * Math.cos(turn), Math.sin(a) * tall, Math.cos(a) * radius * Math.sin(turn)];
    });
  k.detail(ball(0.032, 0.012, 10, 4), STYLES.iron, x, y, z, [Math.PI / 2, 0, 0]);
  k.detail(tube(loop(0.022, 0.022, Math.PI / 2), 0.007, 6), STYLES.iron, x, y, z + 0.018);
  k.detail(tube(loop(r, r), 0.0085, 7), STYLES.iron, x, y - r + 0.01, z + 0.03, [-0.16, 0, 0.05]);
}
