/**
 * The land as it may have looked in 1420, made from the land of today.
 *
 * Known: the Hungry Steppe was watered only in the 20th century; the Chardara and Kayrakkum reservoirs and the Aydar lakes were
 * filled from the 1950s on; the oases of Tashkent and Samarkand are ancient.
 * Guessed: how far the gardens of the oases reached, and the exact course of the Syr Darya, which has always wandered.
 */
import { blur, eachPixel, sample } from './raster.mjs';
import { cells, fractal, hash } from './noise.mjs';

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, k) => a + (b - a) * k;
const EAST = 111.32 * Math.cos((40.5 * Math.PI) / 180),
  NORTH = 111.2;
/** Kilometres on one flat grid for every level, so that all of them grow the same patches. */
const east = (lon) => (lon - 60) * EAST,
  north = (lat) => (lat - 35) * NORTH;

/** Old gardens: a centre, half-widths in kilometres and a turn in degrees. */
const OASES = [
  { lon: 69.24, lat: 41.32, long: 17, wide: 10, turn: 35 },
  { lon: 69.02, lat: 41.05, long: 22, wide: 5, turn: 50 },
  { lon: 66.95, lat: 39.68, long: 30, wide: 11, turn: -28 },
  { lon: 66.35, lat: 39.98, long: 36, wide: 11, turn: -22 },
  { lon: 67.83, lat: 40.1, long: 6, wide: 4, turn: 0 },
  { lon: 67.6, lat: 39.95, long: 12, wide: 2.2, turn: 65 },
  { lon: 69.62, lat: 40.28, long: 14, wide: 4, turn: 10 },
  { lon: 69.0, lat: 39.92, long: 6, wide: 5, turn: 0 },
  { lon: 64.45, lat: 39.8, long: 32, wide: 20, turn: 20 },
  { lon: 71.6, lat: 40.65, long: 95, wide: 34, turn: 12 },
  { lon: 60.4, lat: 41.6, long: 85, wide: 30, turn: -40 },
  { lon: 66.9, lat: 39.0, long: 28, wide: 12, turn: 30 },
  { lon: 68.3, lat: 43.3, long: 30, wide: 10, turn: -45 },
  { lon: 69.55, lat: 42.32, long: 24, wide: 12, turn: 30 },
  { lon: 61.8, lat: 37.6, long: 40, wide: 26, turn: 0 },
  { lon: 68.7, lat: 38.4, long: 26, wide: 8, turn: 60 },
];
/** Places where straight field edges are bright and bare, which colour alone does not give away. */
const BARE_FIELDS = [
  { west: 68.48, east: 69.0, south: 40.26, north: 40.52 },
  { west: 68.45, east: 69.25, south: 41.45, north: 41.9 },
  { west: 67.25, east: 67.75, south: 39.98, north: 40.22 },
  { west: 66.2, east: 66.55, south: 40.75, north: 40.95 },
  { west: 68.0, east: 69.2, south: 39.95, north: 40.2 },
];
/** Lakes that are older than the 20th century keep their water. */
const OLD_LAKES = [
  { west: 54, east: 57, south: 37, north: 42.6 },
  { west: 58, east: 62, south: 43.5, north: 47.5 },
  { west: 73, east: 74.3, south: 38.7, north: 39.4 },
  { west: 73, east: 76, south: 44.5, north: 47.5 },
  { west: 74, east: 76, south: 41.3, north: 42.2 },
];
/** 0..1, with a ragged edge a few kilometres wide. */
const softly = (list, lon, lat) => {
  const rag = (fractal(east(lon) / 6, north(lat) / 6, 15, 4) - 0.5) * 0.12;
  return list.reduce(
    (most, b) => Math.max(most, smooth(-0.03, 0.05, Math.min(lon - b.west, b.east - lon, lat - b.south, b.north - lat) + rag)),
    0,
  );
};
const inside = (list, lon, lat) => list.some((b) => lon > b.west && lon < b.east && lat > b.south && lat < b.north);

function gardens(lon, lat) {
  let most = 0;
  for (const o of OASES) {
    const dx = (lon - o.lon) * EAST,
      dy = (lat - o.lat) * NORTH;
    if (Math.abs(dx) > o.long * 1.6 || Math.abs(dy) > o.long * 1.6) continue;
    const a = (o.turn * Math.PI) / 180,
      u = (dx * Math.cos(a) + dy * Math.sin(a)) / o.long,
      v = (dy * Math.cos(a) - dx * Math.sin(a)) / o.wide;
    most = Math.max(most, smooth(1.45, 0.75, Math.hypot(u, v) + (fractal(east(lon) / 14, north(lat) / 14, 5, 6) - 0.5) * 1.7));
  }
  return most;
}

