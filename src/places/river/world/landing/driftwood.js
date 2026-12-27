import { rod, tube } from '../../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../../world/bazaar/kit/joinery.js';

/** x, z, heading, length: whole trees that floods have carried down and left on the bars. */
export const STRANDED = [
  [-141, -39, 2.5, 5.2],
  [-97, -36, 0.4, 3.8],
  [-116, 14, 2.9, 6.4],
  [-178, -14, 1.2, 4.6],
  [-226, 24, 2.6, 6],
  [-161, 58, 0.2, 5.4],
  [-127, -63.5, 1.9, 3.4],
  [-163, -107, 0.7, 3.6],
  [-133, -126.5, 1.4, 4.2],
  [-146, -137.5, 2.7, 4.8],
  [-182, -170, 0.5, 4.4],
  [-66, -104, 2.2, 2.8],
];
const BLEACHED = { layer: 'log', tint: 0xd6cdbd };

/** A tree without bark, half sunk in the sand: its trunk along z, the torn roots at the near end, stumps of its branches. */
export function driftwood(k, long) {
  const { rnd } = k,
    thick = 0.035 * long + 0.05,
    bend = rnd.around(0, 0.05 * long),
    wood = () => ({ ...BLEACHED, shift: shift(k) });
  const trunk = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    return [bend * Math.sin(t * 3.1), thick * 0.45 + 0.05 * Math.sin(t * 5), (t - 0.5) * long];
  });
  k.solid(
    tube(trunk, (t) => thick * (1.15 - 0.75 * t), 10),
    wood(),
  );
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.28 + rnd.around(0, 0.3),
      reach = thick * rnd.range(2, 3.6),
      z = -long / 2;
    const up = Math.max(-0.1, thick * 0.5 + Math.sin(a) * reach);
    const middle = [Math.cos(a) * reach * 0.55, (up + thick * 0.5) / 2, z - 0.08],
      tip = [Math.cos(a) * reach, up, z - rnd.range(0, 0.25)];
    k.solid(
      tube([[0, thick * 0.5, z + 0.12], middle, tip], (t) => thick * (0.42 - 0.34 * t), 6),
      wood(),
    );
  }
  for (const t of [0.45, 0.62, 0.8]) {
    const side = rnd.next() < 0.5 ? -1 : 1,
      reach = long * rnd.range(0.08, 0.2),
      z = (t - 0.5) * long;
    k.solid(rod([0, thick * 0.6, z], [side * reach, thick * rnd.range(0.6, 3.2), z + reach * 0.8], thick * 0.24, 6), wood());
  }
  k.collideBox(0, 0, thick * 2, long * 0.9);
}
