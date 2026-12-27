import { LAYOUT } from '../layout.js';
import { fbm, noise2, smoothstep, lerp } from '../../../world/landscape/noise.js';
import { FLOW, ridges, riverBed } from './bars.js';
import { POOL, toLine, trodden } from './paths.js';

/** The shape of the land. Water stands at y = 0 everywhere; whatever is lower is river bed. */
const { ferry, ford, road, caravan } = LAYOUT;
/** The river's line: x for each metre of z. */
const TILT = -0.4;
export { FLOW };
/** Deeper than this a camel will not go. */
const TOO_DEEP = 0.64;
/** And deeper than this nobody wades. */
const WAIST = 0.52;

const line = (z) => -172 + TILT * (z + 80);
const wander = (z) => 9 * Math.sin((z + 80) / 95) * smoothstep(20, 120, Math.abs(z + 80));
const ragged = (z) => (9 * noise2(z / 31, 2, 12) + 4 * noise2(z / 11, 7, 12)) * smoothstep(-40, -14, z);
/** Metres that the river has eaten into its banks, away from the crossing. */
const bites = (z, seed) =>
  (5 * noise2(z / 21, 5, seed) + 2.2 * noise2(z / 7.5, 9, seed)) * (smoothstep(-110, -126, z) + smoothstep(-46, -28, z));
/** x of the north bank. East of the shallows the river opens out toward the sunrise. */
const northBank = (z) =>
  line(z) + wander(z) + ragged(z) + bites(z, 37) + 150 * smoothstep(-70, -22, z) + 26 * Math.sin(z / 210) * smoothstep(60, 300, z);
const southBank = (z) => line(z) + wander(z) - bites(z, 55) - 74 - 85 * smoothstep(-45, 220, z) - 30 * smoothstep(-300, -700, z);
/** Where the shallows end and the reed beds begin, north of the river. */
export const reedEdge = (z) => -14 + TILT * (z + 156) + 5 * noise2(z / 17, 3, 5);
const channelA = (z) => -36 + TILT * (z + 146) + 4 * Math.sin(z / 23);
const channelB = (z) => -88 + TILT * (z + 98) + 5 * Math.sin(z / 31 + 1);
/** z of the slough that cuts the landing off from the reeds behind it, from the river to the second side channel. */
const slough = (x) => -133 - 0.2 * (x + 120) + 5 * Math.sin(x / 11) + 2 * noise2(x / 6, 4, 13);

/** The road runs on past both ends, so that it never stops in plain sight. */
const TRACKS = [[[-26, 78], [-10, 34], ...road, [-311, -215], [-298, -300]], caravan.slice(8)];
const SECTIONS = TRACKS.flatMap((points) => points.slice(1).map((end, i) => [points[i], end])),
  CELL = 16,
  nearby = new Map();
/** The sections of track that can be the nearest one somewhere in a square cell of the map. */
function sectionsIn(i, j) {
  const all = SECTIONS.map((section) => [toLine(section, (i + 0.5) * CELL, (j + 0.5) * CELL), section]);
  const reach = Math.min(...all.map(([far]) => far)) + CELL * Math.SQRT2;
  return all.filter(([far]) => far <= reach).map(([, section]) => section);
}
/** Metres to the nearest trodden track. */
export function toTrack(x, z) {
  const i = Math.floor(x / CELL),
    j = Math.floor(z / CELL),
    key = i * 65536 + j;
  let sections = nearby.get(key),
    near = 1e9;
  if (!sections) nearby.set(key, (sections = sectionsIn(i, j)));
  for (const section of sections) near = Math.min(near, toLine(section, x, z));
  return near;
}

const slope = (f, z) => (f(z + 1) - f(z - 1)) / 2;
/** Bays and spits where the bank runs along x, east of the ford. */
const bays = (x, z) => (11 * noise2(x / 27, 4, 19) + 4 * noise2(x / 9, z / 16, 23)) * smoothstep(-176, -150, x) * smoothstep(-84, -66, z);
/** Metres into the main river, negative on land. */
export function intoRiver(x, z) {
  const along = z + bays(x, z),
    n = (northBank(along) - x) / Math.hypot(1, slope(northBank, along));
  const s = (x - southBank(z)) / Math.hypot(1, slope(southBank, z));
  // the corner below the ford is worn round
  const worn = 8 * Math.exp(-((x + 171) ** 2 + (z + 66) ** 2) / 70);
  return Math.min(n, s) + worn;
}
export const isNorth = (x, z) => x > (northBank(z) + southBank(z)) / 2;

