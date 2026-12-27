import { COURT, HEIGHT, INN, RAMP, ROOF } from '../../layout.js';
import { BAYS, IWAN, STAIRS, STAR_BED } from '../plan.js';
import { bolster, mattress, quiltPile, rug } from './bedding.js';
import { book, candlestick, carpetRoll, cups, ewer, jar, melon, papers, tray } from '../../../../world/bazaar/goods/pieces.js';
import { archFill, archRing, block, box, empty, face, floor, quad, sheet, wornCap } from './parts.js';
import { hangingLantern, lampNiche } from './lamps.js';

const { from, to, x0, x1, door } = RAMP,
  WIDE = x1 - x0,
  LONG = from - to;
const rampY = (z) => HEIGHT.roof * Math.min(1, Math.max(0, (from - z) / LONG));

/** Wall whose top follows the ramp. The kit's frame faces the court; a and b are world z. */
function slopingWall(k, z, up, a, b) {
  const g = empty();
  quad(g, [a, 0, z], [b, 0, z], [b, rampY(b) + up, z], [a, rampY(a) + up, z], [a, 0, b, 0, b, rampY(b) + up, a, rampY(a) + up]);
  return g;
}

/** The broad way up inside the north wing: earth and brick, with a wall toward the court that climbs with it. */
export function buildRamp(site, kit) {
  const k = kit('north', COURT.north, 0, -Math.PI / 2),
    f = kit('ramp', 0, 0, 0),
    up = 1.05,
    thick = x0 - COURT.north;
  // floor: brick treads set across the slope every metre, so that hooves do not slip
  const mid = (x0 + x1) / 2;
  f.tile(
    'brick_roof',
    sheet((u, v) => [mid + (u - 0.5) * WIDE, HEIGHT.roof * v, from - v * LONG], 1, 1, WIDE, Math.hypot(LONG, HEIGHT.roof)),
  );
  for (let z = from - 0.8; z > to + 0.3; z -= 1.0) f.tile('brick_plain', box(WIDE, 0.07, 0.13, { bevel: 0.02 }), mid, rampY(z) - 0.035, z);
  floor(f, 'paving', x1 - COURT.north + 0.1, door[0] - door[1] + 0.2, (x1 + COURT.north) / 2, 0.012, (door[0] + door[1]) / 2);

  // wall toward the court, with blind arches that grow with it
  k.tile('brick_plain', slopingWall(k, 0, up, to - 2, from));
  f.tile(
    'mud_plaster',
    (() => {
      const g = empty();
      quad(g, [x0, 0, from], [x0, 0, to], [x0, HEIGHT.roof + up, to], [x0, up, from], [0, 0, LONG, 0, LONG, HEIGHT.roof + up, 0, up]);
      return g;
    })(),
  );
  const y = (z) => rampY(z) + up,
    cap = COURT.north + thick / 2;
  f.tile(
    'mud_plaster',
    wornCap(thick, LONG, (d) => y(from - d)),
    cap,
    0,
    from,
  );
  const c = empty();
  quad(
    c,
    [to, y(to) - 0.24, 0.08],
    [from, y(from) - 0.24, 0.08],
    [from, y(from) + 0.06, 0.08],
    [to, y(to) + 0.06, 0.08],
    [0, 0, LONG, 0, LONG, 0.24, 0, 0.24],
  );
  k.tile('rope_band', c);
  const n = 6,
    step = LONG / n;
  for (let i = 0; i < n; i++) {
    const z = to + (i + 0.5) * step,
      room = rampY(z + step * 0.42) + up - 0.55,
      w = Math.min(3.3, step - 1.0);
    if (room < 1.25) {
      lampNiche(k, z, 0.62, 0.005, { real: false });
      continue;
    }
    const rise = Math.min(1.5, room * 0.36),
      spring = room - rise;
    k.tile('weave_brick', archFill({ aw: w, spring, rise, n: 14 }), z, 0, 0.012);
    archRing(k, 'brick_plain', w + 0.05, spring, rise, 0.075, z, 0, 0.03);
    if (room > 2.2) lampNiche(k, z, 1.45, 0.02, { real: i % 2 === 0 });
  }
  // the last stretch, where the ramp has reached the roof
  const e = COURT.west - (to - 2);
  if (Math.abs(e) > 0.01) {
    const a = COURT.west,
      b = to - 2 + 0.01;
    if (b > a) face(k, 'brick_plain', b - a, HEIGHT.roof + up, (a + b) / 2, 0, 0);
  }
  block(f, 'mud_plaster', thick, up + 0.14, to - ROOF.east, cap, HEIGHT.roof - 0.2, (to + ROOF.east) / 2);
  f.tile('mud_plaster', wornCap(thick, to - ROOF.east), cap, y(to), to);

  // piers at the foot, with a lantern on each
  for (const z of door) {
    block(f, 'brick_plain', thick, 3.1, 0.9, COURT.north + thick / 2, 0, z + (z === door[0] ? 0.45 : -0.45));
    block(f, 'brick_roof', thick + 0.2, 0.14, 1.1, COURT.north + thick / 2, 3.1, z + (z === door[0] ? 0.45 : -0.45));
    lampNiche(k, z + (z === door[0] ? 0.45 : -0.45), 1.6, 0.005, { real: true });
  }
  face(f, 'brick_plain', x1 - x0 + 1, HEIGHT.wall, mid, 0, door[0] + 0.02, Math.PI);
  hangingLantern(f.within(x1 - 1.2, 0, -196.4), 0, 3.35, 0, 4.15, { size: 1.7, intensity: 12, range: 11 });
  f.solid(box(1.5, 0.09, 0.09), { layer: 'log' }, x1 - 0.72, 4.13, -196.4);
  // outer wall beside the ramp: tall blind arches of patterned brick, every other one with a lamp
  for (let i = 0; i < 6; i++) {
    const z = from - 2.6 - i * 4.55,
      y = rampY(z + 1.6) + 0.5,
      h = Math.min(4.2, HEIGHT.wall - y - 0.7),
      m = f.within(x1 - 0.012, y, z, -Math.PI / 2);
    if (h < 1) continue;
    const rise = Math.min(1.4, h * 0.4);
    m.tile(i % 2 ? 'weave_brick' : 'bow_brick', archFill({ aw: 3.0, spring: h - rise, rise, n: 14 }));
    archRing(m, 'brick_plain', 3.06, h - rise, rise, 0.07, 0, 0, 0.01);
    if (i % 2 === 0) lampNiche(m, 0, Math.min(1.2, h - 0.75), 0.012, { real: true });
  }

  for (const [w, d, x, z] of [
    [thick, from - ROOF.east + 0.01, COURT.north + thick / 2, (from + ROOF.east) / 2],
    [thick, 0.9, COURT.north + thick / 2, door[0] + 0.45],
    [1.4, INN.east - INN.west, x1 + 0.7, (INN.east + INN.west) / 2],
    [x1 - COURT.north, 1.2, (x1 + COURT.north) / 2, door[0] + 0.6],
  ])
    f.collideBox(x, z, w, d);
  for (let z = from - 1; z > to; z -= 2) {
    f.block(COURT.north + thick / 2, 0, z, thick, rampY(z) + up, 2);
    f.block(mid, 0, z, WIDE, rampY(z), 2);
  }
}

