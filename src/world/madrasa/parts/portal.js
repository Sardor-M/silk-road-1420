import { EAST, Frame, NORTH, SOUTH, WEST } from '../kit/builder.js';
import { archPath, box2, offsetPath } from '../kit/arch.js';
import { band, frame, rect, reveal, slab, strip, wall, writing } from '../kit/walls.js';
import { tileOf } from '../kit/tiles.js';
import { panelBay } from '../kit/niches.js';
import { rope } from '../kit/turned.js';
import { ARCH as A, DADO, PORTAL as P } from '../plan.js';

/** Half-widths measured from the photograph, from the arch outward. */
const X = { rope: 8.32, field: 9.08, text: [9.2, 10.2], flank: [10.3, 14.62], column: 15.06 };
const STRAP = 0.72,
  CORNICE = 31.75,
  FIELD_TOP = 31.55;
const PANELS = ['panel_lozenge', 'panel_star', 'panel_maze']; // bottom to top, as today

export function buildPortal(b) {
  const f = new Frame([0, 0, 0], EAST);
  const opening = { base: 0, half: A.half, spring: A.spring, apex: A.apex, steps: 26 };
  const [f0, f1] = X.flank,
    inner = f0 + STRAP,
    outer = f1 - STRAP;
  const y0 = DADO + 0.12,
    y1 = CORNICE,
    gap = (y1 - y0 - STRAP) / 3,
    bays = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const a = side < 0 ? -outer : inner,
        c = side < 0 ? -inner : outer;
      bays.push({ x0: a, x1: c, y0: y0 + STRAP + gap * i, y1: y0 + gap * (i + 1), kind: PANELS[i] });
    }
  }

  // the brick body: everything else is laid on it or cut into it
  const notch = 15.5 - 0.92; // corners are cut back for the rope columns
  wall(b, 'brick_plain', f, box2(-notch, 0, notch, P.top), [archPath(opening), ...bays.map((r) => box2(r.x0, r.y0, r.x1, r.y1))]);
  for (const r of bays) panelBay(b, f, r.x0, r.y0, r.x1, r.y1, { panel: r.kind });

  // star field over the arch
  const arch = archPath({ ...opening, base: DADO }),
    field = 0.05;
  const outline = [...offsetPath(archPath({ ...opening, base: A.spring - 1.6 }), 0.6), [X.field, FIELD_TOP], [-X.field, FIELD_TOP]];
  outline.splice(outline.length - 2, 0, [X.field, A.spring - 1.6]);
  outline.push([-X.field, A.spring - 1.6]);
  const star = tileOf('girih_stars').w,
    k = X.field / (2 * star); // four big stars across, as in the photograph
  wall(b, 'girih_stars', f, outline, [], { n: field, uv: (x, y) => [x / k, (y - FIELD_TOP) / k] });
  strip(
    b,
    'mosaic_border',
    f,
    [
      [-X.field, DADO],
      [-X.field, FIELD_TOP],
      [X.field, FIELD_TOP],
      [X.field, DADO],
    ],
    -0.02,
    0.2,
    0,
    0.09,
  );

  // the great twisted rope round the opening, on a small base at each foot
  const run = offsetPath(arch, X.rope - A.half),
    total = length(run);
  strip(b, 'marble', f, arch, 0, 0.1, -0.02, 0.1, { uvScale: 1 });
  rope(b, 'rope_brick', f, run, 0.29, { n: 0.1, strands: 8, turn: 1.9, periods: 2, mirrorAt: total / 2 });
  strip(b, 'mosaic_border', f, arch, 0.64, 1.02, 0, 0.11);
  for (const s of [-1, 1]) {
    const x = s * X.rope;
    slab(b, 'marble', f, x - 0.36, 0, x + 0.36, DADO + 0.1, 0, 0.5);
    slab(b, 'mosaic_border', f, x - 0.33, DADO + 0.1, x + 0.33, DADO + 1.15, 0, 0.44, {
      uv: (u, v) => [(u - x) / 1.6 + 0.25, v],
      edge: 'mosaic_border',
    });
    slab(b, 'marble', f, x - 0.37, DADO + 1.15, x + 0.37, DADO + 1.3, 0, 0.5);
  }

  for (const s of [-1, 1]) {
    const lo = (a, c) => [Math.min(s * a, s * c), Math.max(s * a, s * c)];
    // tall inscription, letters facing outward
    const [t0, t1] = lo(...X.text);
    writing(b, 'kufic_band', f, t0, DADO + 0.12, t1, FIELD_TOP - 0.9, 0.05, { dir: s > 0 ? 'up' : 'down', back: 0 });
    for (const x of X.text) band(b, 'marble', f, [s * x, DADO], [s * x, FIELD_TOP - 0.85], 0.07, 0, 0.085, { uvScale: 1 });
    // strapwork: one frame round the flank and two bars between the panels
    const [a, c] = lo(f0, f1);
    frame(b, 'strap_border', f, a, y0, c, y1, STRAP, 0, 0.08);
    for (let i = 1; i < 3; i++) {
      band(b, 'strap_border', f, [a + STRAP, y0 + gap * i + STRAP / 2], [c - STRAP, y0 + gap * i + STRAP / 2], STRAP, 0, 0.08);
    }
    // corner column
    const x = s * X.column;
    rope(
      b,
      'rope_brick',
      f,
      [
        [x, DADO + 1.0],
        [x, P.top - 0.35],
      ],
      0.47,
      {
        n: -0.47,
        strands: 6,
        turn: s * 3.1,
        periods: 3,
        step: 0.14,
        hide: -2,
      },
    );
    const col = f.moved(x, 0, -0.47);
    drumBase(b, col, DADO - 0.35);
    corner(b, s, notch);
  }

  // plain brick cornice with a projecting top course
  slab(b, 'brick_plain', f, -notch, P.top - 0.45, notch, P.top, 0, 0.14, { bevel: 0.05 });
  slab(b, 'brick_plain', f, -notch, CORNICE, notch, CORNICE + 0.16, 0, 0.09, { bevel: 0.04 });
  dado(b, f, notch);
  sidesAndBack(b, notch);
}