/** The side channels and the slough, cut into ground of height h. */
function carve(x, z, h, small, share) {
  const deep = 0.9 * smoothstep(-166, -183, z);
  for (const [mid, half, bed] of [
    [channelA(z), 9, -0.36],
    [channelB(z), 10, -0.43],
  ]) {
    const inside = smoothstep(half + 5, half - 4, Math.abs(x - mid) + 2.4 * noise2(x / 10, z / 10, 41));
    h = lerp(h, bed - deep + 0.05 * small, inside * share);
  }
  const aside = Math.abs(z - slough(x)) + 1.2 * noise2(x / 5, z / 5, 47);
  const cut = smoothstep(6, 2.2, aside) * smoothstep(-66, -74, x) * smoothstep(-172, -164, x);
  return lerp(h, -0.26 + 0.06 * small, cut);
}

/** Height of ground or river bed. */
export function height(x, z) {
  const d = intoRiver(x, z),
    north = isNorth(x, z),
    beds = north ? (x - reedEdge(z)) / 1.08 : -d - 9;
  const swell = fbm(x / 26, z / 26, 3, 3),
    small = noise2(x / 5.5, z / 5.5, 9);
  let h;
  if (d > 0) {
    h = riverBed(x, z, d) + 0.05 * small * smoothstep(0, 3, d);
    // side channels keep their depth at their mouths
    if (north && d < 14) h = Math.min(h, carve(x, z, h, small, 1));
    const aside = Math.abs(z - ford.z - 1.5 * Math.sin(x / 19)),
      wide = ford.half + 6 + 2.5 * noise2(x / 7, z / 7, 17);
    const bar = smoothstep(wide, ford.half - 3, aside) * smoothstep(-90, -120, x);
    h = Math.max(h, lerp(h, -0.4 + 0.07 * small, bar));
  } else {
    h = 0.3 * smoothstep(0, 9, -d) + (0.24 * swell + 0.035 * small) * smoothstep(1, 9, -d) + ridges(x, z, -d);
    h += (north ? 0.55 : 0.75) * smoothstep(-3, 14, beds) + (north ? 0 : 1.6 * smoothstep(18, 60, -d));
    h += 1.4 * fbm(x / 160, z / 160, 3, 8) * smoothstep(40, 160, beds);
    if (north) {
      h = carve(x, z, h, small, Math.max(smoothstep(-3, 9, -d), 0.75));
      // rain water that stays behind the reeds
      const pool = smoothstep(POOL.r + 1.5, POOL.r - 3, Math.hypot(x - POOL.x, z - POOL.z) + 1.6 * noise2(x / 3.4, z / 3.4, 6));
      h = lerp(h, -0.24 + 0.04 * small, pool);
    }
  }
  return h;
}

/** Where a hull lies when it is docked: open water, kept free of invisible walls. */
export const inBerth = (x, z, more = 0) =>
  Math.abs(z - ferry.z) < 2.75 + more &&
  (Math.abs(x - ferry.north) < ferry.length / 2 + ferry.ramp || Math.abs(x - ferry.south) < ferry.length / 2 + ferry.ramp);

/** 1 where tall plants on the far bank would keep the low sun off the road. */
function shadesRoad(x, z) {
  const on = (d) => smoothstep(18, 11, toTrack(x + 0.375 * d, z - 0.927 * d));
  return isNorth(x, z) ? 0 : Math.max(on(12), on(24), on(38));
}

