import { rng } from '../../../world/bazaar/kit/random.js';
import { GATES, LANE, MARKET, SQUARE, TOWN_WALL, toLine } from '../layout.js';
import { inside, lengthOf, pointAt, smooth } from './lines.js';

/** The part of the town that is only seen from roofs and from the air: streets, dead ends, building plots. */

const { x0, x1, yard } = MARKET;
/** The town wall seen from above, closed by the straight stretch at the south gate. */
export const WALL_LINE = smooth(TOWN_WALL, 6);

/** Streets from the lane, the square and the market to the gates, and between them. */
const STREETS = [
  { half: 2.7, points: [[206, 104], [212, 122], [206, 142], [214, 160], GATES.east.at] },
  { half: 2.6, points: [[214, 22], [232, 10], [250, 6], [274, -12], [292, -16], GATES.north.at] },
  { half: 2.5, points: [[60, -22], [72, -44], [64, -70], [72, -96], [58, -114], GATES.west.at] },
  { half: 2.2, points: [[58, 40], [74, 58], [82, 84], [104, 104], [108, 126], GATES.small.at] },
  {
    half: 1.9,
    points: [
      [60, 22],
      [92, 17],
      [126, 24],
      [152, 19],
      [172, 34],
      [186, 58],
      [184, 84],
      [206, 104],
    ],
  },
  {
    half: 1.9,
    points: [
      [72, -44],
      [100, -33],
      [128, -38],
      [156, -28],
      [186, -36],
      [214, -26],
      [232, 10],
    ],
  },
  {
    half: 1.7,
    points: [
      [104, 104],
      [132, 92],
      [160, 100],
      [184, 84],
    ],
  },
  {
    half: 1.7,
    points: [
      [128, -38],
      [138, -62],
      [130, -88],
      [146, -104],
    ],
  },
  {
    half: 1.6,
    points: [
      [232, 10],
      [240, 38],
      [256, 60],
      [250, 92],
      [262, 118],
    ],
  },
  {
    half: 1.6,
    points: [
      [186, -36],
      [196, -62],
      [222, -74],
      [246, -66],
      [270, -48],
      [274, -12],
    ],
  },
].map((street) => ({ ...street, points: smooth(street.points, 5) }));

/** Large buildings: middle, where the front looks, and size. */
export const LANDMARKS = {
  mosque: { x: 146, z: 63, heading: 1.0, w: 34, d: 44 },
  bath: { x: 112, z: 47, heading: 2.2, w: 17, d: 15 },
  smallBath: { x: 92, z: -56, heading: -0.5, w: 13, d: 12 },
  garden: { x: 268, z: 32, heading: -1.5, w: 34, d: 30 },
  richHouse: { x: 170, z: -62, heading: 0.25, w: 38, d: 32 },
  inn: { x: 236, z: -46, heading: 2.9, w: 28, d: 28 },
};
/** Little squares where streets meet: middle and radius. */
export const OPEN = [
  [74, 57, 8],
  [128, 27, 7],
  [72, -44, 8],
  [130, -40, 6.5],
  [232, 10, 9],
  [207, 104, 7],
  [106, 106, 7],
  [252, 92, 6],
];

/** One cell for every square metre, so that nothing is built twice in one spot. */
const FROM = [-22, -150],
  SIZE = [360, 340];
