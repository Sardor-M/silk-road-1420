import { archCurve, archFill, archWall, box, lathe, sheet, tube } from '../kit/shapes.js';
import { door } from '../kit/joinery.js';
import { LAYOUT } from '../../layout.js';

const { khanaqah: K } = LAYOUT;
export const PORTAL = { w: 18, h: 17.5, aw: 10, spring: 7.4, rise: 5.6, depth: 6.5 };
const WING = (K.width - PORTAL.w) / 2,
  WALL = 9.2,
  STEP = 0.27;
export const DOME = { z: -25, r: 9.2, drum: 12.4, top: K.height };

/** Uneven top of a wall under construction: courses of brick stepping up and down. */
function ragged(k, x0, x1, y, z, depth, fall) {
  const n = Math.max(2, Math.round((x1 - x0) / 0.9)),
    w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const h = Math.max(1, Math.round((fall((i + 0.5) / n) + k.rnd.around(0, 0.35)) / STEP)) * STEP;
    k.tile('brick_plain', box(w * 1.001, h, depth, { bevel: 0 }), x0 + (i + 0.5) * w, y, z);
  }
}
/** The small square holes that the scaffold beams leave in raw brickwork. */
function putlogs(k, x0, x1, ys, z) {
  for (const y of ys) {
    for (let x = x0; x <= x1; x += 2.4) k.solid(box(0.17, 0.17, 0.05, { bevel: 0 }), { layer: 'clay', tint: 0x1c140e }, x, y, z);
  }
}

