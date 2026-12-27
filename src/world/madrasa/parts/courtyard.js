import { EAST, Frame, NORTH, SOUTH, WEST } from '../kit/builder.js';
import { archPath, box2, offsetPath } from '../kit/arch.js';
import { band, panelUV, rect, reveal, slab, strip, wall, writing } from '../kit/walls.js';
import { starField } from '../kit/tiles.js';
import { doorway, halfVault, room } from '../kit/niches.js';
import { ring, turned } from '../kit/turned.js';
import { CELL, COURT as C, FLOOR, PASSAGE } from '../plan.js';
import { doorHole, isOpenCell, openDoor } from './cell.js';

const SIDES = [
  { origin: [0, 0, C.back], facing: EAST, half: C.halfX, kind: 'hall' }, // opposite the entrance
  { origin: [0, 0, C.front], facing: WEST, half: C.halfX, kind: 'entrance' },
  { origin: [-C.halfX, 0, C.z], facing: NORTH, half: (C.front - C.back) / 2, kind: 'hall' },
  { origin: [C.halfX, 0, C.z], facing: SOUTH, half: (C.front - C.back) / 2, kind: 'hall' },
];
const FLOOR_2 = FLOOR + 5.35,
  BORDER = 0.26;

/** Paved court, 30 x 32 m, with four iwans and two storeys of student cells. Returns places for small lamps. */
export function buildCourtyard(b) {
  const ledges = SIDES.flatMap((side) => facade(b, new Frame(side.origin, side.facing), side.half, side.kind));
  rect2(b, 'paving', -C.halfX, C.back, C.halfX, C.front, FLOOR);
  pool(b, 0, C.z);
  return ledges;
}

function rect2(b, material, x0, z0, x1, z1, y, cell = 3) {
  const s = b.sheet(material),
    nx = Math.ceil((x1 - x0) / cell),
    nz = Math.ceil((z1 - z0) / cell),
    ids = [];
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = x0 + ((x1 - x0) * i) / nx,
        z = z0 + ((z1 - z0) * j) / nz;
      ids.push(s.add([x, y, z], [0, 1, 0], x, -z));
    }
  }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      s.quad(ids[a], ids[a + 1], ids[a + nx + 2], ids[a + nx + 1]);
    }
  }
}

function facade(b, f, half, kind) {
  const I = C.iwan,
    pitch = (half - I.frame) / 3,
    cells = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      for (const base of [FLOOR, FLOOR_2]) {
        cells.push({ x: s * (I.frame + pitch * (i + 0.5)), base, half: pitch / 2 - 0.5, spring: base + 2.75, apex: base + 4.25, steps: 8 });
      }
    }
  }
  wall(b, 'brick_plain', f, box2(-half, FLOOR, half, C.top), [
    box2(-I.half - 0.5, FLOOR, I.half + 0.5, C.top - 0.3),
    ...cells.map((c) => archPath(c)),
  ]);
  for (const c of cells) cell(b, f, c, pitch);
  for (const s of [-1, 1]) {
    const x0 = Math.min(s * I.frame, s * half),
      x1 = Math.max(s * I.frame, s * half);
    band(b, 'strap_border', f, [x0, FLOOR_2 - 0.36], [x1, FLOOR_2 - 0.36], 0.5, 0, 0.09);
    band(b, 'mosaic_border', f, [x0, C.top - 0.75], [x1, C.top - 0.75], 0.4, 0, 0.07);
    slab(b, 'brick_plain', f, x0, C.top - 0.4, x1, C.top, 0, 0.16, { bevel: 0.05 });
    rect(
      b,
      'brick_plain',
      new Frame(
        f.at(0, 0, -0.6),
        f.n.map((v) => -v),
      ),
      -x1,
      C.top - 0.9,
      -x0,
      C.top,
    );
    const s1 = b.sheet('brick_roof');
    s1.quad(
      ...[
        [x0, -0.6],
        [x1, -0.6],
        [x1, 0],
        [x0, 0],
      ].map(([x, n]) => s1.add(f.at(x, C.top - 0.002, n), [0, 1, 0], x, n)),
    );
  }
  iwan(b, f, kind);
  // a ledge beside every other cell door, upstairs and down in turn
  return cells.filter((c, i) => (i + (i >> 1)) % 2 === 0).map((c) => ({ f, u: c.x + 0.89, v: c.base + 1.5, n: -1.5 }));
}

