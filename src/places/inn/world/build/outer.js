import { HEIGHT, INN, GATE, BACK, RAMP, ROOF, COURT } from '../../layout.js';
import { block, face, floor, lathe, lowDome, ribs, wornCap } from './parts.js';

const THICK = 1.4;
/** One stretch of outer wall seen from outside: plinth, half columns, a band of patterned brick, parapet. */
function stretch(k, w, x, h, gap) {
  face(k, 'fort_brick', w, h, x, 0, 0);
  block(k, 'fort_brick', w, 0.75, 1.2, x, 0, 0);
  ribs(k, { w, x, y: 0.7, h: h - 2.3, gap });
  block(k, 'fort_brick', w, 1.6, 0.55, x, h - 1.6, 0.25);
  face(k, 'frieze_brick', w, 0.85, x, h - 1.42, 0.535);
  face(k, 'rope_band', w, 0.24, x, h - 0.5, 0.54);
  k.within(x + w / 2, h + 0.02, 0.15, Math.PI / 2).tile('mud_plaster', wornCap(0.86, w));
  k.collideBox(x, -THICK / 2 + 0.35, w, THICK + 0.7);
}

/** Slender round tower at a corner, with bands of patterned brick. */
function tower(k, x, z) {
  const m = k.within(x, 0, z),
    wall = (r0, r1, y0, y1, name) =>
      m.tile(
        name,
        lathe(
          [
            [r0, y0],
            [r1, y1],
          ],
          30,
        ),
      );
  wall(2.0, 2.0, 0, 0.8, 'fort_brick');
  m.tile(
    'brick_plain',
    lathe(
      [
        [2.0, 0.8],
        [1.8, 0.8],
      ],
      30,
    ),
  );
  let y = 0.8,
    r = 1.8;
  for (const [h, name] of [
    [2.6, 'fort_brick'],
    [0.24, 'rope_band'],
    [2.4, 'weave_brick'],
    [0.24, 'rope_band'],
    [2.2, 'fort_brick'],
    [0.24, 'rope_band'],
    [1.44, 'weave_brick'],
    [0.24, 'rope_band'],
  ]) {
    wall(r, r - h * 0.022, y, y + h, name);
    y += h;
    r -= h * 0.022;
  }
  // three courses stepping out, and a low cap
  for (let i = 0; i < 3; i++) {
    m.tile(
      'brick_plain',
      lathe(
        [
          [r, y],
          [r + 0.11, y],
          [r + 0.11, y + 0.14],
        ],
        30,
      ),
    );
    y += 0.14;
    r += 0.11;
  }
  m.tile(
    'brick_roof',
    lathe(
      [
        [r, y],
        [r + 0.06, y + 0.1],
        [r - 0.3, y + 0.16],
        [r * 0.7, y + 0.75],
        [r * 0.3, y + 1.2],
        [0, y + 1.32],
      ],
      30,
    ),
  );
  m.collideCircle(0, 0, 2.05);
}

export function buildOuter(site, kit) {
  const mid = (INN.east + INN.west) / 2,
    long = INN.east - INN.west;
  const front = kit('front', 0, INN.east, 0),
    side = INN.north - GATE.half;
  for (const s of [-1, 1]) stretch(front, side, s * (GATE.half + side / 2), HEIGHT.front, 1.5);
  stretch(kit('north-out', INN.north, mid, Math.PI / 2), long, 0, HEIGHT.wall, 2.0);
  stretch(kit('south-out', INN.south, mid, -Math.PI / 2), long, 0, HEIGHT.wall, 2.0);
  // frame looking west: +x there is south in the world
  const back = kit('back', 0, INN.west, Math.PI),
    a = -BACK.x - BACK.half,
    b = -BACK.x + BACK.half;
  stretch(back, a + INN.north, (a - INN.north) / 2, HEIGHT.wall, 2.0);
  stretch(back, -INN.south - b, (b - INN.south) / 2, HEIGHT.wall, 2.0);
  const towers = kit('towers', 0, 0, 0);
  for (const x of [INN.north, INN.south]) for (const z of [INN.east, INN.west]) tower(towers, x, z);

  // inner faces of the parapets, the flat roofs and their domes
  const roofs = kit('roofs', 0, 0, 0),
    y = HEIGHT.roof,
    eastD = INN.east - COURT.east,
    southW = COURT.south - INN.south;
  const inner = (w, h, x, z, turn, from = y) => {
    face(roofs, 'mud_plaster', w, h - from, x, from, z, turn);
  };
  for (const s of [-1, 1]) {
    floor(roofs, 'brick_roof', side, eastD, s * (GATE.half + side / 2), y, INN.east - eastD / 2);
    inner(side, HEIGHT.front, s * (GATE.half + side / 2), INN.east - 0.3, Math.PI);
    for (let i = 0; i < 4; i++) lowDome(roofs, s * (10.3 + i * 5.1), y, INN.east - 4.4, 2.0);
  }
  floor(roofs, 'brick_roof', southW, long, COURT.south - southW / 2, y, mid);
  inner(long, HEIGHT.wall, INN.south + 0.3, mid, Math.PI / 2);
  for (let i = 0; i < 8; i++) lowDome(roofs, COURT.south - 4.6, y, COURT.east - 2.6 - i * 4.95, 2.0);
  // the part of the west roof beyond the back gate cannot be reached
  const w = BACK.x - BACK.half - COURT.south;
  floor(roofs, 'brick_roof', w + 9, COURT.west - INN.west, (COURT.south - 9 + BACK.x - BACK.half) / 2, y, (COURT.west + INN.west) / 2);
  const north = RAMP.from + 12 - INN.west;
  face(roofs, 'brick_plain', north, HEIGHT.wall, RAMP.x1, 0, (RAMP.from + 12 + INN.west) / 2, -Math.PI / 2);
  inner(INN.north - ROOF.south, HEIGHT.wall, (INN.north + ROOF.south) / 2, ROOF.west, 0);

  for (const [x, z, bw, bd] of [
    [(INN.north + COURT.north) / 2, INN.east - 0.6, 9.2, 1.2],
    [0, INN.east - 0.6, 62, 1.2],
    [INN.north - 0.7, mid, 1.4, long],
    [INN.south + 0.7, mid, 1.4, long],
  ])
    if (x) site.block(roofs.f, x, 0, z, bw, HEIGHT.wall, bd);
  site.block(back.f, -10, 0, -0.5, 42, HEIGHT.wall, 1);
  site.block(back.f, 26, 0, -0.5, 10, HEIGHT.wall, 1);
}
