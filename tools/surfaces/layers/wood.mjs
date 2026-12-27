import { hash, perlin, fbm, cells, clamp, step, mix3, hex } from '../noise.mjs';
import { field, cavity, grit } from '../field.mjs';
import { paint, balance, raster, shade } from './common.mjs';
import * as draw from '../drawings.mjs';

/**
 * A board sawn along the trunk, a and b running 0..1 along and across it: the yearly rings are cut at a slant,
 * which gives the long arches of the grain, and bend round the knots.
 */
function board(a, b, seed, { rings = 15, knots = 2 } = {}) {
  const middle = 0.5 + (hash(1, 1, seed) - 0.5) * 1.1,
    turn = hash(1, 2, seed);
  let across = b,
    knot = 0;
  for (let k = 0; k < knots; k++) {
    if (hash(k, 3, seed) < 0.62) continue;
    let dx = a - hash(k, 4, seed);
    dx -= Math.round(dx);
    const dy = b - 0.15 - 0.7 * hash(k, 5, seed),
      size = 0.05 + 0.06 * hash(k, 6, seed),
      d = Math.hypot(dx * 5, dy) / size;
    across += Math.sign(dy || 1) * 0.055 * Math.exp(-d * 0.75);
    knot = Math.max(knot, step(1, 0.75, d));
  }
  const depth = 0.3 + (perlin(a, turn, 2, 1, seed + 7) + perlin(a, turn, 5, 1, seed + 8) * 0.3) * 0.32;
  const radius = Math.hypot(across - middle, depth) * rings + perlin(a, b, 7, 5, seed + 9) * 0.22;
  const t = radius - Math.floor(radius);
  return { ring: step(0.1, 0.85, t) * step(1, 0.93, t), knot, heart: clamp(1 - Math.abs(across - middle) * 1.4) };
}

/** Boards in a tile: 2.4 m long and 30 cm wide, the grain along u. The kit cuts every plank out of one of them. */
const BOARDS = 8;

/** Sawn boards that differ in tone and grain, split by drying, each nailed twice along its length. */
export function planks() {
  const hair = grit(26, 401, 0.7),
    soft = grit(60, 402, 2.4),
    check = grit(34, 403, 0.8),
    broad = grit(60, 404, 12);
  const within = (v) => {
    const row = Math.floor(v * BOARDS);
    return [row, v * BOARDS - row];
  };
  const wood = (read) =>
    field((u, v) => {
      const [row, f] = within(v);
      return board(u, f, 410 + row, { rings: 11 + 9 * hash(row, 2, 9), knots: 3 })[read];
    });
  const rings = wood('ring'),
    knots = wood('knot'),
    heart = wood('heart');
  const height = field((u, v, i) => {
    const [row, f] = within(v),
      gap = Math.min(f, 1 - f) + perlin(u, v, 14, BOARDS, 405) * 0.006,
      ends = 0.5 + 0.35 * (hash(row, 6, 9) - 0.5),
      line = Math.abs(f - ends - perlin(u, v, 10, 1, row) * 0.05),
      reach = Math.abs(u - hash(row, 5, 9)),
      split = step(1.8, 2.7, check[i]) * 0.7 + step(0.012, 0.004, line) * step(0.16, 0.1, reach);
    const body = 0.62 + (hash(row, 7, 9) - 0.5) * 0.1 + rings[i] * 0.11 + hair[i] * 0.03 + soft[i] * 0.015 + knots[i] * 0.06;
    return clamp((body - clamp(split) * 0.45) * step(0.006, 0.03, gap));
  });
  const lit = cavity(height, 4);
  return balance(
    paint((u, v, i) => {
      const [row, f] = within(v),
        tone = hash(row, 1, 9),
        red = hash(row, 3, 9);
      let c = mix3(hex(0x6f4f33), hex(0xa57f55), clamp(tone * 0.85 + soft[i] * 0.05 + broad[i] * 0.05));
      c = mix3(c, hex(0x84543a), red * 0.2 * heart[i]);
      c = mix3(c, hex(0x432b1a), rings[i] * 0.55);
      c = mix3(c, hex(0x2c1b11), knots[i] * 0.75);
      const nail = Math.min(
        ...[0.06, 0.56].flatMap((x) => [0.24, 0.76].map((y) => Math.hypot((u - x - hash(row, 8, 9) * 0.04) * BOARDS, f - y))),
      );
      c = mix3(c, hex(0x2a1c14), nail < 0.026 ? 0.9 : step(0.15, 0.02, nail) * 0.3);
      return { rgb: shade(c, 1 + hair[i] * 0.06 + clamp(lit[i] * 1.6, -0.7, 0.12)), h: nail < 0.024 ? height[i] + 0.12 : height[i] };
    }),
    0x795f43,
  );
}