class Ground {
  cells = new Uint8Array(SIZE[0] * SIZE[1]);
  taken(x, z) {
    const i = Math.round(x) - FROM[0],
      j = Math.round(z) - FROM[1];
    return i < 0 || j < 0 || i >= SIZE[0] || j >= SIZE[1] || this.cells[j * SIZE[0] + i] > 0;
  }
  take(x, z, taken = 1) {
    this.cells[(Math.round(z) - FROM[1]) * SIZE[0] + Math.round(x) - FROM[0]] = taken;
  }
  fill(test) {
    for (let j = 0; j < SIZE[1]; j++) for (let i = 0; i < SIZE[0]; i++) if (test(i + FROM[0], j + FROM[1])) this.cells[j * SIZE[0] + i] = 1;
  }
  /** Everything within `half` metres of a line. */
  sweep(points, half) {
    for (let s = 0, long = lengthOf(points); s <= long; s += 0.8) {
      const { x, z } = pointAt(points, s);
      this.disc(x, z, half);
    }
  }
  disc(x, z, r) {
    for (let i = -Math.ceil(r); i <= r + 1; i++)
      for (let j = -Math.ceil(r); j <= r + 1; j++) {
        const px = Math.round(x) + i,
          pz = Math.round(z) + j;
        if (Math.hypot(px - x, pz - z) < r) this.take(px, pz);
      }
  }
  /** Calls visit(x, z) all over a turned rectangle. */
  static over({ x, z, heading, w, d }, visit) {
    const s = Math.sin(heading),
      c = Math.cos(heading),
      nx = Math.ceil(w / 0.7),
      nz = Math.ceil(d / 0.7);
    for (let i = 0; i <= nx; i++)
      for (let j = 0; j <= nz; j++) {
        const right = (i / nx - 0.5) * w,
          out = (j / nz - 0.5) * d;
        if (visit(x + c * right + s * out, z - s * right + c * out) === false) return false;
      }
    return true;
  }
  free(plot) {
    return Ground.over({ ...plot, w: plot.w - 0.4, d: plot.d - 0.4 }, (x, z) => !this.taken(x, z));
  }
  /** Takes a little less than the plot, so that neighbours can share a wall. */
  build(plot, taken = 1) {
    Ground.over({ ...plot, w: plot.w - 1, d: plot.d - 1 }, (x, z) => this.take(x, z, taken));
  }
}

const toRect = (x, z, ax, bx, az, bz) => Math.hypot(Math.max(ax - x, 0, x - bx), Math.max(az - z, 0, z - bz));
/** The streets one can walk in, with the houses along them. */
const built = (x, z) =>
  toLine(x, z, LANE.points) < 16.8 ||
  toRect(x, z, x0, x1, -8, 8) < 2.3 ||
  toRect(x, z, yard.x0, yard.x1, yard.z, 0) < 2.4 ||
  toRect(x, z, SQUARE.x0, SQUARE.x1, SQUARE.z0, SQUARE.z1) < 13.4;

const nearest = (x, z, streets) => {
  let best = Infinity;
  for (const { points } of streets) for (const [px, pz] of points) best = Math.min(best, Math.hypot(px - x, pz - z));
  return best;
};
/** Narrow lanes branch off, wind a little, and end at somebody's door or in the next street. */
function growLanes(r, streets, allowed) {
  for (let tries = 0; tries < 800; tries++) {
    const from = r.pick(streets),
      start = pointAt(from.points, r.range(4, lengthOf(from.points) - 4)),
      side = r.pick([-1, 1]);
    let turn = Math.atan2(start.dx * side, -start.dz * side) + r.around(0, 0.3),
      x = start.x,
      z = start.z;
    const line = [[x, z]],
      most = r.range(24, 85),
      others = streets.filter((s) => s !== from);
    for (let gone = 4; gone < most; gone += 4) {
      turn += r.around(0, 0.2);
      x += Math.sin(turn) * 4;
      z += Math.cos(turn) * 4;
      if (!allowed(x, z)) break;
      const near = nearest(x, z, others);
      if (near < 15 || (gone > 16 && nearest(x, z, [from]) < 15)) {
        if (near < 6 && gone > 20) line.push([x, z]);
        else if (gone < 14) line.length = 1;
        if (near >= 6 && gone > 24 && r.chance(0.5)) continue;
        break;
      }
      line.push([x, z]);
    }
    if (line.length > 5) streets.push({ half: r.range(1.1, 1.6), points: line });
  }
}

