import { EAST, Frame, NORTH, SOUTH } from '../kit/builder.js';
import { archPath, box2, offsetPath } from '../kit/arch.js';
import { band, frame, panelUV, rect, reveal, slab, strip, wall, writing } from '../kit/walls.js';
import { tileOf } from '../kit/tiles.js';
import { doorway, halfVault, room } from '../kit/niches.js';
import { ARCH as A, DADO, FLOOR, PASSAGE, SIDE_ROOM } from '../plan.js';

const VAULT = 2.9; // depth of the plain barrel before the net begins
const BAND = { y0: 14.1, y1: 15.7 };
const GATE = { base: FLOOR, half: PASSAGE.half, spring: PASSAGE.spring, apex: PASSAGE.apex, steps: 16 };
const { x: SIDE, half: ROOM_HALF, deep: ROOM_DEPTH } = SIDE_ROOM;
const LOWER = { base: FLOOR, half: ROOM_HALF, spring: 5.75, apex: 7.4, steps: 10 };
const UPPER = { base: 9.45, half: ROOM_HALF, spring: 11.35, apex: 12.95, steps: 10 };

/** Everything inside the great arch: vault, writing, gate, and the small rooms beside it. */
export function buildIwan(b) {
  const H = A.half,
    D = A.depth;
  const f = new Frame([0, 0, -D], EAST);

  // vault: barrel first, then the net-covered half vault behind it
  const upper = archPath({ half: H, base: A.spring, spring: A.spring, apex: A.apex, steps: 26 });
  const front = new Frame([0, 0, 0], EAST);
  reveal(b, 'bannai_diagonal', front, upper, -0.55, -VAULT + 0.35, { ao0: 0.95, ao1: 0.8, steps: 2 });
  reveal(b, 'brick_plain', front, upper, 0, -0.55, { ao0: 1, ao1: 0.95 });
  reveal(b, 'brick_plain', front, upper, -VAULT + 0.35, -VAULT, { ao0: 0.8, ao1: 0.78 });
  halfVault(b, 'bannai_net', front, { half: H, spring: A.spring, apex: A.apex }, -VAULT, -D, { scale: 1.23, ao: (t) => 0.6 + 0.16 * t });
  // a fine rib where the two meet
  ribAlong(b, front, upper, -VAULT);

  sideWalls(b);

  // back wall
  const rooms = [-1, 1].flatMap((s) => [
    { ...LOWER, x: s * SIDE },
    { ...UPPER, x: s * SIDE },
  ]);
  wall(b, 'brick_plain', f, box2(-H, FLOOR, H, A.spring + 0.001), [archPath(GATE), ...rooms.map((r) => archPath(r))], { ao: 0.7 });
  writing(b, 'inscription_band', f, -H, BAND.y0 + 0.1, H, BAND.y1 - 0.1, 0.05, { ao: 0.75 });
  for (const y of [BAND.y0, BAND.y1]) band(b, 'mosaic_border', f, [-H, y], [H, y], 0.26, 0, 0.1);
  band(b, 'marble', f, [-H, A.spring], [H, A.spring], 0.1, 0, 0.06, { uvScale: 1 });
  rect(b, 'bannai_net', f, -H, BAND.y1 + 0.13, H, A.spring - 0.05, { n: 0.02, ao: 0.7, uv: (x, y) => [x / 1.23, y / 1.23] });

  gate(b, f);
  for (const r of rooms) smallRoom(b, f, r);
  // slender tiled panels between the gate and the rooms
  for (const s of [-1, 1]) {
    const x = s * 3.82;
    for (const [y0, y1] of [
      [3.0, 7.7],
      [8.4, 13.5],
    ]) {
      const arch = { x, base: y0 + 0.2, half: 0.34, spring: y1 - 0.75, apex: y1 - 0.2, steps: 8 },
        path = archPath(arch);
      strip(
        b,
        'mosaic_border',
        f,
        [
          [x - 0.62, y0],
          [x - 0.62, y1],
          [x + 0.62, y1],
          [x + 0.62, y0],
        ],
        -0.2,
        0,
        0,
        0.07,
        { closed: true },
      );
      wall(b, 'turquoise_glaze', f, path, [], { n: 0.03, ao: 0.75 });
      strip(b, 'marble', f, path, 0, 0.05, 0.02, 0.06, { uvScale: 1 });
    }
    band(b, 'mosaic_border', f, [s * 7.72, DADO], [s * 7.72, BAND.y0 - 0.13], 0.42, 0, 0.07);
    band(b, 'mosaic_border', f, [s * 4.6, DADO], [s * 4.6, BAND.y0 - 0.13], 0.22, 0, 0.07);
    band(b, 'strap_border', f, [Math.min(s * 4.75, s * 7.5), 8.95], [Math.max(s * 4.75, s * 7.5), 8.95], 0.55, 0, 0.09);
    // marble foot, stopping at the room door
    for (const [a, c] of [
      [2.62, SIDE - LOWER.half],
      [SIDE + LOWER.half, H],
    ]) {
      slab(b, 'marble', f, Math.min(s * a, s * c), FLOOR, Math.max(s * a, s * c), DADO, 0, 0.09, { bevel: 0.03 });
    }
  }
}

function ribAlong(b, f, path, n) {
  b.flat(() => {
    const inner = offsetPath(path, -0.07);
    reveal(b, 'marble', f, inner, n + 0.06, n - 0.06, { ao0: 0.85, ao1: 0.8 });
    wall(b, 'marble', f, [...path, ...inner.slice().reverse()], [], { n: n + 0.06, ao: 0.85 });
  });
}