/** The roof of the west wing in four pieces, around the opening of the stairs. */
function roofAround(k, { top, open, z0, z1 }) {
  const piece = (ax, bx, az, bz) => floor(k, 'brick_roof', bx - ax, bz - az, (ax + bx) / 2, HEIGHT.roof, (az + bz) / 2);
  piece(ROOF.south, top, INN.west, COURT.west);
  piece(open, x1, INN.west, COURT.west);
  piece(top, open, INN.west, z0);
  piece(top, open, z1, COURT.west);
}

/** Two quilts out of the lamplight, for whoever wants to see the stars; beside them the pupil's things. */
function starBed(k, { x, z, globe }, y) {
  rug(k, x, y, z, { w: 2.6, d: 2.5 });
  for (const s of [-0.5, 0.5]) {
    mattress(k, x + 0.1, y + 0.015, z + s, { w: 0.8, d: 1.85, turn: Math.PI / 2 });
    bolster(k, x + 0.98, y + 0.03, z + s, { len: 0.62, r: 0.09, turn: Math.PI / 2 });
  }
  quiltPile(k, x - 1.0, y + 0.02, z + 0.9, { count: 2, w: 0.7, d: 0.42 });
  k.solid(box(0.42, 0.22, 0.34, { bevel: 0.01 }), { layer: 'carved', tint: 0xc09070 }, globe.x, y, globe.z, 0.2);
  book(k, globe.x + 0.42, y + 0.012, globe.z + 0.05, { w: 0.19, d: 0.27, turn: 0.5 });
  papers(k, globe.x + 0.5, y + 0.01, globe.z - 0.32, { w: 0.24, d: 0.18, h: 0.02, turn: -0.3 });
}