/** Houses side by side along a street; some turn their back to it, others the wall of their yard. */
function alongStreet(r, ground, { points, half }, plots) {
  const long = lengthOf(points);
  for (const side of [-1, 1])
    for (let s = 2; s < long - 2;) {
      let step = 1.5;
      const at = pointAt(points, s);
      for (const [w, d] of [
        [r.range(9, 14), r.range(11, 15.5)],
        [r.range(8, 10.5), r.range(9, 11.5)],
        [7.2, 7.6],
      ]) {
        const { x, z, dx, dz } = pointAt(points, Math.min(long, s + w / 2)),
          off = side * (half + 0.5 + d / 2),
          away = Math.atan2(-dz * side, dx * side),
          onStreet = r.chance(0.5);
        const plot = { x: x - dz * off, z: z + dx * off, heading: onStreet ? away : away + Math.PI, w, d, onStreet };
        if (!ground.free(plot) || Math.abs(at.dx * dz - at.dz * dx) > 0.3) continue;
        ground.build(plot);
        plots.push(plot);
        step = w + (r.chance(0.12) ? 1.6 : 0.15);
        break;
      }
      s += step;
    }
}

/** Lets a plot spread to each side until it meets something or is large enough. */
function spread(ground, plot, most) {
  const s = Math.sin(plot.heading),
    c = Math.cos(plot.heading),
    open = new Set([0, 1, 2, 3]);
  while (open.size)
    for (const side of open) {
      const across = side < 2,
        sign = side % 2 ? 1 : -1,
        shift = sign * 0.35,
        next = {
          ...plot,
          w: plot.w + (across ? 0.7 : 0),
          d: plot.d + (across ? 0 : 0.7),
          x: plot.x + shift * (across ? c : s),
          z: plot.z + shift * (across ? -s : c),
        };
      if (next.w > most.w || next.d > most.d || !ground.free(next)) open.delete(side);
      else Object.assign(plot, next);
    }
  return plot;
}

/** What is left between the streets fills up with houses that follow the nearest one. */
function between(r, ground, streets, plots) {
  const corners = streets.flatMap(({ points }) =>
    points.slice(1).map(([x, z], i) => ({ x, z, heading: Math.atan2(points[i][1] - z, x - points[i][0]) })),
  );
  for (let i = 0; i < 26000; i++) {
    const x = r.range(-10, 330),
      z = r.range(-145, 175);
    if (ground.taken(x, z)) continue;
    let near = null,
      best = Infinity;
    for (const corner of corners) {
      const away = (corner.x - x) ** 2 + (corner.z - z) ** 2;
      if (away < best) {
        best = away;
        near = corner;
      }
    }
    const small = i < 9000 ? 6.6 : i < 16000 ? 5 : 3.2,
      plot = { x, z, heading: near.heading + r.int(0, 3) * (Math.PI / 2) + r.around(0, 0.06), w: small, d: small };
    if (!ground.free(plot)) continue;
    spread(ground, plot, { w: r.range(8.5, 14), d: r.range(9.5, 15) });
    ground.build(plot);
    plots.push(plot);
  }
}

/** Returns { streets, plots }: the same town every time. */
export function planTown() {
  const r = rng('tashkent-plan'),
    ground = new Ground(),
    streets = [...STREETS],
    plots = [];
  ground.fill((x, z) => built(x, z) || !inside(x, z, WALL_LINE));
  ground.sweep(WALL_LINE, 4.2);
  for (const mark of Object.values(LANDMARKS)) ground.build({ ...mark, w: mark.w + 3.6, d: mark.d + 4.6 });
  growLanes(r, streets, (x, z) => !ground.taken(x, z));
  for (const [x, z, size] of OPEN) ground.disc(x, z, size);
  for (const { points, half } of streets) ground.sweep(points, half);
  for (const street of streets) alongStreet(r, ground, street, plots);
  for (const plot of plots) {
    ground.build(plot, 0);
    spread(ground, plot, { w: plot.w + 2.5, d: plot.d + 4 });
    ground.build(plot);
  }
  between(r, ground, streets, plots);
  return { streets, plots };
}
