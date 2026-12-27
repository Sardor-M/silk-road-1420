import { Frame, NORTH, SOUTH, WEST } from '../kit/builder.js';
import { archPath, box2, offsetPath } from '../kit/arch.js';
import { band, frame, rect, reveal, slab, strip, wall, writing } from '../kit/walls.js';
import { starField } from '../kit/tiles.js';
import { archedWindow, doorway, halfVault } from '../kit/niches.js';
import { turned } from '../kit/turned.js';
import { box } from './portal.js';
import { BODY, COURT, PORTAL, WING } from '../plan.js';

const FOOT = 1.5,
  STRAP = 0.7,
  K = 1.25; // K: lozenges a little larger on the long walls

/** North and south walls: lozenge brickwork, two rows of windows, a portal at the middle. */
export function buildFlank(b, s) {
  const f = new Frame([s * BODY.half, 0, 0], s > 0 ? NORTH : SOUTH),
    U = (z) => (s > 0 ? -z : z),
    top = WING.top;
  const a = Math.min(U(WING.z), U(BODY.back)),
    c = Math.max(U(WING.z), U(BODY.back)),
    mid = U(COURT.z);
  const gate = { x: mid, base: 0, half: 3.5, spring: 8.4, apex: 12.6, steps: 16 },
    half = 5.6,
    tall = 16.2,
    out = 1.1;
  const windows = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      for (const y of [3.4, 7.9]) {
        windows.push({ x: mid + side * (half + 3.0 + i * 4.0), base: y, half: 0.55, spring: y + 1.35, apex: y + 2.1, steps: 6 });
      }
    }
  }
  // the wall stands in two lengths, one each side of the portal
  for (const [p, q, x0, x1] of [
    [a, mid - half + 0.1, a + 1.9, mid - half - 0.05],
    [mid + half - 0.1, c, mid + half + 0.05, c - 1.9],
  ]) {
    const own = windows.filter((w) => w.x > p && w.x < q),
      y1 = top - 0.45;
    wall(
      b,
      'brick_plain',
      f,
      box2(p, 0, q, top),
      own.map((w) => archPath(w)),
    );
    const wider = own.map((w) => archPath({ ...w, base: w.base - 0.1, half: w.half + 0.1, apex: w.apex + 0.12 }));
    wall(b, 'bannai_lozenge', f, box2(x0 + STRAP, FOOT + STRAP, x1 - STRAP, y1 - STRAP), wider, {
      n: 0.035,
      uv: (x, y) => [(x - mid) / K, (y - FOOT) / K],
    });
    frame(b, 'strap_border', f, x0, FOOT, x1, y1, STRAP, 0, 0.08);
  }
  slab(b, 'brick_plain', f, a, top - 0.4, c, top, 0, 0.14, { bevel: 0.05 });
  for (const [p, q] of [
    [a, mid - half],
    [mid + half, c],
  ])
    slab(b, 'marble', f, p, 0, q, FOOT, 0, 0.12, { bevel: 0.05 });
  for (const w of windows) {
    const path = archPath(w);
    reveal(b, 'brick_plain', f, path, 0, -0.3, { ao1: 0.6 });
    reveal(
      b,
      'marble',
      f,
      [
        [w.x + w.half, w.base],
        [w.x - w.half, w.base],
      ],
      0,
      -0.3,
    );
    archedWindow(b, f, path, -0.3, 0.6);
  }

  // side portal
  const p = f.moved(0, 0, out),
    path = archPath(gate),
    x0 = mid - half,
    x1 = mid + half;
  wall(b, 'brick_plain', p, box2(x0, 0, x1, tall), [path]);
  for (const [x, face] of [
    [x0, -1],
    [x1, 1],
  ]) {
    reveal(
      b,
      'brick_plain',
      f,
      face < 0
        ? [
            [x, 0],
            [x, tall],
          ]
        : [
            [x, tall],
            [x, 0],
          ],
      out,
      -2,
      { outward: true, ao1: 1 },
    );
  }
  rect(
    b,
    'brick_plain',
    new Frame(
      f.at(0, 0, -2),
      f.n.map((v) => -v),
    ),
    -x1,
    top - 1,
    -x0,
    tall,
  );
  const s1 = b.sheet('brick_roof');
  s1.quad(
    ...[
      [x0, -2],
      [x1, -2],
      [x1, out],
      [x0, out],
    ].map(([x, n]) => s1.add(f.at(x, tall, n), [0, 1, 0], x, n)),
  );
  strip(
    b,
    'strap_border',
    p,
    [
      [x0 + 0.1, FOOT],
      [x0 + 0.1, tall - 0.5],
      [x1 - 0.1, tall - 0.5],
      [x1 - 0.1, FOOT],
    ],
    -STRAP,
    0,
    0,
    0.08,
  );
  const head = offsetPath(archPath({ ...gate, base: gate.spring - 1 }), 0.32);
  wall(b, 'girih_stars', p, [...head, [x1 - 1.1, gate.spring - 1], [x1 - 1.1, 13.3], [x0 + 1.1, 13.3], [x0 + 1.1, gate.spring - 1]], [], {
    n: 0.04,
    uv: starField(half - 1.1, 13.3, mid),
  });
  writing(b, 'inscription_band', p, x0 + 1.0, 13.45, x1 - 1.0, 14.75, 0.05, { back: 0 });
  strip(b, 'mosaic_border', p, archPath({ ...gate, base: FOOT }), 0.0, 0.34, 0, 0.12);
  slab(b, 'marble', p, x0, 0, mid - gate.half, FOOT, 0, 0.12, { bevel: 0.05 });
  slab(b, 'marble', p, mid + gate.half, 0, x1, FOOT, 0, 0.12, { bevel: 0.05 });
  slab(b, 'brick_plain', p, x0, tall - 0.4, x1, tall, 0, 0.14, { bevel: 0.05 });
  const deep = 3.0,
    back = out - deep;
  reveal(
    b,
    'bannai_diagonal',
    f,
    [
      [mid - gate.half, 0],
      [mid - gate.half, gate.spring],
    ],
    out,
    back,
    { ao1: 0.6 },
  );
  reveal(
    b,
    'bannai_diagonal',
    f,
    [
      [mid + gate.half, gate.spring],
      [mid + gate.half, 0],
    ],
    out,
    back,
    { ao1: 0.6 },
  );
  halfVault(b, 'bannai_net', f, { x: mid, half: gate.half, spring: gate.spring, apex: gate.apex }, out, back, {
    columns: 20,
    rows: 10,
    ao: (t) => 0.6 + 0.35 * t,
  });
  rect(b, 'bannai_net', f, mid - gate.half, 0, mid + gate.half, gate.spring, { n: back, ao: 0.65, uv: (x, y) => [x - mid, y] });
  slab(b, 'marble', f, mid - gate.half, 0, mid + gate.half, FOOT, back, back + 0.1);
  doorway(b, f, mid, 0, 2.2, 3.5, back + 0.12, { lattice: 2.6 });
}