/** The part of the roof one can ride on: a place to look at the sky. */
export function buildRoof(site, kit) {
  const k = kit('roof', 0, 0, 0),
    y = HEIGHT.roof,
    m = (ROOF.south + x1) / 2,
    w = x1 - ROOF.south;
  roofAround(k, STAIRS);
  floor(k, 'brick_roof', WIDE, to - COURT.west + 0.2, (x0 + x1) / 2, y, (to + COURT.west) / 2);
  k.block(m, y - 0.6, (COURT.west + INN.west) / 2, w, 0.6, COURT.west - INN.west);
  // what stands in the way: the low wall toward the court, the outer wall, the back gate
  const bay = BAYS.west.find((b) => b.what === 'stairs'),
    gap = [bay.at - bay.width / 2, bay.at + bay.width / 2];
  for (const [a, b] of [
    [ROOF.south, gap[0]],
    [gap[1], x0],
  ])
    k.collideBox((a + b) / 2, ROOF.east + 0.95, b - a, 1.9);
  k.collideBox(m, ROOF.west - 0.8, w + 2, 1.6);
  k.collideBox(ROOF.south - 0.8, (ROOF.east + ROOF.west) / 2, 1.6, ROOF.east - ROOF.west + 2);

  starBed(k, STAR_BED, y);

  // someone sleeps up here in summer: straw, a rug, water, a candle against the outer wall
  const z = ROOF.west + 0.75,
    x = -4.6;
  k.cloth(
    sheet((u, v) => [(u - 0.5) * 2.4, 0.012 + 0.006 * Math.sin(u * 11), (0.5 - v) * 1.35], 8, 4),
    { layer: 'carpetB' },
    x,
    y,
    z,
  );
  carpetRoll(k, x - 1.0, y, z - 0.1, { len: 1.1, r: 0.12, turn: Math.PI / 2 });
  candlestick(k, x + 0.85, y + 0.02, z - 0.2, { h: 0.32, lit: true });
  k.lamp(x + 0.85, y + 0.62, z, { color: 0xffa858, intensity: 3.2, range: 6, flicker: 0.2 });
  tray(k, x + 0.3, y + 0.02, z + 0.1, { r: 0.22 });
  cups(k, x + 0.36, y + 0.035, z + 0.15, 2);
  ewer(k, x + 0.2, y + 0.035, z - 0.05, { h: 0.26 });
  melon(k, x + 0.62, y + 0.02, z + 0.3, { r: 0.1 });
  k.collideBox(x, z, 2.6, 1.5);
  for (const [px, q] of [
    [17.5, 0.62],
    [18.2, 0.44],
    [18.0, 0.5],
  ])
    jar(k, px, y, z - 0.35 + (px % 0.3), { h: q, kind: 1 });
  k.collideBox(17.9, z - 0.3, 1.5, 0.9);
  for (const px of [13.2, -1.2]) lampNiche(k, px, y + 0.55, ROOF.west + 0.02, { real: px > 0 });
  // back of the great arch: three blind arches, so that it does not look like a box from up here
  for (const q of [-1, 0, 1]) {
    const m = k.within(IWAN.x + q * 2.5, y, COURT.west - 1.47, Math.PI);
    m.tile('weave_brick', archFill({ aw: 1.9, sill: 0.4, spring: 1.75, rise: 1.0, n: 12 }));
    archRing(m, 'brick_plain', 1.96, 1.75, 1.0, 0.06, 0, 0, 0.01);
  }
}
