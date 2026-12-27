import { rng } from '../../../world/bazaar/kit/random.js';
import { COUNTRY, GATES, toLine } from '../layout.js';
import { inside, lengthOf, pointAt, smooth } from './lines.js';
import { STEPPE } from './soils.js';
import { WALL_LINE } from './townplan.js';

/**
 * The oasis round the town. Water from the Chirchik comes in from the north-east in dug canals that wind with the land,
 * and everything green lies along them. All lines are [x, z] and run downstream or away from the town.
 */
export const CANALS = [
  {
    half: 2.7,
    points: [
      [1750, 900],
      [1200, 640],
      [820, 470],
      [560, 330],
      [420, 292],
      [310, 236],
      [205, 212],
      [110, 196],
      [40, 206],
    ],
  },
  {
    half: 2.3,
    points: [
      [40, 206],
      [-50, 176],
      [-120, 138],
      [-210, 128],
      [-330, 84],
      [-470, 74],
      [-690, -14],
      [-960, -70],
      [-1500, -300],
    ],
  },
  {
    half: 2.3,
    points: [
      [560, 330],
      [452, 200],
      [404, 92],
      [386, -20],
      [352, -110],
      [300, -176],
      [208, -188],
      [120, -206],
      [20, -190],
    ],
  },
  {
    half: 2.0,
    points: [
      [20, -190],
      [-70, -160],
      [-160, -132],
      [-262, -168],
      [-420, -176],
      [-620, -270],
      [-980, -350],
      [-1500, -620],
    ],
  },
  {
    half: 2.0,
    points: [
      [1200, 640],
      [980, 330],
      [760, 120],
      [640, -90],
      [500, -300],
      [260, -390],
      [60, -400],
      [-260, -480],
      [-700, -640],
    ],
  },
  {
    half: 1.9,
    points: [
      [820, 470],
      [610, 520],
      [400, 440],
      [190, 420],
      [-60, 380],
      [-300, 420],
      [-620, 360],
      [-1100, 380],
    ],
  },
  {
    half: 1.5,
    points: [
      [205, 212],
      [180, 262],
      [204, 318],
      [170, 372],
      [190, 420],
    ],
  },
  {
    half: 1.4,
    points: [
      [386, -20],
      [440, -60],
      [482, -40],
      [560, -92],
      [640, -90],
    ],
  },
  {
    half: 1.3,
    points: [
      [120, -206],
      [98, -250],
      [130, -300],
      [96, -350],
      [60, -400],
    ],
  },
  {
    half: 1.3,
    points: [
      [-120, 138],
      [-150, 196],
      [-120, 250],
      [-170, 320],
      [-300, 420],
    ],
  },
  {
    half: 1.2,
    points: [
      [-262, -168],
      [-270, -240],
      [-230, -310],
      [-260, -400],
      [-260, -480],
    ],
  },
].map((canal) => ({ ...canal, points: smooth(canal.points, 9) }));

/** The caravan road goes on beyond the part one can walk, and tracks lead from the gates to the farms. */
export const TRACKS = [
  { half: 3.4, points: [...COUNTRY.points, [-430, -30], [-640, 40], [-900, 20], [-1400, 160], [-2000, 200]] },
  { half: 2.2, points: [GATES.east.at, [222, 196], [240, 240], [300, 330], [420, 380], [700, 420], [1300, 760]] },
  { half: 2.0, points: [GATES.north.at, [350, -30], [420, -8], [520, 60], [680, 70], [900, 200], [1400, 300]] },
  { half: 2.1, points: [GATES.west.at, [50, -160], [66, -200], [30, -290], [-40, -360], [-60, -520], [-260, -800]] },
  { half: 1.2, points: [GATES.small.at, [116, 172], [96, 204], [60, 280], [-20, 340], [-40, 460]] },
  {
    half: 1.1,
    points: [
      [-262, -38],
      [-300, -110],
      [-290, -190],
      [-400, -260],
      [-420, -420],
    ],
  },
  {
    half: 1.1,
    points: [
      [66, -200],
      [180, -240],
      [300, -220],
      [400, -160],
      [420, -8],
    ],
  },
].map((track) => ({ ...track, points: smooth(track.points, 9) }));