/** Kit: front wall at z = 0 looking at the square, +x toward the street, so "left" is the rider's right. */
export function buildKhanaqah(k) {
  const { w, h, aw, spring, rise, depth } = PORTAL,
    half = w / 2;
  // portal, a little proud of the wings
  k.tile('brick_plain', archWall({ w, h, aw, spring, rise, depth, n: 26 }), 0, 0, 0.9);
  ragged(k, -half, half, h, 0.9 - 1.1, 2.2, (t) => 2.4 * Math.max(0, 1 - Math.abs(t - 0.72) * 2.6) + 0.2);
  k.tile(
    'brick_plain',
    archWall({ w: aw + 0.4, h: spring + rise + 0.6, aw: 3.2, spring: 3.0, rise: 1.9, depth: 0.5 }),
    0,
    0,
    0.9 - depth + 0.4,
  );
  door(k, 0, 0, 0.9 - depth + 0.1, { w: 3.2, h: 4.9 });

  // the finished half: glazed bands and panels up the +x side, thinning out toward the top
  const f = k.within(0, 0, 0.93),
    jamb = (half - aw / 2) / 2 + aw / 2;
  f.tile('strap_border', box(0.62, 15.2, 0.09, { bevel: 0.01 }), half - 0.36, 0.9, 0);
  f.tile('strap_border', box(0.5, 11.4, 0.09, { bevel: 0.01 }), aw / 2 + 0.36, 0.9, 0);
  f.tile('turquoise_glaze', box(0.1, 12.2, 0.12, { bevel: 0.02 }), half - 0.78, 0.9, 0);
  f.tile('turquoise_glaze', box(0.1, 11.4, 0.12, { bevel: 0.02 }), aw / 2 + 0.72, 0.9, 0);
  f.tile('girih_stars', box(2.0, 5.4, 0.06, { bevel: 0.01 }), jamb - 0.05, 1.2, 0);
  f.tile('bannai_diagonal', box(2.0, 3.8, 0.06, { bevel: 0.01 }), jamb - 0.05, 7.0, 0);
  for (let i = 0; i < 5; i++) {
    f.tile('bannai_diagonal', box(0.4, 0.5 + (0.9 * ((i * 3) % 4)) / 3, 0.06, { bevel: 0.01 }), jamb - 0.85 + i * 0.4, 10.8, 0);
  }
  f.tile('brick_plain', box(w + 0.1, 0.85, 0.2, { bevel: 0.03 }), 0, 0, 0);
  // the other half has only its first panel, and bare brick above
  f.tile('strap_border', box(0.62, 3.6, 0.09, { bevel: 0.01 }), -half + 0.36, 0.9, 0);
  f.tile('girih_stars', box(2.0, 2.1, 0.06, { bevel: 0.01 }), -jamb + 0.05, 1.2, 0);
  putlogs(k, -half + 1.2, -aw / 2 - 0.5, [4.7, 7.1, 9.5, 11.9, 14.3], 0.9);
  putlogs(k, -half + 1.2, half - 1, [15.6], 0.9);
  // turquoise rope moulding round half of the arch
  const rope = [];
  for (let i = 0; i <= 30; i++) {
    const t = Math.sin(((i / 30) * Math.PI) / 2);
    rope.push([(aw / 2) * (1 - t) + 0.0, spring + rise * archCurve(1 - t), 0.98]);
  }
  k.tile('turquoise_glaze', tube([[aw / 2, 0.9, 0.98], ...rope.slice(0, 24)], 0.14, 8));

  // wings: three bays, two storeys; the far one is still going up
  for (const s of [1, -1]) {
    const bay = WING / 3,
      done = s > 0;
    for (let i = 0; i < 3; i++) {
      const x = s * (half + (i + 0.5) * bay),
        up = done || i < 1;
      k.tile('brick_plain', archWall({ w: bay, h: 4.7, aw: 3.6, spring: 2.1, rise: 1.8, depth: 1.6 }), x, 0, 0);
      if (up) k.tile('brick_plain', archWall({ w: bay, h: WALL - 4.7, aw: 3.4, sill: 0.5, spring: 2.1, rise: 1.6, depth: 1.6 }), x, 4.7, 0);
      else ragged(k, x - bay / 2, x + bay / 2, 4.7, -0.8, 1.6, (t) => (i === 1 ? 2.6 - 1.7 * (s > 0 ? t : 1 - t) : 0.6));
      k.tile('brick_plain', box(bay, up ? WALL : 4.6, 0.6, { bevel: 0 }), x, 0, -1.9);
      if (done && i < 2) {
        k.tile(i ? 'bannai_diagonal' : 'girih_stars', archFill({ aw: 3.6, spring: 2.1, rise: 1.8 }), x, 0, -1.55);
        for (const e of [-1, 1]) k.tile('turquoise_glaze', box(0.09, 3.4, 0.05, { bevel: 0.01 }), x + e * 2.05, 0.9, 0.01);
      }
    }
    if (done) {
      k.tile('strap_border', box(WING * 0.66, 0.42, 0.08, { bevel: 0.01 }), half + WING * 0.33, WALL - 0.5, 0.02);
      ragged(k, half, half + WING, WALL, -0.8, 1.6, (t) => 0.9 - t * 0.6);
    }
    putlogs(k, s > 0 ? half + 0.6 : -half - WING + 0.6, s > 0 ? half + WING : -half, [4.45], 0.01);
  }
  // sides, back and the hall under the dome
  for (const s of [-1, 1]) {
    const x = s * (K.width / 2 - 0.6);
    k.tile('brick_plain', box(1.2, s > 0 ? WALL : 4.6, K.depth - 1.6, { bevel: 0 }), x, 0, -K.depth / 2 - 0.8);
  }
  k.tile('brick_plain', box(K.width, WALL, 1.2, { bevel: 0 }), 0, 0, -K.depth + 0.6);
  // piers stiffen the long outer walls
  for (let x = -K.width / 2 + 2.4; x < K.width / 2; x += 5.25) {
    k.tile('brick_plain', box(1, WALL - 0.7, 0.5, { bevel: 0 }), x, 0, -K.depth - 0.2);
  }
  for (const s of [-1, 1]) {
    for (let z = -4; z > -K.depth + 1; z -= 5.25) {
      k.tile('brick_plain', box(0.5, (s > 0 ? WALL : 4.6) - 0.7, 1, { bevel: 0 }), s * (K.width / 2 + 0.2), 0, z);
    }
  }
  k.tile('brick_plain', box(DOME.r * 2 + 3, 10.6, DOME.r * 2 + 3, { bevel: 0.05 }), 0, 0, DOME.z);
  dome(k);
  k.collideBox(0, -K.depth / 2, K.width, K.depth);
  k.collideBox(0, 0.4, w, 1.2);
}

