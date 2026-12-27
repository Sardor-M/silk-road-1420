import { EAST, Frame, NORTH, SOUTH, WEST } from '../kit/builder.js';
import { box2 } from '../kit/arch.js';
import { rect, reveal, wall } from '../kit/walls.js';
import { FLOOR, PORTAL, STAIR as S } from '../plan.js';

/** Height of the stair head. */
const HEAD = 2.5;
const STEP = (PORTAL.top - FLOOR) / S.steps,
  TURN = (Math.PI * 2) / S.around;
/** Direction of a step, seen from the middle of the shaft. The last one leaves toward -x, where the hood opens. */
const angle = (i) => Math.PI + (i - S.steps + 0.5) * TURN;

/** Where the feet are on step `i`, and which way somebody going up (way 1) or down (-1) looks: at the steps ahead. */
export function onStair(i, way) {
  const a = angle(i - 0.5),
    r = S.radius * 0.6,
    ahead = a + way * 1.15;
  return {
    x: S.x + Math.cos(a) * r,
    y: FLOOR + i * STEP,
    z: S.z + Math.sin(a) * r,
    heading: Math.atan2(Math.cos(ahead) - Math.cos(a), Math.sin(ahead) - Math.sin(a)),
  };
}

/** The winding stair in the thickness of the portal: 138 steps in the dark, with a slit of light at every turn. */
export function buildStair(b) {
  const treads = b.sheet('paving'),
    risers = b.sheet('brick_plain'),
    core = 0.2,
    R = S.radius;
  const point = (r, a, y) => [S.x + r * Math.cos(a), y, S.z + r * Math.sin(a)];
  for (let i = 0; i < S.steps; i++) {
    const a = angle(i) - TURN / 2,
      c = a + TURN,
      y = FLOOR + (i + 1) * STEP;
    const flat = (sheet, h, up) => {
      const at = (r, t, u) => sheet.add(point(r, t, h), [0, up, 0], u, r, r === core ? 0.4 : 0.75);
      sheet.quad(at(core, a, i * 0.4), at(R, a, i * 0.4), at(R, c, i * 0.4 + 0.5), at(core, c, i * 0.4 + 0.5));
    };
    flat(treads, y, 1);
    flat(risers, y - 0.24, -1);
    const n = [Math.sin(a), 0, -Math.cos(a)],
      up = (r, h, v) => risers.add(point(r, a, h), n, r, v, 0.6);
    risers.quad(up(core, y - 0.24, 0), up(R, y - 0.24, 0), up(R, y, 0.24), up(core, y, 0.24));
    const round = (r, side, v0, v1) => {
      const at = (t, h) => risers.add(point(r, t, h), [side * Math.cos(t), 0, side * Math.sin(t)], t * r, h, 0.5);
      risers.quad(at(a, y + v0), at(c, y + v0), at(c, y + v1), at(a, y + v1));
    };
    // the last turn runs up to the ceiling of the stair head, except where its door is
    const last = i >= S.steps - S.around,
      door = i === S.steps - 1 || i === S.steps - S.around;
    round(R, -1, -0.3, last ? PORTAL.top + (door ? 0 : HEAD) - y : 2.8);
    round(core, 1, -0.3, last ? PORTAL.top + 0.9 - y : 2.8);
    if (i % S.around === 6) {
      const g = b.sheet('glow'),
        at = (t, h) => g.add(point(R - 0.02, t, h), [-Math.cos(t), 0, -Math.sin(t)], 0, 0);
      g.quad(at(a + 0.18, y + 1.3), at(a + 0.3, y + 1.3), at(a + 0.3, y + 1.9), at(a + 0.18, y + 1.9));
    }
  }
}

const RAIL = { high: 0.55, thick: 0.4 };
/** A low wall around the roof, so that nobody walks off it at night. */
export function buildParapet(b) {
  const y = PORTAL.top,
    { high, thick } = RAIL,
    x = PORTAL.half - 0.05,
    z0 = -PORTAL.depth + 0.05,
    z1 = -0.05,
    roof = b.sheet('brick_roof');
  const sides = [
    [[0, 0, z1], EAST, x],
    [[0, 0, z0], WEST, x],
    [[x, 0, (z0 + z1) / 2], NORTH, (z1 - z0) / 2],
    [[-x, 0, (z0 + z1) / 2], SOUTH, (z1 - z0) / 2],
  ];
  for (const [origin, facing, half] of sides) {
    const f = new Frame(origin, facing),
      inner = new Frame(
        f.at(0, 0, -thick),
        f.n.map((v) => -v),
      );
    rect(b, 'brick_plain', f, -half, y, half, y + high);
    rect(b, 'brick_plain', inner, -half, y, half, y + high, { ao: 0.8 });
    const top = (u, n) => roof.add(f.at(u, y + high, n), [0, 1, 0], u, n);
    roof.quad(top(-half, 0), top(half, 0), top(half, -thick), top(-half, -thick));
  }
}

/** The little brick house on the roof over the head of the stair. Its door looks along the roof. */
export function buildStairHead(b) {
  const y = PORTAL.top,
    w = S.radius + 0.35,
    h = HEAD,
    x0 = S.x - w,
    x1 = S.x + w,
    z0 = S.z - w,
    z1 = S.z + w;
  const door = box2(-0.55, y, 0.55, y + 2.05),
    front = new Frame([x0, 0, S.z], SOUTH);
  wall(b, 'brick_plain', front, box2(-w, y, w, y + h), [door]);
  reveal(b, 'brick_plain', front, [door[0], door[3], door[2], door[1]], 0, -0.4, { ao1: 0.4 });
  rect(b, 'brick_plain', new Frame([x1, 0, S.z], NORTH), -w, y, w, y + h);
  rect(b, 'brick_plain', new Frame([S.x, 0, z1], EAST), -w, y, w, y + h);
  rect(b, 'brick_plain', new Frame([S.x, 0, z0], WEST), -w, y, w, y + h);
  const ceiling = b.sheet('wood_carved'),
    under = (x, z) => ceiling.add([x, y + h, z], [0, -1, 0], x, z, 0.4);
  ceiling.quad(under(x0, z0), under(x1, z0), under(x1, z1), under(x0, z1));
  const s = b.sheet('brick_roof'),
    top = [S.x, y + h + 0.9, S.z],
    corners = [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
    ];
  corners.forEach(([x, z], i) => {
    const [p, q] = corners[(i + 1) % 4],
      n = [((x + p) / 2 - S.x) * 0.6, 0.8, ((z + q) / 2 - S.z) * 0.6];
    s.tri(s.add([x, y + h, z], n, 0, 0), s.add([p, y + h, q], n, 2 * w, 0), s.add(top, n, w, w));
  });
}