/** Farmsteads outside the wall: middle, heading, and number of houses. */
export const FARMS = [
  { x: 262, z: 258, heading: 0.5, houses: 3 },
  { x: 150, z: 236, heading: -0.3, houses: 2 },
  { x: 4, z: 232, heading: 0.4, houses: 2 },
  { x: -96, z: 176, heading: 2.7, houses: 2 },
  { x: 432, z: 26, heading: 1.2, houses: 2 },
  { x: 372, z: -146, heading: 0.9, houses: 2 },
  { x: 150, z: -226, heading: 0.2, houses: 3 },
  { x: -36, z: -210, heading: -0.4, houses: 1 },
  { x: -210, z: -178, heading: 0.3, houses: 2 },
  { x: -322, z: 116, heading: 0.4, houses: 2 },
];

/** Colours in linear light: stubble, lucerne, melons, ploughed earth, fallow, millet, cotton, young wheat. */
const CROPS = [
  [0.31, 0.24, 0.125],
  [0.125, 0.15, 0.058],
  [0.19, 0.185, 0.09],
  [0.2, 0.145, 0.09],
  [0.27, 0.212, 0.125],
  [0.235, 0.2, 0.085],
  [0.165, 0.17, 0.078],
  [0.15, 0.165, 0.07],
];

/** Trees farther than this from the middle of the town are only painted. */
const SHOWN = 400;
const TOWN = [140, 10];

/** Rows of long uneven strips on both sides of a canal, each running away from the water. */
function stripsAlong(r, { points, half }, strips) {
  const long = lengthOf(points);
  for (const side of [-1, 1]) {
    let from = half + 5;
    const rows = half > 1.8 ? 3 : 2;
    for (let row = 0; row < rows; row++) {
      const deep = r.range(48, 92) * (half > 1.8 ? 1 : 0.8),
        edge = (s, off) => {
          const p = pointAt(points, Math.min(long, Math.max(0, s))),
            q = pointAt(points, Math.min(long, Math.max(0, s + 24))),
            b = pointAt(points, Math.min(long, Math.max(0, s - 24))),
            dx = q.x - b.x,
            dz = q.z - b.z,
            l = Math.hypot(dx, dz) || 1,
            wave = 5 * Math.sin(s / 31 + row * 2 + side);
          return [p.x - (dz / l) * side * (off + wave), p.z + (dx / l) * side * (off + wave)];
        };
      let skew = r.around(0, 14);
      for (let s = 0; s < long;) {
        const wide = r.chance(0.2) ? r.range(20, 34) : r.range(7, 19),
          next = skew + r.around(0, 3.5),
          fade = Math.min(1, s / 60, (long - s) / 60);
        if (!r.chance(0.05 + row * row * 0.13) && fade > 0) {
          const far = from + deep * r.range(0.86, 1.04),
            shade = r.around(1, 0.13),
            colour = r.pick(CROPS).map((v, i) => v * shade * (1 - 0.2 * row) + STEPPE[i] * 0.2 * row);
          strips.push({
            corners: [edge(s, from), edge(s + wide, from), edge(s + wide + next, far), edge(s + skew, far)],
            colour,
            rows: r.pick([0, 0.05, 0.09, 0.13]),
            hedge: r.chance(0.3),
          });
        }
        skew = next;
        s += wide + (r.chance(0.14) ? 2.5 : 0.7);
      }
      from += deep + r.range(2, 6);
    }
  }
}

