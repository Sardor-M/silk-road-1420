import { BACK, COURT, HEIGHT, RAMP } from '../../layout.js';
import { BAYS, IWAN } from '../plan.js';
import { bay } from './bays.js';
import { iwan } from './iwan.js';
import { box, face, parapet } from './parts.js';

const WALL = HEIGHT.court;

/** Brick bands and the parapet that run along a whole side. */
function crown(k, from, to) {
  const w = to - from,
    x = (from + to) / 2;
  k.tile('rope_band', box(w, 0.24, 0.12, { bevel: 0.02 }), x, 4.98, 0.02);
  face(k, 'bow_brick', w, 0.7, x, 5.24, 0.03);
  parapet(k, w, 0.42, 0.5, x, WALL - 0.42, -0.12);
  face(k, 'mud_plaster', w, WALL - HEIGHT.roof, x, HEIGHT.roof, -0.38, Math.PI);
}

export function buildCourt(site, kit) {
  const sides = [
    [
      'east',
      kit('east', 0, COURT.east, Math.PI),
      (b) => -b.at,
      [
        [-COURT.north, -4.6],
        [4.6, COURT.north],
      ],
    ],
    ['south', kit('south', COURT.south, 0, Math.PI / 2), (b) => -b.at, [[-COURT.east, -COURT.west]]],
    [
      'west',
      kit('west', 0, COURT.west, 0),
      (b) => b.at,
      [
        [COURT.south, BACK.x - BACK.half],
        [BACK.x + BACK.half, IWAN.x - IWAN.half],
        [IWAN.x + IWAN.half, COURT.north],
      ],
    ],
    ['north', kit('north', COURT.north, 0, -Math.PI / 2), (b) => b.at, [[RAMP.door[0], COURT.east]]],
  ];
  for (const [name, k, along, runs] of sides) {
    BAYS[name].forEach((b, i) => bay(k, { ...b, at: along(b) }, i + name.length));
    for (const [a, b] of runs) crown(k, a, b);
  }
  // one blind stretch between the south wall and the back gate
  const w = kit('west', 0, COURT.west, 0),
    a = COURT.south,
    b = BACK.x - BACK.half;
  face(w, 'brick_plain', b - a, WALL, (a + b) / 2, 0, 0);
  w.collideBox((a + b) / 2, -0.9, b - a, 2);
  w.block((a + b) / 2, 0, -0.9, b - a, WALL, 2);
  iwan(kit);
}