/** How thickly reeds would stand here if nobody had cut them, 0..1. */
function wildReeds(x, z, h = height(x, z), r = toTrack(x, z)) {
  if (h < -0.32) return 0;
  const n = fbm(x / 9, z / 9, 3, 61),
    wide = 5.0 + 0.8 * noise2(x / 6, z / 6, 14);
  const path = smoothstep(wide - 1.1, wide + 0.5, r);
  if (isNorth(x, z)) {
    const beds = smoothstep(0.5, 2.5, x - reedEdge(z) + 3 * n) * path;
    // the shallows close in the west
    const end = smoothstep(-168, -181, z + 3 * n + 15 * noise2(x / 24, 3, 88) + 5 * noise2(x / 8, z / 8, 89)) * smoothstep(-0.35, -0.1, h);
    const landing = Math.hypot(x - LAYOUT.landing.x, z - LAYOUT.landing.z);
    const clear = smoothstep(11, 17, r) * smoothstep(24, 36, landing) * smoothstep(-122, -132, z);
    const island = smoothstep(0.12, 0.2, fbm(x / 15, z / 15, 2, 77)) * smoothstep(-0.2, -0.05, h) * smoothstep(0.45, 0.25, h) * clear;
    return Math.max(beds, end, island);
  }
  const shades = shadesRoad(x, z) * smoothstep(-0.75, -0.55, noise2(x / 14, z / 14, 52));
  const o = -intoRiver(x, z),
    open = Math.min(
      ...[LAYOUT.ferry.south - 12.5, LAYOUT.farLanding.x].map((at, i) =>
        smoothstep(9, 13, Math.hypot(x - at, z - [LAYOUT.ferry.z, LAYOUT.farLanding.z][i])),
      ),
    );
  const gaps = smoothstep(-0.42, -0.12, noise2(z / 15, 8, 77) + 0.3 * noise2(x / 9, z / 6, 78));
  const fringe = smoothstep(0, 2.5, o) * smoothstep(30, 16, o) * smoothstep(-0.1, 0.12, n) * gaps;
  return Math.max(fringe, smoothstep(0.05, 0.2, n) * smoothstep(10, 26, o) * 0.8) * smoothstep(10, 13, r) * open * (1 - shades);
}

/** How thickly reeds stand here, 0..1. */
export const reeds = (x, z, h = height(x, z), r = toTrack(x, z)) => wildReeds(x, z, h, r) * (1 - trodden(x, z));

/** Tamarisk and dry scrub on the higher ground, 0..1. */
export const scrub = (x, z, h, r) =>
  smoothstep(0.35, 0.7, h) *
  smoothstep(-0.05, 0.25, fbm(x / 13 + 40, z / 13, 3, 91)) *
  smoothstep(5.5, 9, r) *
  (1 - 0.8 * shadesRoad(x, z)) *
  (1 - trodden(x, z));

/** The far bank is closed by a smooth line beside the road, where the scrub thickens. Above 0 beyond it. */
const beyondRoad = (x, z, h, r, more) => (h > -0.1 ? (r - 13 - more + 3 * noise2(x / 23, z / 23, 33)) / 4 : -1);

/** Above 0 where nobody can ride: thick reeds, wild ground far from the road, or deep water. Paths in the reeds are too narrow. */
export function closedToCamels(x, z) {
  if (inBerth(x, z)) return -1;
  const h = height(x, z),
    r = toTrack(x, z),
    wet = (-h - TOO_DEEP) / 0.4;
  return Math.max(wet, isNorth(x, z) ? wildReeds(x, z, h, r) * 2 - 1 : beyondRoad(x, z, h, r, 0));
}

/** Above 0 where nobody can walk. */
export function closedToPeople(x, z) {
  if (inBerth(x, z)) return -1;
  const h = height(x, z),
    r = toTrack(x, z),
    wet = (-h - WAIST) / 0.3;
  return Math.max(wet, reeds(x, z, h, r) * 2 - 1, isNorth(x, z) ? -1 : beyondRoad(x, z, h, r, 6));
}

/** The nearest water to a listener: a side channel or the river itself. */
export function waterNear(x, z) {
  const north = isNorth(x, z),
    mid = (northBank(z) + southBank(z)) / 2;
  const list = [{ x: Math.min(northBank(z), Math.max(southBank(z), x)), kind: 'river' }];
  if (north) list.push({ x: channelA(z), kind: 'stream' }, { x: channelB(z), kind: 'stream' });
  const near = list.reduce((a, b) => (Math.abs(a.x - x) <= Math.abs(b.x - x) ? a : b));
  return { x: near.kind === 'river' ? near.x + Math.sign(mid - near.x) * 4 : near.x, y: 0, z, kind: near.kind };
}