/**
 * Where people have changed the land: fields, towns and new lakes, 0..1.
 * With `flat` every level piece of land counts, which is right close to a town.
 */
export function changed(rgb, high, area, width, height, flat = false) {
  const km = ((area.east - area.west) * EAST) / width,
    sign = new Float32Array(width * height),
    lake = new Float32Array(width * height);
  eachPixel(area, width, height, (i, lon, lat) => {
    const r = rgb[i * 3],
      g = rgb[i * 3 + 1],
      b = rgb[i * 3 + 2],
      x = i % width,
      y = (i - x) / width;
    const slope =
      Math.hypot(
        sample(high, width, height, x + 1, y) - sample(high, width, height, x - 1, y),
        sample(high, width, height, x, y + 1) - sample(high, width, height, x, y - 1),
      ) /
      (2000 * km);
    const low = (flat ? smooth(0.12, 0.05, slope) : smooth(0.075, 0.02, slope)) * smooth(1500, 900, high[i]);
    const green = smooth(-22, -8, g - r) * smooth(185, 150, r),
      grey = smooth(34, 18, Math.max(r, g, b) - Math.min(r, g, b)) * smooth(185, 160, r);
    const water = smooth(2, 16, Math.max(g, b) - r) * smooth(118, 80, r);
    if (!inside(OLD_LAKES, lon, lat)) {
      lake[i] = water * smooth(0.12, 0.03, slope);
      sign[i] = Math.max(low * Math.max(green, grey), lake[i], low * (flat ? 1 : softly(BARE_FIELDS, lon, lat)));
    }
  });
  const near = blur(sign, width, height, Math.max(1, Math.round(1.1 / km))),
    shore = blur(lake, width, height, Math.max(1, Math.round(0.5 / km)));
  return near.map((v, i) => Math.max(smooth(0.16, 0.5, v), smooth(0.08, 0.4, shore[i])));
}

/** Distance in kilometres to the nearest of some lines of [lon, lat], up to `far`. */
export function lineDistance(lines, area, width, height, far) {
  const out = new Float32Array(width * height).fill(far),
    sx = width / (area.east - area.west),
    sy = height / (area.north - area.south);
  const px = EAST / sx,
    py = NORTH / sy;
  for (const line of lines) {
    for (let k = 1; k < line.length; k++) {
      const ax = (line[k - 1][0] - area.west) * sx,
        ay = (area.north - line[k - 1][1]) * sy,
        bx = (line[k][0] - area.west) * sx,
        by = (area.north - line[k][1]) * sy;
      const rx = far / px,
        ry = far / py,
        dx = (bx - ax) * px,
        dy = (by - ay) * py,
        long = dx * dx + dy * dy || 1e-9;
      for (let y = Math.max(0, Math.floor(Math.min(ay, by) - ry)); y <= Math.min(height - 1, Math.max(ay, by) + ry); y++) {
        for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - rx)); x <= Math.min(width - 1, Math.max(ax, bx) + rx); x++) {
          const ux = (x - ax) * px,
            uy = (y - ay) * py,
            t = Math.min(1, Math.max(0, (ux * dx + uy * dy) / long));
          const d = Math.hypot(ux - dx * t, uy - dy * t);
          if (d < out[y * width + x]) out[y * width + x] = d;
        }
      }
    }
  }
  return out;
}

/**
 * Untouched steppe without a visible repeat: three pieces of the sample, taken from random spots, meet softly at every point.
 * `wild` is { rgb, size, km }; the pieces are as large as the sample allows.
 */
function weave(wild, x, y, out) {
  const cell = wild.km * 0.3,
    u = x / cell,
    v = y / cell,
    skew = (u + v) * 0.3660254,
    ix = Math.floor(u + skew),
    iy = Math.floor(v + skew);
  const fx = u + skew - ix,
    fy = v + skew - iy,
    upper = fx > fy ? 1 : 0;
  const corners = [
    [ix, iy, 1 - Math.max(fx, fy)],
    [ix + upper, iy + 1 - upper, Math.abs(fx - fy)],
    [ix + 1, iy + 1, Math.min(fx, fy)],
  ];
  out[0] = out[1] = out[2] = 0;
  let sum = 0;
  for (const [a, b, weight] of corners) {
    const w = weight ** 4,
      scale = wild.size / wild.km;
    sum += w;
    const back = (a + b) * 0.2113249,
      ox = x - (a - back) * cell,
      oy = y - (b - back) * cell;
    const cx = (0.5 + (hash(a, b, 3) - 0.5) * 0.52) * wild.km + ox,
      cy = (0.5 + (hash(a, b, 4) - 0.5) * 0.52) * wild.km + oy;
    for (let c = 0; c < 3; c++) out[c] += w * sample(wild.rgb, wild.size, wild.size, cx * scale, cy * scale, c, 3);
  }
  for (let c = 0; c < 3; c++) out[c] /= sum;
}

