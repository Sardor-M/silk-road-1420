import { box, rod, tube } from '../../../../world/bazaar/kit/shapes.js';
import { plank } from '../../../../world/bazaar/kit/joinery.js';
import { GAP, TENT, onRoof, onWall } from './shape.js';

const RED = 0xb0452c,
  PALE = 0xd8a878;
const LATHS = 46,
  POLES = 54,
  LEAN = 0.105;

/** The wooden skeleton: folding lattice, bent roof poles, and the crown ring that holds them. */
export function buildFrame(k) {
  lattice(k);
  poles(k);
  crown(k);
  doorway(k);
}

function lattice(k) {
  const style = { layer: 'planks', tint: RED, rough: 0.85 },
    high = TENT.wall + 0.06;
  for (const way of [1, -1]) {
    for (let i = -Math.ceil(LEAN * LATHS); i < LATHS * (1 + LEAN); i++) {
      const from = (i + 0.5) / LATHS,
        to = from + way * LEAN;
      const cut = (edge) => (edge - from) / (to - from);
      const [first, last] = [cut(0), cut(1)].sort((a, b) => a - b),
        a = Math.max(0, first),
        b = Math.min(1, last);
      if (b - a < 0.04) continue;
      const at = (t) => onWall(from + (to - from) * t, t * high, -0.012 + way * 0.009);
      k.solid(tube([at(a), at((a + b) / 2), at(b)], 0.0115, 4), { ...style, shift: [k.rnd.next(), k.rnd.next()] });
    }
  }
  // leather knots where the laths cross
  for (let i = 1; i < LATHS; i += 2) {
    for (const y of [0.42, 0.93, 1.44])
      k.detail(box(0.028, 0.028, 0.012), { layer: 'clay', tint: 0x4a2a1a }, ...onWall(i / LATHS, y, -0.034));
  }
}

function poles(k) {
  for (let i = 0; i < POLES; i++) {
    const angle = ((i + 0.5) / POLES) * Math.PI * 2,
      points = [0, 0.06, 0.14, 0.3, 0.6, 1].map((t) => onRoof(angle, t, -0.03));
    points[0][1] -= 0.1;
    k.solid(
      tube(points, (t) => 0.018 - 0.004 * t, 5),
      { layer: 'planks', tint: RED, shift: [k.rnd.next(), 0] },
    );
  }
}

function crown(k) {
  const { crown: r, top } = TENT,
    ring = (radius, y) =>
      Array.from({ length: 33 }, (_, i) => {
        const a = (i / 32) * Math.PI * 2;
        return [Math.sin(a) * radius, y, Math.cos(a) * radius];
      });
  k.solid(tube(ring(r, top), 0.042, 8), { layer: 'log', tint: PALE });
  k.solid(tube(ring(r - 0.02, top + 0.07), 0.02, 6), { layer: 'log', tint: RED });
  // two bundles of thin bows cross over the opening
  for (const turn of [0, Math.PI / 2]) {
    for (const aside of [-0.15, 0, 0.15]) {
      const half = Math.sqrt(r * r - aside * aside),
        bow = Array.from({ length: 11 }, (_, i) => {
          const t = i / 5 - 1,
            u = t * half,
            y = top + 0.05 + 0.2 * (1 - t * t);
          return turn ? [u, y, aside] : [aside, y + 0.02, u];
        });
      k.solid(tube(bow, 0.013, 5), { layer: 'log', tint: PALE });
    }
  }
}

function doorway(k) {
  const { half, high } = TENT.door,
    z = Math.cos(GAP) * TENT.radius + 0.04,
    carved = { layer: 'carved', tint: 0xc88a5c };
  for (const side of [-1, 1]) {
    k.solid(box(0.11, high + 0.08, 0.1), { ...carved, shift: [k.rnd.next(), 0] }, side * (half + 0.055), 0, z);
    // the leaves stand open against the wall outside, held by a cord
    k.solid(box(half - 0.02, high - 0.16, 0.035), { ...carved, tint: 0xb06a44 }, side * (half + 0.36), 0.12, z + 0.2, side * -0.5);
    k.detail(rod([side * (half + 0.1), 0.9, z + 0.06], [side * (half + 0.62), 0.94, z + 0.3], 0.007, 4), { layer: 'wicker' });
  }
  k.solid(box(half * 2 + 0.34, 0.12, 0.13), { ...carved, tint: 0xd09468 }, 0, high + 0.06, z);
  plank(k, half * 2 + 0.2, 0.07, 0.16, 0, 0, z, { tint: 0xc09a74 });
}