function sideWalls(b) {
  for (const s of [-1, 1]) {
    // s = -1 is the south wall, which faces north
    const f = new Frame([s * A.half, 0, 0], s < 0 ? NORTH : SOUTH),
      D = A.depth;
    const U = (z) => (s < 0 ? -z : z); // world z to the wall's own axis
    const a = Math.min(U(0), U(-D)),
      c = Math.max(U(0), U(-D));
    const cell = 1.9;
    rect(b, 'brick_plain', f, a, 0, c, A.spring, { ao: 0.86, cell });
    const x0 = Math.min(U(-0.55), U(-D + 0.12)),
      x1 = Math.max(U(-0.55), U(-D + 0.12));
    const y0 = DADO + 0.05,
      y1 = BAND.y0 - 0.16,
      w = 0.62;
    frame(b, 'strap_border', f, x0, y0, x1, y1, w, 0, 0.07);
    const k = (x1 - x0 - 2 * w) / (2 * tileOf('bannai_diagonal').w);
    rect(b, 'bannai_diagonal', f, x0 + w, y0 + w, x1 - w, y1 - w, {
      n: 0.03,
      ao: 0.84,
      cell,
      uv: (x, y) => [(x - x0 - w) / k, (y - y0 - w) / k],
    });
    // the writing runs on from the north wall, across the back, to the south wall
    writing(b, 'inscription_band', f, a, BAND.y0 + 0.1, c, BAND.y1 - 0.1, 0.05, { ao: 0.85 });
    for (const y of [BAND.y0, BAND.y1]) band(b, 'mosaic_border', f, [a, y], [c, y], 0.26, 0, 0.1);
    rect(b, 'bannai_net', f, x0, BAND.y1 + 0.13, x1, A.spring - 0.05, { n: 0.02, ao: 0.82, uv: (x, y) => [x / 1.23, y / 1.23] });
    slab(b, 'marble', f, a + (s < 0 ? 0 : 0.0), FLOOR - 0.01, c, DADO, 0, 0.09, { bevel: 0.03 });
  }
}

/** The gate: pale stone moulding, mosaic frame, blue spandrels and a line of writing. */
function gate(b, f) {
  const path = archPath(GATE);
  strip(b, 'marble', f, path, 0, 0.3, 0, 0.16, { bevel: 0.07, uvScale: 1 });
  const x = 2.95,
    top = 13.5;
  const outline = [
    [-2.5, GATE.spring - 0.4],
    ...offsetPath(archPath({ ...GATE, base: GATE.spring - 0.4 }), 0.28),
    [2.5, GATE.spring - 0.4],
  ];
  outline.shift();
  outline.pop();
  wall(
    b,
    'spandrel_small',
    f,
    [...outline, [x - 0.4, GATE.spring - 0.4], [x - 0.4, 12.25], [-x + 0.4, 12.25], [-x + 0.4, GATE.spring - 0.4]],
    [],
    { n: 0.04, ao: 0.75, uv: panelUV(-x + 0.4, 12.25 - 3.4, x - 0.4, 12.25) },
  );
  writing(b, 'inscription_band', f, -x + 0.4, 12.35, x - 0.4, 13.2, 0.05, { ao: 0.75 });
  band(b, 'marble', f, [-x + 0.4, 12.3], [x - 0.4, 12.3], 0.09, 0, 0.07, { uvScale: 1 });
  strip(
    b,
    'mosaic_border',
    f,
    [
      [-x, DADO],
      [-x, top],
      [x, top],
      [x, DADO],
    ],
    -0.38,
    0,
    0,
    0.09,
  );
  for (const s of [-1, 1]) {
    slab(b, 'marble', f, Math.min(s * 2.2, s * 2.98), FLOOR, Math.max(s * 2.2, s * 2.98), DADO, 0, 0.19, { bevel: 0.04 });
  }
}

/** A small arched room, with its door or loggia screen, one of four beside the gate. */
function smallRoom(b, f, arch) {
  const ground = arch.base === FLOOR,
    { x, half, base } = arch,
    path = archPath(arch);
  const top = ground ? 8.5 : 13.7,
    w = 0.3,
    y = ground ? DADO : base;
  strip(b, 'marble', f, path, 0, 0.12, 0, 0.08, { bevel: 0.04, uvScale: 1 });
  strip(
    b,
    'mosaic_border',
    f,
    [
      [x - 1.42, y],
      [x - 1.42, top],
      [x + 1.42, top],
      [x + 1.42, y],
    ],
    -0.02,
    0.0 + w - 0.12,
    0,
    0.07,
  );
  const low = arch.spring - 0.1,
    head = offsetPath(archPath({ ...arch, base: low }), 0.11);
  wall(b, 'spandrel_small', f, [...head, [x + 1.42, low], [x + 1.42, top], [x - 1.42, top], [x - 1.42, low]], [], {
    n: 0.03,
    ao: 0.75,
    uv: panelUV(x - 1.42, top - 1.9, x + 1.42, top),
  });
  room(b, f, arch, ROOM_DEPTH, {
    lining: 'plaster',
    ao1: 0.42,
    back: (n) => {
      if (ground) doorway(b, f, x, base, 1.25, 2.35, n, { lattice: 1.7, ao: 0.6 });
      else doorway(b, f, x, base, 1.0, 1.9, n, { ao: 0.6 });
    },
  });
  if (!ground) {
    // low pierced parapet across the loggia
    const g = box2(x - half, base, x + half, base + 0.85);
    wall(b, 'lattice', f, g, [], { n: -0.18, ao: 0.8 });
    slab(b, 'marble', f, x - half - 0.1, base - 0.14, x + half + 0.1, base, 0, 0.18, { bevel: 0.03 });
    slab(b, 'wood_carved', f, x - half, base + 0.85, x + half, base + 0.95, -0.24, -0.12);
  }
}