/** One student cell: a deep arched porch with a carved door and a small lattice light. */
function cell(b, f, arch, pitch) {
  const { x, base, half } = arch,
    w = pitch / 2,
    upstairs = base > FLOOR,
    path = archPath(arch),
    top = base + 4.72;
  strip(
    b,
    'mosaic_border',
    f,
    [
      [x - w, base],
      [x - w, top],
      [x + w, top],
      [x + w, base],
    ],
    -0.34,
    -0.34 + BORDER,
    0,
    0.06,
  );
  strip(b, 'marble', f, path, 0, 0.09, 0, 0.06, { uvScale: 1 });
  const low = arch.spring - 0.1,
    in0 = w - 0.34,
    head = offsetPath(archPath({ ...arch, base: low }), 0.08);
  wall(b, 'spandrel_small', f, [...head, [x + in0, low], [x + in0, top - 0.34], [x - in0, top - 0.34], [x - in0, low]], [], {
    n: 0.02,
    uv: panelUV(x - in0, top - 0.34 - in0 * 1.2, x + in0, top - 0.34),
  });
  const porch = { ao1: 0.5, steps: 2, lining: 'plaster' };
  if (isOpenCell(f, arch)) room(b, f, arch, CELL.porch, { ...porch, holes: doorHole(x), back: (n) => openDoor(b, f, x, n) });
  else room(b, f, arch, CELL.porch, { ...porch, back: (n) => doorway(b, f, x, base, 1.15, 2.05, n, { lattice: 1.25, ao: 0.65 }) });
  if (upstairs) {
    wall(b, 'lattice', f, box2(x - half, base, x + half, base + 0.75), [], { n: -0.14, ao: 0.9 });
    slab(b, 'wood_carved', f, x - half, base + 0.75, x + half, base + 0.84, -0.2, -0.09);
  }
}

function iwan(b, f, kind) {
  const I = C.iwan,
    out = 0.45,
    p = f.moved(0, 0, out),
    arch = { base: FLOOR, half: I.half, spring: I.spring, apex: I.apex, steps: 18 },
    path = archPath(arch),
    W = I.frame;
  wall(b, 'brick_plain', p, box2(-W, FLOOR, W, I.top), [path]);
  for (const s of [-1, 1]) {
    reveal(
      b,
      'brick_plain',
      f,
      s < 0
        ? [
            [-W, FLOOR],
            [-W, I.top],
          ]
        : [
            [W, I.top],
            [W, FLOOR],
          ],
      out,
      -1.6,
      { outward: true, ao1: 1 },
    );
  }
  rect(
    b,
    'brick_plain',
    new Frame(
      f.at(0, 0, -1.6),
      f.n.map((v) => -v),
    ),
    -W,
    C.top - 1.2,
    W,
    I.top,
  );
  const roof = b.sheet('brick_roof');
  roof.quad(
    ...[
      [-W, -1.6],
      [W, -1.6],
      [W, out],
      [-W, out],
    ].map(([x, n]) => roof.add(f.at(x, I.top - 0.002, n), [0, 1, 0], x, n)),
  );
  slab(b, 'brick_plain', p, -W, I.top - 0.4, W, I.top, 0, 0.14, { bevel: 0.05 });
  // frame, writing and star field
  strip(
    b,
    'mosaic_border',
    p,
    [
      [-W, FLOOR + 1.1],
      [-W, I.top - 0.5],
      [W, I.top - 0.5],
      [W, FLOOR + 1.1],
    ],
    -0.45,
    -0.05,
    0,
    0.08,
  );
  writing(b, 'inscription_band', p, -W + 0.55, I.top - 1.95, W - 0.55, I.top - 1.0, 0.04, { back: 0 });
  const low = I.spring - 1.2,
    head = offsetPath(archPath({ ...arch, base: low }), 0.3);
  wall(b, 'girih_stars', p, [...head, [W - 0.55, low], [W - 0.55, I.top - 2.05], [-W + 0.55, I.top - 2.05], [-W + 0.55, low]], [], {
    n: 0.03,
    uv: starField(W - 0.55, I.top - 2.05),
  });
  for (const s of [-1, 1]) {
    const a = s < 0 ? -W + 0.55 : I.half + 0.32,
      c = s < 0 ? -I.half - 0.32 : W - 0.55;
    rect(b, 'bannai_diagonal', p, a, FLOOR + 1.1, c, low, { n: 0.02, uv: (x, y) => [(x - a) / 0.6, y / 0.6] });
    slab(b, 'marble', p, Math.min(s * I.half, s * W), FLOOR, Math.max(s * I.half, s * W), FLOOR + 1.1, 0, 0.1, { bevel: 0.04 });
  }
  strip(b, 'turquoise_glaze', p, path, 0, 0.28, 0, 0.13, { bevel: 0.1, uvScale: 1 });

  // inside
  const back = -I.depth;
  for (const s of [-1, 1]) {
    const line =
      s < 0
        ? [
            [-I.half, FLOOR],
            [-I.half, I.spring],
          ]
        : [
            [I.half, I.spring],
            [I.half, FLOOR],
          ];
    reveal(b, 'bannai_diagonal', f, line, out, back, { ao1: 0.6, steps: 3, scale: 0.9 });
    const g = new Frame(f.at(s * I.half, 0, 0), f.dir(-s, 0, 0)),
      a = s < 0 ? -out : back,
      c = s < 0 ? -back : out;
    slab(b, 'marble', g, a, FLOOR, c, FLOOR + 1.1, 0, 0.07, { bevel: 0.03 });
    band(b, 'mosaic_border', g, [a, I.spring - 0.3], [c, I.spring - 0.3], 0.5, 0, 0.06);
  }
  const reach = b.sheet('paving');
  reach.quad(
    ...[
      [-I.half, back],
      [I.half, back],
      [I.half, out],
      [-I.half, out],
    ].map(([x, n]) => reach.add(f.at(x, FLOOR + 0.004, n), [0, 1, 0], x, n, n === back ? 0.6 : 1)),
  );
  halfVault(b, 'bannai_net', f, { half: I.half, spring: I.spring, apex: I.apex }, out, back, {
    columns: 24,
    rows: 12,
    scale: 0.8,
    ao: (t) => 0.58 + 0.36 * t,
  });
  const door =
    kind === 'entrance'
      ? { base: FLOOR, half: PASSAGE.half, spring: 5.6, apex: 8.4, steps: 12 }
      : { base: FLOOR, half: 1.25, spring: 5.0, apex: 6.7, steps: 10 };
  const mouth = archPath(door),
    q = f.moved(0, 0, back);
  wall(b, 'bannai_net', q, box2(-I.half, FLOOR, I.half, I.spring + 0.002), [mouth], { ao: 0.66, uv: (x, y) => [x / 0.8, y / 0.8] });
  band(b, 'mosaic_border', q, [-I.half, I.spring - 0.3], [I.half, I.spring - 0.3], 0.5, 0, 0.06);
  strip(b, 'marble', q, mouth, 0, 0.2, 0, 0.12, { bevel: 0.05, uvScale: 1 });
  for (const s of [-1, 1]) {
    slab(
      b,
      'marble',
      q,
      Math.min(s * (door.half + 0.2), s * I.half),
      FLOOR,
      Math.max(s * (door.half + 0.2), s * I.half),
      FLOOR + 1.1,
      0,
      0.07,
      { bevel: 0.03 },
    );
  }
  if (kind === 'entrance') return;
  room(b, q, door, 1.1, { ao1: 0.6, steps: 1, lining: 'plaster', back: (n) => doorway(b, q, 0, FLOOR, 1.7, 2.6, n, { lattice: 1.55 }) });
}

