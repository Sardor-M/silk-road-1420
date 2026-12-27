import { Frame, SOUTH } from '../kit/builder.js';
import { archPath, box2 } from '../kit/arch.js';
import { panelUV, rect, reveal, strip, wall } from '../kit/walls.js';
import { archedWindow, room } from '../kit/niches.js';
import { CELL as C, COURT, FLOOR } from '../plan.js';

const DOOR = { half: 0.56, high: 2.05 };

/** True for the one cell of the court whose door stands open. */
export const isOpenCell = (f, arch) => f.n === SOUTH && arch.base === FLOOR && Math.abs(f.at(arch.x, 0)[2] - C.z) < 0.5;

/** The end of the porch before the open cell: a wall with the doorway, its frame, and the lattice above. */
export function openDoor(b, f, x, n) {
  const { half, high } = DOOR,
    y = FLOOR,
    jamb = 0.13;
  strip(
    b,
    'wood_carved',
    f,
    [
      [x - half, y],
      [x - half, y + high],
      [x + half, y + high],
      [x + half, y],
    ],
    0,
    jamb,
    n,
    n + 0.1,
    {
      uvScale: 1,
    },
  );
  reveal(
    b,
    'plaster',
    f,
    [
      [x - half, y],
      [x - half, y + high],
      [x + half, y + high],
      [x + half, y],
    ],
    n,
    n - C.wall,
    {
      ao0: 0.6,
      ao1: 0.4,
    },
  );
  const base = y + high + jamb + 0.25;
  archedWindow(b, f, archPath({ x, base, half, spring: base + 0.64, apex: base + 1.25, steps: 8 }), n, 0.65);
}
export const doorHole = (x) => [box2(x - DOOR.half, FLOOR, x + DOOR.half, FLOOR + DOOR.high)];

/** The room itself: whitewashed, vaulted, with one door and a niche for books in either side wall. */
export function buildCell(b) {
  const f = new Frame([COURT.halfX, 0, C.z], SOUTH),
    { half, deep } = C,
    n = -C.porch - C.wall;
  const vault = { base: FLOOR, half, spring: FLOOR + 2.3, apex: FLOOR + 3.5, steps: 12 },
    path = archPath(vault);
  room(b, f, vault, deep, { n, ao1: 0.5, steps: 4, lining: 'plaster' });
  const inner = new Frame(
    f.at(0, 0, n),
    f.n.map((v) => -v),
  );
  wall(b, 'plaster', inner, path, doorHole(0), { ao: 0.55 });
  // both leaves stand open against the wall
  for (const s of [-1, 1]) {
    const hinge = inner.at(s * DOOR.half, 0, 0.06),
      leaf = new Frame(hinge, inner.dir(-s * 0.94, 0, 0.34));
    const x0 = s > 0 ? 0 : -DOOR.half,
      x1 = x0 + DOOR.half,
      uv = panelUV(s > 0 ? x0 : x0 - DOOR.half, FLOOR, s > 0 ? x1 + DOOR.half : x1, FLOOR + DOOR.high);
    rect(b, 'door', leaf, x0, FLOOR + 0.02, x1, FLOOR + DOOR.high, { ao: 0.7, uv });
    rect(
      b,
      'door',
      new Frame(
        hinge,
        leaf.n.map((v) => -v),
      ),
      -x1,
      FLOOR + 0.02,
      -x0,
      FLOOR + DOOR.high,
      {
        n: 0.05,
        ao: 0.6,
        uv: (x, y) => uv(-x, y),
      },
    );
  }
}
