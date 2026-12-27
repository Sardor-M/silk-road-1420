import { box, lathe, mudBox, rod, tube } from '../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../world/bazaar/kit/joinery.js';
import { jar } from '../../../world/bazaar/goods/pieces.js';
import { row } from './plots.js';
import { EARTH } from './parts.js';
import { trellis } from './yardthings.js';
import { LANE, DITCHES, beside } from '../layout.js';

const LEFT = beside(LANE.points, -LANE.half),
  RIGHT = beside(LANE.points, LANE.half);

/** What stands on each side of each straight stretch of the lane, in riding order. */
const SIDES = [
  {
    left: ['gate', 'house', 'bakery', 'upper', 'gate', 'house'],
    right: ['house', 'gate', 'house', 'yard', 'gate', 'house'],
  },
  { left: ['house', 'gate', 'yard', 'house'], right: ['gate', 'upper', 'house', 'gate'] },
  { left: ['gate', 'house', 'gate'], right: ['yard', 'gate', 'house'] },
  { left: ['house', 'gate'], right: ['gate', 'house'] },
];

export function buildLane(site) {
  SIDES.forEach(({ left, right }, i) => {
    const chunk = `lane-${Math.min(i, 2)}`;
    row(site, chunk + (i ? '' : 'l'), LEFT[i], LEFT[i + 1], left, `l${i}`);
    row(site, chunk + (i ? '' : 'r'), RIGHT[i + 1], RIGHT[i], [...right].reverse(), `r${i}`, { wet: i < 3 });
  });
  // the wall behind the first camel
  row(site, 'lane-0l', [212, 88.6], [199.5, 88.6], ['gate'], 'behind', { widths: [12, 13] });
  // round shoulders where the walls turn
  for (const line of [LEFT, RIGHT])
    for (let i = 1; i < 4; i++) {
      const [x, z] = line[i],
        out = line === LEFT ? -1 : 1,
        [cx, cz] = LANE.points[i],
        l = Math.hypot(x - cx, z - cz),
        k = site.kit(`lane-${Math.min(i, 2)}`, x + ((x - cx) / l) * 0.6, z + ((z - cz) / l) * 0.6, 0, `corner${i}${out}`);
      k.solid(
        lathe(
          [
            [1.0, -0.3],
            [0.98, 0.5],
            [0.88, 1.6],
            [0.82, 2.9],
            [0.7, 3.25],
            [0.35, 3.42],
            [0, 3.46],
          ],
          16,
          { wobble: 0.07 },
        ),
        { layer: 'mud', tint: k.rnd.pick(EARTH), warp: 0.05, shift: shift(k) },
        0,
        0,
        0,
      );
      k.collideCircle(0, 0, 0.95);
    }
  arbour(site, 200.4, 32.2, -2.62, 7.5);
  culvert(site);
}

/** Poles from wall to wall with a grape vine over them, so that the lane passes under leaves. */
function arbour(site, x, z, heading, long) {
  const k = site.kit('lane-1', x, z, heading, 'arbour'),
    W = LANE.half,
    H = 3.75,
    wood = { layer: 'log', tint: 0xd8c8b0 };
  for (const s of [-1, 1]) {
    k.solid(rod([s * (W - 0.05), H, -long / 2 - 0.4], [s * (W - 0.05), H + 0.05, long / 2 + 0.4], 0.07, 7), wood);
    for (const q of [-1, 0, 1]) k.solid(rod([s * (W + 0.05), 0, q * long * 0.46], [s * (W - 0.05), H, q * long * 0.46], 0.075, 7), wood);
  }
  for (let i = 0; i <= 9; i++)
    k.solid(
      tube(
        [
          [-W - 0.5, H + 0.08, (i / 9 - 0.5) * long],
          [0, H + 0.16, (i / 9 - 0.5) * long + k.rnd.around(0, 0.12)],
          [W + 0.5, H + 0.08, (i / 9 - 0.5) * long],
        ],
        0.042,
        6,
      ),
      wood,
    );
  for (let i = 0; i < 4; i++)
    k.solid(rod([(i - 1.5) * 1.6, H + 0.2, -long / 2 - 0.2], [(i - 1.5) * 1.6 + 0.2, H + 0.22, long / 2 + 0.2], 0.022, 5), wood);
  trellis(k, {
    x0: -W - 0.4,
    x1: W + 0.4,
    z0: -long / 2,
    z1: long / 2,
    y: H + 0.24,
    stems: [
      [-W + 0.1, -0.4 * long],
      [-W + 0.1, 0.42 * long],
      [W - 0.1, -0.2 * long],
      [W - 0.1, 0.3 * long],
    ],
  });
}

/** Where the lane's ditch goes under the market, and a place to draw water. */
function culvert(site) {
  const [x, z] = DITCHES[0].at(-1),
    k = site.kit('lane-2', x, z, Math.PI / 2, 'culvert');
  k.solid(mudBox(1.9, 0.42, 1.1, 0.5, false), { layer: 'ground', tint: 0xe4d8c4, warp: 0.05, shift: shift(k) }, 0, -0.2, -0.4);
  k.solid(box(0.7, 0.34, 0.06, { bevel: 0 }), { layer: 'clay', tint: 0x120d0a, rough: 1.8 }, 0, -0.32, 0.17);
  jar(k, 0.65, 0.2, -0.45, { h: 0.55, kind: 1 });
  jar(k, -0.6, 0.2, -0.5, { h: 0.42, kind: 0 });
  k.collideBox(0, -0.3, 1.9, 1.4);
}

/** The rider cannot walk along a ditch. */
export function ditchColliders() {
  const out = [];
  for (const line of DITCHES)
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1],
        [bx, bz] = line[i];
      out.push({
        type: 'box',
        x: (ax + bx) / 2,
        z: (az + bz) / 2,
        w: 0.7,
        d: Math.hypot(bx - ax, bz - az),
        rot: Math.atan2(bx - ax, bz - az),
      });
    }
  return out;
}