/** Every cell shows on the roof as a low dome of brick. */
function cellDomes(b) {
  const { front, back, halfX } = COURT,
    spots = [];
  for (let i = 0; i < 6; i++) {
    const along = (i + 0.5) / 6,
      z = back + (front - back) * along,
      x = (along - 0.5) * 2 * (halfX - 1);
    for (const side of [-1, 1]) spots.push([side * (halfX + 3.4), z], [side * (halfX + 8.6), z]);
    spots.push([x, back - 4.4], [x, back - 17], [x, front + 4]);
  }
  const y = BODY.roof;
  for (const [x, z] of spots) {
    turned(
      b,
      'brick_roof',
      x,
      z,
      [
        [1.75, y],
        [1.7, y + 0.32],
        [1.4, y + 0.82],
        [0.8, y + 1.2],
        [0.02, y + 1.34],
      ],
      { segments: 14 },
    );
  }
}

/** West wall, roofs and the parapet's inner side. */
export function buildRoofs(b) {
  const { half, back, roof } = BODY,
    f = new Frame([0, 0, back], WEST),
    top = WING.top;
  rect(b, 'brick_plain', f, -half, 0, half, top);
  rect(b, 'bannai_lozenge', f, -half + 3, FOOT, half - 3, top - 1.2, { n: 0.035, uv: (x, y) => [x / K, y / K] });
  band(b, 'strap_border', f, [-half + 3, top - 0.85], [half - 3, top - 0.85], STRAP, 0, 0.08);
  slab(b, 'brick_plain', f, -half, top - 0.4, half, top, 0, 0.14, { bevel: 0.05 });
  // roof with the courtyard left open
  const s = b.sheet('brick_roof'),
    c = COURT,
    x = c.halfX + 0.6;
  const sheet = (x0, z0, x1, z1) =>
    s.quad(
      ...[
        [x0, z0],
        [x1, z0],
        [x1, z1],
        [x0, z1],
      ].map(([px, pz]) => s.add([px, roof, pz], [0, 1, 0], px, -pz)),
    );
  sheet(-half, c.front + 0.6, half, WING.z);
  sheet(-half, back, half, c.back - 0.6);
  sheet(-half, c.back - 0.6, -x, c.front + 0.6);
  sheet(x, c.back - 0.6, half, c.front + 0.6);
  cellDomes(b);
  // parapets
  const w = 0.55;
  box(b, 'brick_plain', -half, roof - 0.1, back + 0.01, half, top - 0.01, back + w);
  for (const d of [-1, 1]) {
    const e0 = d * (half - 0.01),
      e1 = d * (half - w),
      p0 = d * (PORTAL.half - 0.5);
    box(b, 'brick_plain', Math.min(e0, e1), roof - 0.1, back + w, Math.max(e0, e1), top - 0.01, WING.z - 0.01);
    box(b, 'brick_plain', Math.min(p0, e1), roof - 0.1, WING.z - w, Math.max(p0, e1), top - 0.01, WING.z - 0.01);
  }
}