/** Eight-sided marble basin, brim-full. */
function pool(b, x, z) {
  const o = { segments: 8 },
    y = FLOOR;
  const flat = (r0, y0, r1, y1, up, material) => {
    const s = b.sheet(material);
    for (let i = 0; i < 8; i++) {
      const a = ((i - 0.5) * Math.PI) / 4,
        c = ((i + 0.5) * Math.PI) / 4,
        m = (i * Math.PI) / 4,
        n = up === 0 ? [0, 1, 0] : [Math.cos(m) * up, 0, Math.sin(m) * up];
      const p = (r, h, t, u, v) => s.add([x + r * Math.cos(t), h, z + r * Math.sin(t)], n, u, v);
      const l = 2 * r1 * Math.sin(Math.PI / 8);
      s.quad(
        p(r0, y0, a, 0, 0),
        p(r0, y0, c, l, 0),
        p(r1, y1, c, l, Math.max(Math.abs(r1 - r0), Math.abs(y1 - y0))),
        p(r1, y1, a, 0, Math.max(Math.abs(r1 - r0), Math.abs(y1 - y0))),
      );
    }
  };
  flat(3.9, y, 3.9, y + 0.16, 1, 'marble');
  flat(3.9, y + 0.16, 3.3, y + 0.16, 0, 'marble');
  flat(3.3, y + 0.16, 3.3, y + 0.5, 1, 'marble');
  flat(3.3, y + 0.5, 2.85, y + 0.5, 0, 'marble');
  flat(2.85, y + 0.5, 2.85, y, -1, 'marble');
  ring(b, 'water', x, z, 0, 2.95, y + 0.4, true, o);
  turned(
    b,
    'marble',
    x,
    z,
    [
      [0.42, y],
      [0.34, y + 0.45],
      [0.16, y + 0.6],
      [0.14, y + 0.95],
      [0.5, y + 1.12],
      [0.56, y + 1.22],
      [0.5, y + 1.2],
      [0.05, y + 1.1],
    ],
    { segments: 20, repeats: 1 },
  );
}
