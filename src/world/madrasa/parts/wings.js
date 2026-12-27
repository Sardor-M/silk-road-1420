import { EAST, Frame } from '../kit/builder.js';
import { archPath, box2 } from '../kit/arch.js';
import { band, frame, panelUV, rect, slab, strip, wall } from '../kit/walls.js';
import { archedWindow, doorway, panelBay, room } from '../kit/niches.js';
import { PORTAL, WING as W } from '../plan.js';

const STRAP = 0.55,
  COLUMNS = 4,
  DOOR = 1,
  X0 = PORTAL.half + 0.02,
  X1 = 25.95; // the minaret covers the rest
const ROW = (12.7 - W.dado - 0.1 - STRAP) / 2,
  ROWS = [W.dado + 0.1, W.dado + 0.1 + ROW, 12.7 - STRAP];

/** The low walls between the portal and the corner minarets: four bays, two rows, one side door. */
export function buildWings(b) {
  for (const s of [-1, 1]) {
    const f = new Frame([0, 0, W.z], EAST),
      at = (x) => s * x,
      pitch = (X1 - X0 - STRAP) / COLUMNS,
      holes = [],
      jobs = [];
    for (let c = 0; c < COLUMNS; c++) {
      for (let r = 0; r < 2; r++) {
        const a = X0 + STRAP + pitch * c,
          e = a + pitch - STRAP,
          x0 = Math.min(at(a), at(e)),
          x1 = Math.max(at(a), at(e));
        const y0 = ROWS[r] + STRAP,
          y1 = ROWS[r + 1];
        if (c === DOOR && r === 0) {
          const door = { x: (x0 + x1) / 2, base: 0.45, half: 0.84, spring: 5.3, apex: 6.5, steps: 10 };
          holes.push(archPath(door));
          jobs.push(() => sideDoor(b, f, door, x0, x1, y1));
        } else {
          holes.push(box2(x0, y0, x1, y1));
          const panel = ['panel_star', 'panel_lozenge', 'panel_maze'][(c + r) % 3];
          jobs.push(() => panelBay(b, f, x0, y0, x1, y1, { panel, depth: 0.26, sink: 0.05 }));
        }
      }
    }
    const lo = Math.min(at(X0), at(W.outer)),
      hi = Math.max(at(X0), at(W.outer));
    wall(b, 'brick_plain', f, box2(lo, 0, hi, W.top), holes);
    jobs.forEach((job) => job());

    const a = Math.min(at(X0), at(X1)),
      c = Math.max(at(X0), at(X1));
    frame(b, 'strap_border', f, a, ROWS[0], c, ROWS[2] + STRAP, STRAP, 0, 0.07);
    band(b, 'strap_border', f, [a + STRAP, ROWS[1] + STRAP / 2], [c - STRAP, ROWS[1] + STRAP / 2], STRAP, 0, 0.07);
    for (let i = 1; i < COLUMNS; i++) {
      for (const r of [0, 1]) {
        const x = at(X0 + STRAP / 2 + pitch * i);
        band(b, 'strap_border', f, [x, ROWS[r] + STRAP], [x, ROWS[r + 1]], STRAP, 0, 0.07);
      }
    }
    slab(b, 'brick_plain', f, lo, W.top - 0.4, hi, W.top, 0, 0.14, { bevel: 0.05 });
    // marble foot, broken by the door
    const mid = at(X0 + STRAP + pitch * DOOR + (pitch - STRAP) / 2);
    for (const [p, q] of [
      [lo, mid - 0.98],
      [mid + 0.98, hi],
    ]) {
      slab(b, 'marble', f, p, 0, q, W.dado, 0, 0.13, { bevel: 0.05 });
      slab(b, 'marble', f, p, 0, q, 0.5, 0.1, 0.32, { bevel: 0.08 });
    }
    for (const [h, d] of [
      [0.15, 1.35],
      [0.3, 1.0],
      [0.45, 0.65],
    ])
      step(b, f, mid - 0.98, mid + 0.98, h, d);
  }
}

function step(b, f, x0, x1, y, depth) {
  rect(b, 'marble', f, x0, y - 0.15, x1, y, { n: depth });
  const s = b.sheet('marble');
  s.quad(
    ...[
      [x0, 0],
      [x1, 0],
      [x1, depth],
      [x0, depth],
    ].map(([x, n]) => s.add(f.at(x, y, n), [0, 1, 0], x, -n)),
  );
  for (const [x, d] of [
    [x0, -1],
    [x1, 1],
  ]) {
    s.quad(
      ...[
        [0, 0],
        [depth, 0],
        [depth, y],
        [0, y],
      ].map(([n, v]) => s.add(f.at(x, v, n), f.dir(d, 0, 0), n, v)),
    );
  }
}

/** Tall arched recess holding a carved door with a pierced window over it. */
function sideDoor(b, f, arch, x0, x1, top) {
  const path = archPath(arch),
    { x, half } = arch,
    low = arch.spring - 0.1;
  strip(b, 'marble', f, path, 0, 0.13, 0, 0.17, { bevel: 0.05, uvScale: 1 });
  const head = archPath({ ...arch, base: low, half: half + 0.11, apex: arch.apex + 0.12 });
  wall(b, 'spandrel_small', f, [...head, [x1, low], [x1, top], [x0, top], [x0, low]], [], {
    n: 0.025,
    uv: panelUV(x0, top - (x1 - x0) * 0.6, x1, top),
  });
  room(b, f, arch, 0.85, {
    ao1: 0.6,
    steps: 1,
    floor: 'marble',
    backMaterial: 'brick_plain',
    back: (n) => {
      doorway(b, f, x, arch.base, 1.15, 2.2, n, { ao: 0.7 });
      archedWindow(b, f, archPath({ x, base: 3.25, half: 0.58, spring: 4.95, apex: 5.8, steps: 8 }), n, 0.7);
      slab(b, 'wood_carved', f, x - 0.8, 2.95, x + 0.8, 3.12, n, n + 0.12);
    },
  });
}
