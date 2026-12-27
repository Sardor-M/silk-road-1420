import { archWall, lathe, mudBox, sheet } from '../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../world/bazaar/kit/joinery.js';
import { noise3, rng } from '../../../world/bazaar/kit/random.js';
import { EARTH } from './parts.js';
import { GATES } from '../layout.js';
import { lengthOf, pointAt } from './lines.js';
import { WALL_LINE } from './townplan.js';

export const WALL_HIGH = 7.2;
/** Height of the walk behind the battlements, and how far behind the inner face it runs. */
export const WALK = { y: WALL_HIGH - 1.3, from: 0.95, to: 3.0 };
/** One layer of rammed earth. */
const LIFT = 0.92;
/** Cross-section, from the town side over the walk and down outside: depth behind the inner face, height. */
const SECTION = [
  [0, -0.4],
  [WALK.from, WALK.y],
  [WALK.to, WALK.y],
  [3.05, WALL_HIGH],
  [3.75, WALL_HIGH],
  [4.9, -0.4],
];

export function merlon(k, x, y, z) {
  k.solid(mudBox(0.78, 0.85, 0.5, 0.35, false), { layer: 'mud', tint: 0xf4e8d8, warp: 0.09, shift: shift(k) }, x, y, z);
  k.solid(mudBox(0.46, 0.3, 0.42, 0.25, false), { layer: 'mud', tint: 0xf4e8d8, warp: 0.09 }, x, y + 0.82, z);
}

/** Round tower that narrows upward, with rings where each layer of earth was rammed. */
export function tower(k, x, z, r, h) {
  const prof = [[r * 1.1, -0.4]];
  for (let y = 0.35; y < h; y += LIFT) {
    const t = y / h,
      q = r * (1.1 - 0.24 * t);
    prof.push([q, y], [q - 0.045, y + 0.05]);
  }
  prof.push([r * 0.86, h], [r * 0.6, h + 0.02], [r * 0.58, h - 0.7], [0, h - 0.7]);
  k.solid(lathe(prof, 22, { wobble: 0.035, seed: x }), { layer: 'mud', tint: EARTH[1], warp: 0.12, shift: shift(k) }, x, 0, z);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283;
    merlon(k.within(x + Math.sin(a) * r * 0.72, h - 0.05, z + Math.cos(a) * r * 0.72, a), 0, 0, 0);
  }
}

/**
 * One stretch of wall, worn by rain: grooves run down it and the top is ragged. `along` is its middle on the way
 * round the town, `step` the length of its smallest pieces.
 */
export function stretch(k, len, along, step = 0.7) {
  const rows = [];
  SECTION.forEach(([d, y], i) => {
    // the slopes get a row at the foot and head of every layer
    if (i && Math.abs(y - SECTION[i - 1][1]) > 2) {
      const [pd, py] = SECTION[i - 1],
        n = Math.round(Math.abs(y - py) / LIFT);
      for (let q = 1; q < n; q++)
        for (const e of [-0.02, 0.02]) {
          const t = q / n + e;
          rows.push([pd + (d - pd) * t, py + (y - py) * t, e < 0 === y > py ? 0.05 : 0]);
        }
    }
    rows.push([d, y, 0]);
  });
  const at = (u, v) => {
    const f = v * (rows.length - 1),
      i = Math.min(rows.length - 2, Math.floor(f)),
      t = f - i,
      [d0, y0, s0] = rows[i],
      [d1, y1, s1] = rows[i + 1],
      x = (u - 0.5) * (len + 0.05),
      w = along - x;
    const rain = Math.max(0, noise3(w * 1.1, 3, 7)) * 0.34 * Math.max(0, (y0 + (y1 - y0) * t) / WALL_HIGH),
      worn = y0 > WALL_HIGH - 1 || y1 > WALL_HIGH - 1 ? noise3(w * 0.5, 9, 2) * 0.35 : 0;
    const side = i < rows.length / 2 ? -1 : 1; // out of the wall on either face
    return [x, y0 + (y1 - y0) * t + worn, -(d0 + (d1 - d0) * t) - side * (s0 + (s1 - s0) * t) + side * rain];
  };
  k.solid(sheet(at, Math.max(2, Math.round(len / step)), rows.length - 1, len, 17), {
    layer: 'mud',
    tint: EARTH[k.rnd.int(0, 2)],
    warp: 0.09,
    shift: shift(k),
  });
  for (let x = -len / 2 + 0.6; x < len / 2; x += 1.35) if (k.rnd.chance(0.86)) merlon(k, x, WALL_HIGH - 0.1, -3.4);
}

