import { COURT, HEIGHT } from '../../layout.js';
import { STAIRS, SUFA } from '../plan.js';
import { doorway } from './rooms.js';
import { block, box, face, floor, lathe, sheet, wornCap } from './parts.js';
import { lampNiche } from './lamps.js';

const { foot, tread, rise, count, z0, z1, open, end, top } = STAIRS;
const WIDE = z1 - z0,
  UP = 0.95;

/** Brick steps inside the west wing: in through a niche, up to the left, and out onto the roof. */
export function stairs(bay) {
  doorway(bay);
  // world directions from here on, with z counted from the wall of the court
  const k = bay.within(-STAIRS.x, 0, 0),
    mid = (z0 + z1) / 2 - COURT.west,
    near = z1 - COURT.west,
    far = z0 - COURT.west;
  const roof = HEIGHT.roof,
    long = end - top;
  floor(k, 'paving', end - foot, WIDE, (end + foot) / 2, SUFA, mid);
  for (let i = 0; i < count; i++) {
    const high = SUFA + (i + 1) * rise,
      x = foot - (i + 0.5) * tread;
    k.tile('brick_plain', box(tread + 0.02, 0.4, WIDE, { bevel: 0.018 }), x, high - 0.4, mid);
  }

  const wall = (length, height, x, z, turn) => face(k, 'white_plaster', length, height, x, 0, z, turn);
  wall(long, roof, (top + end) / 2, far, 0);
  // the near wall leaves the door free
  const jamb = 0.6;
  wall(STAIRS.x - jamb - top, roof, (STAIRS.x - jamb + top) / 2, near, Math.PI);
  wall(end - STAIRS.x - jamb, roof, (end + STAIRS.x + jamb) / 2, near, Math.PI);
  face(k, 'white_plaster', jamb * 2, roof - 2.7, STAIRS.x, 2.7, near, Math.PI);
  wall(WIDE, roof, end, mid, -Math.PI / 2);

  // over the lower steps a vault, whose back shows on the roof as a long hump of mud
  const covered = end - open,
    middle = (end + open) / 2;
  k.tile('brick_plain', box(covered, 0.3, WIDE + 0.1, { bevel: 0.02 }), middle, roof - 0.35, mid);
  const hump = (u, v) => {
    const a = (0.002 + 0.996 * v) * Math.PI,
      close = Math.max(0, 1 - Math.abs(u * 2 - 1) ** 14) ** 0.5;
    return [(u - 0.5) * (covered + 0.5), 0.62 * Math.sin(a) * close, Math.cos(a) * (WIDE / 2 + 0.28)];
  };
  k.tile('mud_plaster', sheet(hump, 24, 14, covered, 2.4), middle + 0.1, roof, mid);

  for (const [z, turn] of [
    [near + 0.15, 0],
    [far - 0.15, Math.PI],
  ]) {
    block(k, 'mud_plaster', open - top + 0.3, UP - 0.1, 0.28, (open + top) / 2 + 0.05, roof, z);
    k.within(turn ? top - 0.1 : open + 0.2, roof + UP, z, turn ? -Math.PI / 2 : Math.PI / 2).tile(
      'mud_plaster',
      wornCap(0.28, open - top + 0.3),
    );
  }
  block(k, 'mud_plaster', 0.28, UP - 0.1, WIDE, open + 0.12, roof, mid);
  for (const x of [15.95, 12.4]) lampNiche(k, x, SUFA + (Math.max(0, foot - x) / tread) * rise + 1.3, far + 0.005, { real: true });
  k.detail(
    lathe(
      [
        [0.03, 0],
        [0.035, 0.05],
        [0.02, 0.07],
        [0, 0.07],
      ],
      10,
    ),
    { layer: 'log' },
    foot + 0.3,
    SUFA + 1.5,
    near - 0.02,
    [-Math.PI / 2, 0, 0],
  );

  const before = STAIRS.x - jamb - top,
    after = end - STAIRS.x - jamb;
  k.collideBox(top + before / 2, near + 0.17, before, 0.34);
  k.collideBox(end - after / 2, near + 0.17, after, 0.34);
  k.collideBox((top + end) / 2, far - 0.17, long, 0.34);
  k.collideBox(end + 0.17, mid, 0.34, WIDE + 0.6);
  k.block((top + end) / 2, 0, far - 0.3, long, roof, 0.6);
  k.block(end + 0.3, 0, mid, 0.6, roof, WIDE);
  for (let i = 0; i < 6; i++) k.block(foot - (i + 0.5) * tread * 3, 0, mid, tread * 3, SUFA + (i + 0.5) * rise * 3, WIDE);
}