/** The outside of a peeled poplar pole or a hewn beam: grain along v, long drying cracks, stubs of twigs. */
export function log() {
  const hair = grit(0.7, 421, 30),
    soft = grit(3, 422, 80),
    crack = grit(1, 423, 60),
    broad = grit(12, 424, 60);
  const knots = field((u, v) => {
    const c = cells(u, v, 4, 5, 425, 0.7);
    return c.id > 0.9 ? step(0.12, 0.05, Math.hypot(c.px, c.py * 0.55)) : 0;
  });
  const grain = field((u, v) => {
    const t = (u * 30 + fbm(u, v, 4, 1, 4, 426) * 1.7) % 1,
      k = t < 0 ? t + 1 : t;
    return step(0, 0.8, k) * step(1, 0.9, k);
  });
  const height = field((_u, _v, i) =>
    clamp(0.62 + broad[i] * 0.04 + soft[i] * 0.04 + hair[i] * 0.035 + grain[i] * 0.1 + knots[i] * 0.14 - step(1.7, 2.5, crack[i]) * 0.55),
  );
  const lit = cavity(height, 4);
  return balance(
    paint((_u, _v, i) => {
      let c = mix3(hex(0x7d5f40), hex(0xa58660), clamp(0.5 + soft[i] * 0.14 + broad[i] * 0.06));
      c = mix3(c, hex(0x4a3220), grain[i] * 0.45 + knots[i] * 0.6);
      return { rgb: shade(c, 1 + hair[i] * 0.06 + clamp(lit[i] * 1.6, -0.7, 0.12)), h: height[i] };
    }),
    0x83694b,
  );
}

/** Eight sawn trunk ends, 30 cm squares: rings round the heart, cracks from the middle outward, dirt in both. */
function trunkEnd(x, y, id) {
  const cx = 0.5 + (hash(id, 1, 440) - 0.5) * 0.16,
    cy = 0.5 + (hash(id, 2, 440) - 0.5) * 0.16,
    r = Math.hypot(x - cx, y - cy),
    a = Math.atan2(y - cy, x - cx) / (Math.PI * 2) + 0.5;
  const uneven = perlin(a, 0.5, 5, 1, 441 + id) * 0.05 + perlin(a, r, 16, 4, 451 + id) * 0.008,
    turn = (r + uneven * r * 2) * (26 + 12 * hash(id, 3, 440)),
    ring = step(0.2, 0.9, turn - Math.floor(turn));
  let crack = 0;
  for (let k = 0; k < 5; k++) {
    const at = (k + hash(id, 10 + k, 440)) / 5 + perlin(r, 0.5, 6, 1, 461 + id * 7 + k) * 0.02,
      off = Math.abs(((a - at + 1.5) % 1) - 0.5) * r * Math.PI * 2;
    crack = Math.max(crack, step(0.011, 0.002, off + r * 0.012 * (1 + (k % 3))) * step(0.02, 0.06, r));
  }
  return { ring, crack, r };
}

/** Engraved borders for metal in the upper half of the picture, sawn ends of beams in the lower half. */
export async function trims() {
  const frieze = await raster(draw.friezes(), 1.1),
    saw = grit(26, 471, 0.8),
    speck = grit(1.2, 472);
  return paint((u, v, i) => {
    if (v < 0.5) {
      const metal = step(0.25, 0.75, frieze.r(u, v));
      return { rgb: shade([1, 1, 1], 0.05 + metal * 0.81), h: 0.25 + metal * 0.45 };
    }
    const x = u * 4,
      y = (v - 0.5) * 4,
      id = Math.floor(x) + 4 * Math.floor(y),
      { ring, crack, r } = trunkEnd(x % 1, y % 1, id);
    let c = mix3(hex(0x9a7850), hex(0x5e4028), clamp(ring * 0.55 + step(0.12, 0, r) * 0.4 + speck[i] * 0.05));
    c = shade(c, 1 + saw[i] * 0.05);
    return { rgb: mix3(c, hex(0x1f140c), crack * 0.9), h: clamp(0.6 - ring * 0.1 - crack * 0.5 + saw[i] * 0.03) };
  });
}

/** Cut wood: dust stays in the hollows and hands polish the high parts. */
async function cut(drawing, softness, colours, average, floor) {
  const shape = await raster(drawing, softness),
    hair = grit(30, 431, 0.7),
    soft = grit(70, 432, 4),
    tool = grit(5, 433, 2);
  const relief = field((u, v) => shape.r(u, v));
  const height = field((u, v, i) => clamp(relief[i] * 0.86 + (hair[i] * 0.02 + tool[i] * 0.018) * (floor || step(0.3, 0.7, relief[i]))));
  const near = cavity(height, 5),
    wide = cavity(height, 22);
  const picture = paint((_u, _v, i) => {
    let c = mix3(colours[0], colours[1], clamp(0.35 + relief[i] * 0.4 + soft[i] * 0.08));
    c = mix3(c, hex(0xb9a07c), clamp(-wide[i] * 0.55) * floor);
    const k = 1 + hair[i] * 0.05 + clamp(near[i] * 1.4, -0.5, 0.22) + clamp(wide[i] * 0.45, -0.22, 0.12);
    return { rgb: shade(c, k * (floor || 0.03 + 0.97 * step(0.15, 0.7, relief[i]))), h: height[i] };
  });
  return balance(picture, average);
}
export const carved = () => cut(draw.carved(), 1.7, [hex(0x74573b), hex(0xb08d64)], 0x83694c, 1);
export const lattice = () => cut(draw.lattice(), 1.6, [hex(0x5b4028), hex(0xa17a4e)], 0x392a1a, 0);