const chunkAt = (x, z) => `filler-wall${x > 150 ? 'n' : 's'}${z > 12 ? 'e' : 'w'}`;

/** A gate that is only seen from outside the ride: an arch between two unequal towers. */
function farGate(site, name, { wide, high }, x, z, heading) {
  const k = site.kit(chunkAt(x, z), x, z, heading, name),
    r = k.rnd,
    w = wide + 4.6,
    brick = { layer: 'brickmud', tint: 0xf0dcc0, warp: 0.05 };
  k.solid(archWall({ w, h: high, aw: wide, spring: high * 0.4, rise: high * 0.24, depth: 6.4, n: 10 }), brick, 0, -0.1, 0);
  for (const q of [-0.35, -6.0]) for (let i = 0; i < 6; i++) merlon(k, ((i + 0.5) / 6 - 0.5) * w, high - 0.1, q);
  if (wide > 4) for (const s of [-1, 1]) tower(k, s * (w / 2 + 1.2), -6.2, r.range(2.2, 3.5), high + r.range(0.4, 2.2));
  if (name === 'north') k.solid(mudBox(w * 0.6, 2.4, 3.4, 1.6), { layer: 'mud', tint: EARTH[1], warp: 0.06 }, 0, high - 0.2, -3.2);
}

/** The rest of the wall, following the land round the town. Its height and its towers differ from stretch to stretch. */
export function buildFarWall(site) {
  const long = lengthOf(WALL_LINE),
    r = rng('town wall'),
    gates = Object.entries(GATES).map(([name, gate]) => {
      const s = travelled(WALL_LINE, gate.at);
      return { name, ...gate, from: s - gate.wide / 2 - 2.1, to: s + gate.wide / 2 + 2.1, s };
    }),
    turn = ({ dx, dz }) => Math.atan2(-dz, dx) + Math.PI;
  for (const gate of gates) {
    const p = pointAt(WALL_LINE, gate.s);
    farGate(site, gate.name, gate, p.x, p.z, turn(p));
  }
  let toTower = 14;
  for (let s = 0, i = 0; s < long - 0.5; i++) {
    const inGate = gates.find((g) => s >= g.from - 0.1 && s < g.to);
    if (inGate) {
      s = inGate.to;
      continue;
    }
    const next = Math.min(long, ...gates.filter((g) => g.from > s).map((g) => g.from)),
      len = next - s < 14 ? next - s : r.range(7, 11),
      p = pointAt(WALL_LINE, s + len / 2),
      // both ends meet the straight wall by the south gate, which keeps its height
      ends = Math.min(1, s / 40, (long - s) / 40),
      high = 1 + ends * (0.13 * Math.sin(s / 47) + 0.09 * Math.sin(s / 17 + 2) - 0.04),
      k = site.kit(chunkAt(p.x, p.z), p.x, p.z, turn(p), `far${i}`);
    stretch(k.within(0, 0, 0, 0, [1, high, 1]), len + 0.9, 200 + s, 1.5);
    toTower -= len;
    if (toTower < 0) {
      const size = r.pick([2.3, 2.7, 3.1, 3.4, 4.3]);
      tower(k, 0, -4 - (size - 3) * 0.5, size, WALL_HIGH * high + r.range(0.3, 1.1) + (size > 4 ? 1.8 : 0));
      toTower = r.range(17, 48);
    }
    s += len;
  }
}

/** How far along a line the point nearest to `at` lies. */
function travelled(line, [x, z]) {
  let best = Infinity,
    found = 0;
  for (let s = 0, long = lengthOf(line); s < long; s += 0.5) {
    const p = pointAt(line, s),
      away = Math.hypot(p.x - x, p.z - z);
    if (away < best) {
      best = away;
      found = s;
    }
  }
  return found;
}