/** Drum and dome. The shell stops at a different height all the way round, so the sky shows through. */
function dome(k) {
  const { r, drum, top, z } = DOME,
    d = k.within(0, 0, z),
    rise = top - drum;
  d.tile(
    'brick_plain',
    lathe(
      [
        [r + 0.5, 0],
        [r + 0.5, 0.5],
        [r, 0.6],
        [r, drum - 10.6],
      ],
      40,
    ),
    0,
    10.6,
    0,
  );
  d.tile(
    'turquoise_glaze',
    lathe(
      [
        [r + 0.09, 0],
        [r + 0.12, 0.05],
        [r + 0.12, 0.3],
        [r + 0.09, 0.35],
      ],
      40,
    ),
    0,
    drum - 0.5,
    0,
  );
  // height of the brickwork, 0..1 of the way over the top, by direction: highest at the back
  const edge = (a) => 0.45 + 0.2 * Math.cos(a + 2.6) + 0.07 * Math.sin(a * 3 + 1),
    at = (a, t, rr) => {
      const q = (t * Math.PI) / 2,
        out = Math.cos(q) ** 0.86 * rr,
        up = Math.sin(q) ** 1.05 * rise;
      return [Math.sin(a) * out, drum + up, Math.cos(a) * out];
    };
  const N = 64;
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2,
      a1 = ((i + 1) / N) * Math.PI * 2,
      t = Math.round((edge(a0) + k.rnd.around(0, 0.025)) * 26) / 26,
      arc = 2 * Math.PI * r;
    for (const [rr, flip] of [
      [r, false],
      [r - 0.55, true],
    ]) {
      d.tile(
        'brick_plain',
        shiftU(
          sheet((u, v) => at(a0 + (a1 - a0) * (flip ? 1 - u : u), v * t, rr), 1, 8, arc / N, t * 13),
          (i * arc) / N,
        ),
      );
    }
    d.tile(
      'brick_plain',
      sheet((u, v) => at(a0 + (a1 - a0) * u, t, r - 0.55 * v), 1, 1, 0.9, 0.55),
    );
    for (const [a, turn] of [
      [a0, 1],
      [a1, 0],
    ]) {
      d.tile(
        'brick_plain',
        sheet((u, v) => at(a, Math.max(0, t - 0.12) + v * 0.12, r - 0.55 * (turn ? 1 - u : u)), 1, 1, 0.55, 1),
      );
    }
  }
  // timber ribs that carry the bricks until the dome closes
  const wood = { layer: 'log', tint: 0xe0c8a8 };
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.1,
      line = [];
    for (let j = 0; j <= 12; j++) line.push(at(a, 0.12 + (j / 12) * 0.86, r - 0.75));
    d.solid(tube(line, 0.11, 6), wood);
  }
  for (const t of [0.5, 0.68, 0.84]) {
    const ring = [];
    for (let i = 0; i <= 28; i++) ring.push(at((i / 28) * Math.PI * 2, t, r - 0.75));
    d.solid(tube(ring, 0.075, 5), wood);
  }
  d.solid(
    tube(
      [
        [0, 8, 0],
        [0, top + 1.6, 0],
      ],
      0.16,
      8,
    ),
    wood,
  );
  d.solid(
    tube(
      [
        [-1.2, top + 0.4, 0],
        [1.2, top + 0.5, 0],
      ],
      0.06,
      6,
    ),
    wood,
  );
}
function shiftU(g, by) {
  for (let i = 0; i < g.uv.length; i += 2) g.uv[i] += by;
  return g;
}