const length = (p) => p.reduce((sum, q, i) => (i ? sum + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);

/** Vase-shaped marble foot under a corner column. */
function drumBase(b, f, y) {
  const s = b.sheet('marble'),
    profile = [
      [0.6, 0],
      [0.6, 0.3],
      [0.5, 0.42],
      [0.56, 0.62],
      [0.55, 0.9],
      [0.44, 1.2],
      [0.5, 1.32],
      [0.47, 1.4],
    ],
    seg = 20,
    rows = [];
  profile.forEach(([r, h], i) => {
    const row = [],
      p = profile[Math.max(0, i - 1)],
      q = profile[Math.min(profile.length - 1, i + 1)],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * 2 * Math.PI,
        c = Math.cos(a),
        d = Math.sin(a);
      row.push(s.add(f.at(r * c, y + h, r * d), f.dir((c * (q[1] - p[1])) / l, -(q[0] - p[0]) / l, (d * (q[1] - p[1])) / l), a * 0.5, h));
    }
    rows.push(row);
  });
  for (let i = 0; i + 1 < rows.length; i++) {
    for (let j = 0; j < seg; j++) s.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]);
  }
}

/** The rebate that holds a corner column, plus its cap. */
function corner(b, s, notch) {
  const depth = P.half - notch;
  rect(b, 'brick_plain', new Frame([s * notch, 0, 0], s > 0 ? NORTH : SOUTH), s > 0 ? 0 : -depth, 0, s > 0 ? depth : 0, P.top, { ao: 0.7 });
  const f = new Frame([0, 0, -depth], EAST),
    x0 = Math.min(s * notch, s * P.half),
    x1 = Math.max(s * notch, s * P.half);
  rect(b, 'brick_plain', f, x0, 0, x1, P.top, { ao: 0.7 });
  box(b, 'brick_plain', x0 - 0.0, P.top - 0.35, -depth, x1 + 0.0, P.top, 0.0);
  box(b, 'marble', x0, 0, -depth, x1 + (s > 0 ? 0.12 : 0), DADO - 0.35, 0.12, s < 0 ? 0.12 : 0);
}

