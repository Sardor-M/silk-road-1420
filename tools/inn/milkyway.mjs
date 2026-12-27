/**
 * Works out what the Milky Way looks like from here, by adding up starlight and dust along every line of sight
 * through a model of the Galaxy, and scatters the fainter stars to match.
 *   node tools/inn/milkyway.mjs [width=4096]      writes public/textures/inn/milkyway.webp and stars.bin
 * The dust is a fractal; its big clouds stand where the real ones do (Great Rift, Pipe, Ophiuchus, Cygnus ...).
 */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { BAND } from '../../src/places/inn/world/sky/heavens.js';

const DEG = Math.PI / 180;
/**
 * How deep the near dust is, how soft its edges are and how far they fray; the share of light left as haze;
 * how many unseen stars make up the rest.
 */
const LOOK = { depth: 1.25, soft: 0.17, ragged: 2.1, haze: 0.5, stars: 4.5e6 };

// ---- noise in space
const H = new Float32Array(65536);
{
  let a = 1420;
  for (let i = 0; i < 65536; i++) {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    H[i] = ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
  }
}
const at = (x, y, z) => H[((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 7) & 65535];
function noise(x, y, z) {
  const X = Math.floor(x),
    Y = Math.floor(y),
    Z = Math.floor(z);
  let u = x - X,
    v = y - Y,
    w = z - Z;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  w = w * w * (3 - 2 * w);
  const a = at(X, Y, Z),
    b = at(X + 1, Y, Z),
    c = at(X, Y + 1, Z),
    d = at(X + 1, Y + 1, Z),
    e = at(X, Y, Z + 1),
    f = at(X + 1, Y, Z + 1),
    g = at(X, Y + 1, Z + 1),
    h = at(X + 1, Y + 1, Z + 1);
  const p = a + (b - a) * u,
    q = c + (d - c) * u,
    r = e + (f - e) * u,
    s = g + (h - g) * u,
    m = p + (q - p) * v,
    n = r + (s - r) * v;
  return m + (n - m) * w;
}
/** Billows and threads: the sharp-edged look of dark clouds. `fine` is the smallest wavelength worth adding. */
function fractal(x, y, z, fine) {
  let sum = 0,
    amp = 0.5,
    f = 2.6;
  for (let o = 0; o < 7 && 1 / f > fine; o++) {
    sum += noise(x * f + o * 17.3, y * f - o * 9.1, z * f * 1.25 + o * 5.7) * amp;
    amp *= 0.6;
    f *= 2.07;
  }
  return sum;
}
/** The same on the face of the sky, in degrees: pulled out along the plane and bent, so that the edges trail off in wisps. */
function wisps(lon, lat) {
  const wx = 2.6 * noise(lon * 0.09, lat * 0.13, 1) + 0.9 * noise(lon * 0.31, lat * 0.4, 2),
    wy = 2.0 * noise(lon * 0.1, lat * 0.15, 5) + 0.8 * noise(lon * 0.35, lat * 0.45, 6);
  let sum = 0,
    amp = 0.56,
    f = 0.15,
    p = (lon + wx) * 0.76,
    q = (lat + wy) * 1.25;
  for (let o = 0; o < 9; o++) {
    const n = noise(p * f + o * 31, q * f - o * 13, o * 7.7);
    sum += (o === 1 || o === 4 ? 0.4 - 1.3 * Math.abs(n) : n) * amp;
    amp *= 0.68;
    f *= 2.07;
    [p, q] = [p * 0.82 - q * 0.57, p * 0.57 + q * 0.82]; // turned at every step, so that nothing lines up like smoke
  }
  return sum;
}

/**
 * Dark clouds close to the Sun: longitude, latitude, half-widths in degrees, depth.
 * Together they split the band from Cygnus to Scorpius.
 */
const CLOUDS = [
  [82, 2.0, 7, 2.6, 0.75],
  [72, 1.6, 7, 1.5, 0.5],
  [62, 2.0, 7, 1.6, 0.62],
  [53, 2.2, 6, 1.9, 0.78],
  [44, 2.8, 6, 2.3, 0.95],
  [35, 3.4, 6, 3.0, 1.1],
  [28, 4.4, 5, 3.6, 1.15],
  [20, 5.0, 5, 3.2, 1.0],
  [12, 5.6, 5, 2.8, 0.95],
  [5, 5.4, 4, 2.2, 1.05],
  [0, 4.4, 4, 1.7, 1.15],
  [356, 3.4, 4, 1.6, 0.9],
  [354, 15.8, 4.2, 3.0, 1.15],
  [358, 10.5, 6, 2.0, 0.8],
  [349, 7, 6, 2.0, 0.8],
  [340, 11, 6, 4, 0.7],
  [8, 20, 5, 2, 0.6],
  [14, 13, 7, 2.5, 0.55],
  [30, -0.4, 14, 1.0, 0.55],
  [12, 0.3, 14, 1.2, 0.72],
  [354, 0.2, 10, 1.1, 0.75],
  [343, 0.3, 8, 1.4, 0.75],
  [330, 0.2, 9, 1.4, 0.75],
  [92, 3, 5, 2.4, 0.75],
  [101, 0.5, 8, 2.4, 0.55],
  [108, 13, 9, 4, 0.7],
  [118, 3, 10, 2.6, 0.6],
  [135, 1, 9, 2.6, 0.5],
  [148, -1, 9, 3, 0.65],
  [159, -18, 6, 4, 0.8],
  [172, -14, 9, 5, 0.9],
  [180, 0, 20, 4, 0.45],
  [208, -18, 5, 5, 0.8],
  [265, 1, 12, 2.8, 0.75],
  [301, -0.6, 2.6, 1.8, 1.3],
  [290, 1, 12, 1.4, 0.45],
];
/** Clouds of stars that stand out in photographs: longitude, latitude, half-widths, brightness, and warmth 0..1. */
const GLOWS = [
  [27, -3.0, 3.2, 2.0, 0.55, 0.7],
  [12.6, -1.6, 1.1, 0.8, 0.6, 0.6],
  [4, -4.6, 5, 2.6, 0.8, 0.9],
  [18, -2.4, 3, 1.6, 0.25, 0.6],
  [74, 0.6, 7, 3.0, 0.4, 0.3],
  [66, -1.2, 5, 2.4, 0.2, 0.35],
  [86, -2, 5, 2.4, 0.16, 0.3],
  [112, -1, 8, 2.4, 0.1, 0.3],
  [134, -3, 5, 2.6, 0.08, 0.25],
  [331, -2, 5, 2, 0.4, 0.6],
  [287, -0.8, 4, 1.5, 0.5, 0.3],
  [45, -3.2, 7, 2.2, 0.16, 0.5],
];
/** Glowing gas, barely pink to the eye: longitude, latitude, half-width, strength. */
const GAS = [
  [6.0, -1.2, 0.45, 0.5],
  [7.0, -0.2, 0.25, 0.25],
  [15.1, -0.7, 0.35, 0.45],
  [17.0, 0.8, 0.35, 0.3],
  [85, -1, 0.9, 0.22],
  [78, 2, 1.4, 0.12],
  [353.2, 0.7, 0.4, 0.3],
  [351.2, 0.7, 0.4, 0.22],
  [134, 1, 0.9, 0.12],
  [160.5, -12.3, 0.9, 0.14],
  [287.6, -0.6, 0.8, 0.8],
  [209, -19.4, 0.4, 0.5],
];

const SUN = 8.2,
  wrap = (d) => ((d + 540) % 360) - 180;
const bell = (x) => Math.exp(-0.5 * x * x);

/** Red, green and blue light from one direction. */
function look(lon, lat, out) {
  if (lon < 180) lon += 360; // so that the noise only breaks on the far side, below the horizon
  const cb = Math.cos(lat * DEG),
    sb = Math.sin(lat * DEG),
    cl = Math.cos(lon * DEG),
    sl = Math.sin(lon * DEG);
  // the dust in front of nearly everything, as one ragged curtain
  let dark = 0.46 * Math.exp(-Math.abs(lat - 0.6) / 3.4) + 0.19 * Math.exp(-Math.abs(lat) / 11);
  for (const [l, bb, wl, wb, k] of CLOUDS) dark += k * bell(wrap(lon - l) / wl) * bell((lat - bb) / wb);
  const w = wisps(lon, lat),
    near = Math.min(1, dark * 1.8),
    d = dark * (1 + 0.5 * LOOK.ragged * w) + 0.6 * LOOK.ragged * w * near - 0.24;
  const curtain =
    LOOK.depth * (LOOK.soft * Math.log1p(Math.exp(d / LOOK.soft)) + 0.5 * near * Math.max(0, wisps(lon * 2.3 + 900, lat * 2.3 + 40) - 0.2));
  let r = 0,
    g = 0,
    b = 0,
    tau = 0,
    before = 0.03;
  for (let i = 0; i < 92; i++) {
    const d = 0.03 * 1.0725 ** (i + 1),
      step = d - before,
      mid = (d + before) / 2;
    before = d;
    const x = mid * cb * cl,
      y = mid * cb * sl,
      z = mid * sb + 0.018,
      gx = SUN - x,
      R = Math.hypot(gx, y),
      h = Math.abs(z);
    if (h > 3.5 || R > 16) continue;
    // starlight: thin disk with loose arms, thick disk, and the long bulge seen nearly end on
    const arms = 1 + 0.38 * Math.cos(4 * (Math.atan2(y, gx) - Math.log(R / 4 + 0.05) / 0.23));
    const young = Math.exp(-(R - SUN) / 3.0) * Math.exp(-h / 0.12) * arms * 0.34,
      old = Math.exp(-(R - SUN) / 2.7) * Math.exp(-h / 0.29) * 0.34 + Math.exp(-(R - SUN) / 3.2) * Math.exp(-h / 0.9) * 0.035;
    const bx = gx * 0.9 + y * 0.43,
      by = -gx * 0.43 + y * 0.9,
      m = Math.hypot(bx / 1.6, by / 0.75, z / 0.52),
      bulge = 15 * Math.exp(-(m ** 1.35));
    // dust: thin, clumpy, scarce inside 3 kpc, plus the clouds listed above
    let dust = Math.exp(-(R - SUN) / 3.6) * Math.exp(-h / 0.125) * (R < 3 ? 0.35 + 0.2 * R : 1) * 0.42;
    if (dust > 0.004) dust *= Math.exp(2.2 * fractal(x, y, z, mid * 0.0022) - 0.2);
    if (mid > 0.16 && mid < 0.75) dust += curtain * 2.8 * Math.exp(-(((mid - 0.3) / 0.2) ** 2));
    const t = dust * step,
      seen = tau + t / 2;
    const er = Math.exp(-seen * 0.78),
      eg = Math.exp(-seen),
      eb = Math.exp(-seen * 1.27);
    r += step * er * (young * 0.86 + old * 1.05 + bulge * 1.1);
    g += step * eg * (young * 0.96 + old * 0.96 + bulge * 0.92);
    b += step * eb * (young * 1.16 + old * 0.8 + bulge * 0.66);
    tau += t;
  }
  // star clouds are uneven, down to a fine powder
  let uneven = 0,
    amp = 0.44,
    f = 0.36,
    p = lon,
    q = lat;
  for (let o = 0; o < 5; o++) {
    uneven += amp * noise(p * f, q * f * 1.2, 21 + o);
    amp *= 0.78;
    f *= 2.3;
    [p, q] = [p * 0.8 - q * 0.6, p * 0.6 + q * 0.8];
  }
  const powder = Math.exp(uneven * 1.1 * Math.exp(-Math.abs(lat) / 6.5));
  r *= powder;
  g *= powder;
  b *= powder;
  const veil = Math.exp(-tau * 0.45),
    grain = 0.75 + 0.5 * noise(lon * 1.7, lat * 1.7, 3) + 0.35 * noise(lon * 4.1, lat * 4.1, 9);
  for (const [l, bb, wl, wb, k, warm] of GLOWS) {
    const q = k * 3.2 * bell(wrap(lon - l) / wl) * bell((lat - bb) / wb) * veil * grain;
    r += q * (0.92 + 0.16 * warm);
    g += q * 0.95;
    b += q * (1.12 - 0.4 * warm);
  }
  for (const [l, bb, w, k] of GAS) {
    const q = k * 3.2 * bell(wrap(lon - l) / w) * bell((lat - bb) / w) * (0.5 + 0.8 * grain) * veil;
    r += q;
    g += q * 0.36;
    b += q * 0.48;
  }
  out[0] = r;
  out[1] = g;
  out[2] = b;
}

if (!isMainThread) {
  const { width, height, y0, y1 } = workerData,
    data = new Float32Array(width * (y1 - y0) * 3),
    c = [0, 0, 0];
  for (let y = y0, o = 0; y < y1; y++)
    for (let x = 0; x < width; x++, o += 3) {
      look(((x + 0.5) / width) * 360, (0.5 - (y + 0.5) / height) * 2 * BAND, c);
      data.set(c, o);
    }
  parentPort.postMessage(data, [data.buffer]);
} else {
  const width = Number(process.argv[2] || 4096),
    height = width / 4,
    jobs = 32,
    rows = height / jobs,
    whole = new Float32Array(width * height * 3),
    t0 = Date.now();
  let next = 0;
  await Promise.all(
    Array.from({ length: 7 }, async () => {
      while (next < jobs) {
        const j = next++;
        whole.set(
          await new Promise((ok, no) => {
            const w = new Worker(fileURLToPath(import.meta.url), { workerData: { width, height, y0: j * rows, y1: (j + 1) * rows } });
            w.on('message', ok);
            w.on('error', no);
          }),
          j * rows * width * 3,
        );
      }
    }),
  );
  const light = (i) => whole[i * 3] * 0.3 + whole[i * 3 + 1] * 0.5 + whole[i * 3 + 2] * 0.2;
  const sorted = Float32Array.from({ length: (width * height) / 16 }, (_, i) => light(i * 16)).sort(),
    top = sorted[Math.floor(sorted.length * 0.9985)];
  console.log(
    'brightness: middle',
    sorted[sorted.length >> 1].toFixed(3),
    'top',
    top.toFixed(2),
    `${((Date.now() - t0) / 1000).toFixed(0)} s`,
  );
  let a = 77;
  const rnd = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // most of the light is laid down star by star, too close together to be counted; only the rest is an even haze
  const dust = new Float32Array(whole.length);
  let laid = 0,
    n0 = 0;
  for (let n = 0; n < LOOK.stars; n0++) {
    const x = rnd() * width,
      y = 1 + rnd() * (height - 3),
      i = Math.floor(y) * width + Math.floor(x),
      l = light(i) / top;
    if (rnd() > l) continue;
    const flux = Math.min(8, (1 - rnd()) ** -0.72),
      k = light(i) + 1e-6,
      cool = rnd() < 0.3 ? 1.25 : 0.9,
      u = x - Math.floor(x),
      v = y - Math.floor(y),
      X = Math.floor(x),
      next = (X + 1) % width,
      row = Math.floor(y) * width;
    const col = [whole[i * 3] / k / cool, whole[i * 3 + 1] / k, (whole[i * 3 + 2] / k) * cool];
    for (const [q, share] of [
      [row + X, (1 - u) * (1 - v)],
      [row + next, u * (1 - v)],
      [row + width + X, (1 - u) * v],
      [row + width + next, u * v],
    ])
      for (let c = 0; c < 3; c++) dust[q * 3 + c] += col[c] * flux * share;
    laid += flux;
    n++;
  }
  // the haze itself holds this much light in all, which sets how bright one of these stars is
  let total = 0;
  for (let i = 0; i < width * height; i++) total += light(i);
  const each = total / laid;
  // stored as sRGB; the brightest haze stands at 0.4, to leave room for the grains
  const bytes = Buffer.alloc(width * height * 3),
    curve = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
  for (let i = 0; i < bytes.length; i++)
    bytes[i] = Math.min(255, curve(Math.min(1, (0.4 * (whole[i] * LOOK.haze + dust[i] * each * (1 - LOOK.haze))) / top)) * 255 + 0.5);
  await sharp(bytes, { raw: { width, height, channels: 3 } })
    .webp({ quality: 82, effort: 5, smartSubsample: true })
    .toFile('public/textures/inn/milkyway.webp');

  // faint stars: more of them where the Milky Way is bright, and more the fainter they are
  const count = 130000,
    out = Buffer.alloc(count * 6),
    FROM = 4.3,
    TO = 9.6;
  for (let n = 0; n < count;) {
    const lon = rnd() * 360,
      lat = Math.asin(rnd() * 2 - 1) / DEG;
    const y = Math.floor((0.5 - lat / (2 * BAND)) * height),
      l = y < 0 || y >= height ? 0.02 : Math.min(1, light(y * width + Math.floor((lon / 360) * width)) / top);
    const mag = Math.max(FROM + rnd() * 0.6, TO + Math.log10(rnd()) / 0.47),
      crowd = 0.035 + 0.93 * l ** 1.25;
    if (rnd() > (mag < 5.6 ? 0.45 + 0.55 * crowd : crowd)) continue;
    const bv = rnd() < 0.5 ? rnd() * 0.5 - 0.1 : 0.5 + rnd() * 1.1;
    out.writeUInt16LE(Math.floor((lon / 360) * 65535), n * 6);
    out.writeUInt16LE(Math.floor((lat / 180 + 0.5) * 65535), n * 6 + 2);
    out[n * 6 + 4] = ((mag - FROM) / (TO - FROM)) * 255;
    out[n * 6 + 5] = ((bv + 0.4) / 2.4) * 255;
    n++;
  }
  // brightest first, so that a weaker computer can stop early
  const order = Array.from({ length: count }, (_, i) => out.subarray(i * 6, i * 6 + 6)).sort((p, q) => p[4] - q[4]);
  writeFileSync('public/textures/inn/stars.bin', Buffer.concat(order));
}