const PLANTED = ['orchard', 'orchard', 'orchard', 'vines', 'kitchen'];
/** Walled gardens, orchards and vineyards: the townspeople's close under the wall, others here and there along the water. */
function gardens(r) {
  const out = [];
  const add = (p, away, w, d) => {
    const x = p.x - p.dz * away,
      z = p.z + p.dx * away,
      close = out.some((g) => Math.hypot(g.x - x, g.z - z) < 0.41 * (g.w + w));
    if (close || !clear(x, z, Math.min(w, d) * 0.5)) return;
    out.push({ x, z, w, d, heading: Math.atan2(-p.dz, p.dx) + r.around(0, 0.13), kind: r.pick(PLANTED) });
  };
  for (const [off, step] of [
    [30, 27],
    [58, 33],
    [92, 40],
  ])
    for (let s = r.range(0, step); s < lengthOf(WALL_LINE); s += step * r.range(0.85, 1.35))
      if (r.chance(0.88)) add(pointAt(WALL_LINE, s), off + r.around(0, 5), step * r.range(0.72, 0.98), off * 0.16 + r.range(17, 27));
  for (const { points, half } of CANALS)
    for (const side of [-1, 1])
      for (let s = r.range(0, 60); s < lengthOf(points); s += r.range(34, 120)) {
        const d = r.range(22, 40);
        add(pointAt(points, s), side * (half + 7 + d / 2), r.range(22, 44), d);
      }
  return out;
}

/** Whether a garden of this size can lie here: off the water, the tracks, the town and the ground of the ride. */
function clear(x, z, room) {
  const near = ({ points, half }) => toLine(x, z, points) < half + room;
  return (
    !inside(x, z, WALL_LINE) &&
    toLine(x, z, WALL_LINE) > room + 7 &&
    !(x < 0 && z > -62 && z < 60) &&
    !CANALS.some(near) &&
    !TRACKS.some(near) &&
    !FARMS.some((f) => Math.hypot(f.x - x, f.z - z) < room + 16)
  );
}

/** Trees outside the wall: rows of poplars along the water, and orchards. */
function trees(r, plots) {
  const list = [],
    add = (kind, x, z, height) => list.push({ kind, x, z, height, painted: Math.hypot(x - TOWN[0], z - TOWN[1]) > SHOWN });
  for (const { points, half } of CANALS) {
    const long = lengthOf(points);
    for (const side of [-1, 1])
      for (let s = r.range(0, 20), left = 0; s < long; s += r.range(3.4, 5)) {
        // poplars stand in groups with gaps between them
        if (left-- < -r.range(6, 26)) left = r.int(8, 26);
        const p = pointAt(points, s),
          x = p.x - p.dz * side * (half + 1.8) + r.around(0, 0.5),
          z = p.z + p.dx * side * (half + 1.8) + r.around(0, 0.5);
        if (left < 0 || TRACKS.some((t) => toLine(x, z, t.points) < t.half + 1)) continue;
        if (r.chance(0.86)) add('poplar', x, z, r.range(9, 16));
        else add('elm', x, z, r.range(6, 9));
      }
  }
  for (const { x, z, w, d, heading, kind } of plots) {
    if (kind === 'kitchen' || kind === 'vines') continue;
    const s = Math.sin(heading),
      c = Math.cos(heading);
    for (let i = -w / 2 + 3; i < w / 2 - 2; i += 5.4)
      for (let j = -d / 2 + 3; j < d / 2 - 2; j += 5.4) {
        if (r.chance(0.12)) continue;
        const [a, b] = [i + r.around(0, 0.7), j + r.around(0, 0.7)];
        add(r.chance(0.8) ? 'apricot' : 'mulberry', x + c * a + s * b, z - s * a + c * b, r.range(3.8, 6.2));
      }
  }
  return list;
}

/** Fields, gardens and trees, the same every time. */
export function planCountry() {
  const r = rng('tashkent-oasis'),
    strips = [];
  for (const canal of [...CANALS].reverse()) stripsAlong(r, canal, strips);
  const plots = gardens(r);
  return { strips, gardens: plots, trees: trees(r, plots) };
}