const PLOTS = [
    [84, 92, 62],
    [96, 100, 68],
    [112, 106, 74],
    [72, 82, 56],
    [128, 114, 82],
    [90, 94, 62],
  ],
  ORCHARD = [58, 67, 46];

/** Small walled gardens and orchards along ditches, as old oases still have them. `detail` 0 is the view from far above. */
function garden(x, y, detail, out) {
  const far = fractal(x / 7, y / 7, 71, 5),
    bend = fractal(x / 0.9, y / 0.9, 77, 3),
    near = fractal(x / 0.12, y / 0.12, 83, 3);
  const plot = detail ? cells(x / 0.21 + bend * 5, y / 0.13 + far * 6, 41) : { gap: 1, id: 0 },
    strip = detail ? cells(x / 0.07 + far * 4, y / 0.15 + bend * 5, 47) : plot;
  const tone = PLOTS[Math.floor(plot.id * PLOTS.length)],
    row = PLOTS[Math.floor(strip.id * PLOTS.length)];
  const trees = smooth(0.5, 0.62, near + (0.5 - far) * 0.5) * detail * 0.8,
    hedge = smooth(0.12, 0.02, plot.gap) * detail * 0.55;
  const speck = (hash(Math.floor(x / 0.009), Math.floor(y / 0.009), 9) - 0.5) * 14 * detail;
  for (let c = 0; c < 3; c++) {
    const own = mix(tone[c], row[c], 0.5),
      flat = mix([86, 93, 66][c], [116, 106, 78][c], smooth(0.5, 0.72, bend * 0.5 + far * 0.5));
    out[c] = mix(mix(flat, own, detail * 0.62), ORCHARD[c], Math.max(trees, hedge)) * (0.84 + far * 0.32) + speck;
  }
}

/**
 * Paints the land of 1420. Returns RGBA; alpha says how much of the picture of today it replaces.
 * mask: { at(lon, lat) } from the region. keep: 0..1 where today's river bed stays.
 * river: distance to it in kilometres; belt: how far its thickets reach.
 */
export function paintPast({ area, width, height, high, mask, wild, river, keep, bed, belt: reach = 2.6, detail }) {
  const out = new Uint8Array(width * height * 4),
    steppe = [0, 0, 0],
    green = [0, 0, 0],
    km = ((area.east - area.west) * EAST) / width;
  eachPixel(area, width, height, (i, lon, lat) => {
    const x = east(lon),
      y = -north(lat),
      px = i % width,
      py = (i - px) / width;
    weave(wild, x, y, steppe);
    const wide = fractal(x / 60, y / 60, 21, 5),
      dry = fractal(x / 14, y / 14, 31, 5);
    const slope = (sample(high, width, height, px + 1, py + 1) - sample(high, width, height, px - 1, py - 1)) / (2800 * km);
    const light = Math.max(0.6, Math.min(1.4, 1 - slope * 3.2)),
      salt = smooth(0.62, 0.8, dry) * 0.45,
      sage = smooth(0.52, 0.8, wide) * 0.5;
    const belt = river ? smooth(reach, reach * 0.2, river[i] + (fractal(x / reach / 0.6, y / reach / 0.6, 51, 4) - 0.5) * reach * 1.15) : 0;
    const old = Math.max(gardens(lon, lat), 0),
      stream = river ? smooth(bed + km * 0.6, Math.max(0, bed - km * 0.6), river[i]) : 0;
    if (old > 0 || belt > 0) garden(x, y, detail, green);
    for (let c = 0; c < 3; c++) {
      let v = steppe[c] * (0.86 + wide * 0.3);
      v = mix(v, [203, 184, 152][c], salt);
      v = mix(v, [128, 119, 84][c], sage) * light;
      v = mix(v, green[c] * light, old);
      v = mix(v, [72, 82, 54][c] + (dry - 0.5) * 50, belt * 0.85);
      v = mix(v, [66, 98, 96][c], stream);
      out[i * 4 + c] = Math.max(0, Math.min(255, v));
    }
    const change = Math.max(mask(lon, lat), stream * 0.9);
    out[i * 4 + 3] = Math.round(255 * change * (1 - (keep ? keep[i] : 0)));
  });
  return out;
}