/** Plain box, all six faces, wall-aligned coordinates. */
export function box(b, material, x0, y0, z0, x1, y1, z1, grow = 0) {
  x0 -= grow;
  const y = [y0, y1];
  rect(b, material, new Frame([0, 0, z1], EAST), x0, y[0], x1, y[1]);
  rect(b, material, new Frame([0, 0, z0], WEST), -x1, y[0], -x0, y[1]);
  rect(b, material, new Frame([x1, 0, 0], NORTH), -z1, y[0], -z0, y[1]);
  rect(b, material, new Frame([x0, 0, 0], SOUTH), z0, y[0], z1, y[1]);
  const s = b.sheet(material);
  for (const [h, n] of [
    [y1, 1],
    [y0, -1],
  ]) {
    s.quad(
      ...[
        [x0, z0],
        [x1, z0],
        [x1, z1],
        [x0, z1],
      ].map(([x, z]) => s.add([x, h, z], [0, n, 0], x, -z)),
    );
  }
}

/** Large marble blocks at the foot, with a stepped base and a moulded top. */
function dado(b, f, notch) {
  for (const s of [-1, 1]) {
    const a = s > 0 ? X.rope + 0.34 : -notch,
      c = s > 0 ? notch : -X.rope - 0.34;
    slab(b, 'marble', f, a, 0, c, DADO, 0, 0.16, { bevel: 0.05 });
    slab(b, 'marble', f, a, 0, c, 0.62, 0.1, 0.42, { bevel: 0.08 });
    slab(b, 'marble', f, a, DADO - 0.26, c, DADO, 0.1, 0.24, { bevel: 0.07 });
  }
}

/** North, south and west faces of the portal block, seen above the wings and from the courtyard. */
function sidesAndBack(b, notch) {
  const back = -P.depth,
    front = -(P.half - notch);
  for (const [s, face] of [
    [1, NORTH],
    [-1, SOUTH],
  ]) {
    const f = new Frame([s * P.half, 0, 0], face),
      a = s > 0 ? -front : back,
      c = s > 0 ? -back : front;
    const y0 = 0,
      y1 = P.top - 1.3,
      w = 0.72,
      two = 2 * tileOf('bannai_lozenge').w;
    rect(b, 'brick_plain', f, a, y0, c, P.top);
    rect(b, 'bannai_lozenge', f, a + w, DADO + w, c - w, y1 - w, {
      n: 0.03,
      uv: (x, y) => [((x - a - w) * two) / (c - a - 2 * w), ((y - DADO) * two) / (c - a - 2 * w)],
    });
    frame(b, 'strap_border', f, a, DADO, c, y1, w, 0, 0.07);
    slab(b, 'brick_plain', f, a, P.top - 0.45, c, P.top, 0, 0.14, { bevel: 0.05 });
    slab(b, 'marble', f, a, 0, c, DADO, 0, 0.14, { bevel: 0.05 });
  }
  const f = new Frame([0, 0, back], WEST),
    arches = [];
  for (let i = -2; i <= 2; i++) arches.push({ x: i * 5.9, base: 19.5, half: 2.15, spring: 25.6, apex: 28.6, steps: 10 });
  wall(b, 'brick_plain', f, box2(-P.half, 0, P.half, P.top), [box2(-PASS, 0, PASS, 12), ...arches.map((o) => archPath(o))]);
  for (const o of arches) {
    const path = archPath(o);
    reveal(b, 'brick_plain', f, path, 0, -0.7, { ao1: 0.6 });
    reveal(
      b,
      'brick_plain',
      f,
      [
        [o.x + o.half, o.base],
        [o.x - o.half, o.base],
      ],
      0,
      -0.7,
    );
    wall(b, 'bannai_diagonal', f, path, [], { n: -0.7, ao: 0.7 });
  }
  slab(b, 'brick_plain', f, -P.half, P.top - 0.45, P.half, P.top, 0, 0.14, { bevel: 0.05 });
  const s = b.sheet('brick_roof');
  s.quad(
    ...[
      [-P.half, back],
      [P.half, back],
      [P.half, 0],
      [-P.half, 0],
    ].map(([x, z]) => s.add([x, P.top - 0.002, z], [0, 1, 0], x, -z)),
  );
}
const PASS = 3;
