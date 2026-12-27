/**
 * Draws the pictures of the Hungry Steppe:  node tools/steppe/textures.mjs [name ...]
 *   drift   four slow noises that tile, for patches of colour, cloud shadows and blowing sand
 *   billow  a cube of cauliflower noise (128 slices, 16 x 8), read by the wall of dust
 *   salt    cracked salt crust: slope x, slope y, height
 */
import sharp from 'sharp';
import { statSync } from 'node:fs';

const OUT = new URL('../../public/textures/steppe/', import.meta.url).pathname.replaceAll('%20', ' ');
const only = process.argv.slice(2);

const dice = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
const mod = (a, n) => ((a % n) + n) % n;

/** Gradient noise in 2 or 3 dimensions that repeats every n units, about -1..1. */
function perlin(n, seed, deep = 1) {
  const r = dice(seed),
    g = Array.from({ length: n * n * deep }, () => {
      let x, y, z, l;
      do {
        x = r() * 2 - 1;
        y = r() * 2 - 1;
        z = deep > 1 ? r() * 2 - 1 : 0;
        l = Math.hypot(x, y, z);
      } while (l > 1 || l < 0.1);
      return [x / l, y / l, z / l];
    });
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10),
    mix = (a, b, t) => a + (b - a) * t;
  return (x, y, z = 0) => {
    const X = Math.floor(x),
      Y = Math.floor(y),
      Z = Math.floor(z),
      u = x - X,
      v = y - Y,
      w = z - Z;
    const d = (i, j, k) => {
      const q = g[(mod(Z + k, deep) * n + mod(Y + j, n)) * n + mod(X + i, n)];
      return q[0] * (u - i) + q[1] * (v - j) + q[2] * (w - k);
    };
    const flat = (k) => mix(mix(d(0, 0, k), d(1, 0, k), f(u)), mix(d(0, 1, k), d(1, 1, k), f(u)), f(v));
    return 1.5 * (deep > 1 ? mix(flat(0), flat(1), f(w)) : flat(0));
  };
}
const layers = (n, octaves, seed, deep = false) => {
  const list = Array.from({ length: octaves }, (_, i) => perlin(n << i, seed + i * 7, deep ? n << i : 1));
  return (u, v, w = 0) => list.reduce((sum, p, i) => sum + p(u * (n << i), v * (n << i), w * (n << i)) * 0.5 ** i, 0);
};

/** Stretches a list of numbers to 0..255. */
function toBytes(values, lo, hi) {
  if (lo === undefined) {
    const s = Float32Array.from(values).sort();
    lo = s[Math.floor(s.length * 0.002)];
    hi = s[Math.floor(s.length * 0.998)];
  }
  return Uint8Array.from(values, (v) => clamp((v - lo) / (hi - lo)) * 255 + 0.5);
}
async function save(name, data, width, height, channels, quality = 88) {
  const file = `${OUT}${name}.webp`;
  await sharp(Buffer.from(data.buffer, data.byteOffset, data.byteLength), { raw: { width, height, channels } })
    .webp({ quality, alphaQuality: 85, smartSubsample: true, effort: 6 })
    .toFile(file);
  console.log(name, (statSync(file).size / 1e6).toFixed(2), 'MB');
}

const jobs = {
  async drift() {
    const n = 512,
      out = new Uint8Array(n * n * 3);
    [layers(3, 6, 11), layers(5, 6, 47), layers(9, 5, 83)].forEach((f, c) => {
      const v = new Float32Array(n * n);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) v[j * n + i] = f(i / n, j / n);
      toBytes(v).forEach((b, i) => {
        out[i * 3 + c] = b;
      });
    });
    await save('drift', out, n, n, 3, 92);
  },

  async billow() {
    const n = 128;
    /** Round heads packed side by side: 1 at the middle of a head, 0 in the creases. */
    const heads = (cells, seed) => {
      const r = dice(seed),
        pts = Array.from({ length: cells ** 3 }, () => [r(), r(), r(), 0.82 + 0.36 * r()]);
      return (x, y, z) => {
        x *= cells;
        y *= cells;
        z *= cells;
        const X = Math.floor(x),
          Y = Math.floor(y),
          Z = Math.floor(z);
        let best = 9;
        for (let k = -1; k < 2; k++)
          for (let j = -1; j < 2; j++)
            for (let i = -1; i < 2; i++) {
              const p = pts[(mod(Z + k, cells) * cells + mod(Y + j, cells)) * cells + mod(X + i, cells)];
              const dx = X + i + p[0] - x,
                dy = Y + j + p[1] - y,
                dz = Z + k + p[2] - z,
                d = (dx * dx + dy * dy + dz * dz) * p[3];
              if (d < best) best = d;
            }
        return Math.sqrt(Math.max(0, 1 - Math.min(1, best * 0.92)));
      };
    };
    const sum = (list) => (x, y, z) => list.reduce((s, [f, k]) => s + f(x, y, z) * k, 0);
    const big = sum([
        [heads(4, 5), 0.62],
        [heads(8, 6), 0.27],
        [heads(16, 7), 0.11],
      ]),
      small = sum([
        [heads(8, 15), 0.55],
        [heads(16, 16), 0.3],
        [heads(32, 17), 0.15],
      ]),
      soft = layers(4, 4, 21, true);
    const atlas = new Uint8Array(n * 16 * n * 8 * 3);
    [big, small, soft].forEach((f, c) => {
      const v = new Float32Array(n ** 3);
      for (let k = 0, o = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) v[o++] = f(i / n, j / n, k / n);
      const b = toBytes(v);
      for (let k = 0, o = 0; k < n; k++)
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) atlas[(((k >> 4) * n + j) * n * 16 + (k & 15) * n + i) * 3 + c] = b[o++];
    });
    await save('billow', atlas, n * 16, n * 8, 3, 84);
  },

  async salt() {
    const n = 2048,
      metres = 5,
      mm = (metres * 1000) / n,
      h = new Float32Array(n * n);
    /** Distance to the nearest edge between cells, and a number for the cell. */
    const plates = (cells, seed, loose) => {
      const r = dice(seed),
        pts = Array.from({ length: cells * cells }, () => [0.5 + (r() - 0.5) * loose, 0.5 + (r() - 0.5) * loose, r()]);
      return (x, y) => {
        x *= cells;
        y *= cells;
        const X = Math.floor(x),
          Y = Math.floor(y);
        let a = null,
          da = 9;
        const near = [];
        for (let j = -2; j < 3; j++)
          for (let i = -2; i < 3; i++) {
            const p = pts[mod(Y + j, cells) * cells + mod(X + i, cells)],
              q = [X + i + p[0] - x, Y + j + p[1] - y, p[2]],
              d = q[0] ** 2 + q[1] ** 2;
            near.push(q);
            if (d < da) {
              da = d;
              a = q;
            }
          }
        let edge = 9;
        for (const q of near) {
          const ex = q[0] - a[0],
            ey = q[1] - a[1],
            l = Math.hypot(ex, ey);
          if (l > 1e-6) edge = Math.min(edge, ((a[0] + q[0]) * ex + (a[1] + q[1]) * ey) / 2 / l);
        }
        return [edge / cells, a[2]];
      };
    };
    const big = plates(8, 3, 0.86),
      fine = plates(30, 4, 0.9),
      bend = layers(6, 4, 31),
      bend2 = layers(6, 4, 131),
      crumb = layers(48, 5, 71),
      lump = layers(9, 5, 91);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const u = i / n,
          v = j / n,
          wx = u + bend(u, v) * 0.01,
          wy = v + bend2(u, v) * 0.01;
        const [e, id] = big(wx, wy),
          d = e * metres * 1000,
          [f] = fine(wx + 0.3, wy),
          g = f * metres * 1000,
          l = lump(u, v);
        const rim = 11 * Math.exp(-((d - 26) ** 2) / 520) * (0.55 + 0.9 * clamp(0.5 + l)),
          crack = -17 * smooth(15 + 7 * l, 2, d);
        h[j * n + i] =
          (id - 0.5) * 5 +
          rim +
          crack -
          5 * smooth(6, 0, g) * smooth(-0.35, 0.35, lump(v, u)) * smooth(30, 60, d) +
          crumb(u, v) * 1.7 +
          Math.max(0, crumb(v, u)) * 1.6 +
          l * 3.5;
      }
    const out = new Uint8Array(n * n * 3),
      at = (i, j) => h[mod(j, n) * n + mod(i, n)];
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const sx = (at(i + 1, j) - at(i - 1, j)) / (2 * mm),
          sy = (at(i, j + 1) - at(i, j - 1)) / (2 * mm),
          k = 1 / Math.hypot(sx, sy, 1);
        out.set([sx * k * 127.5 + 128, sy * k * 127.5 + 128, clamp(at(i, j) / 40 + 0.5) * 255], (j * n + i) * 3);
      }
    await save('salt', out, n, n, 3, 82);
  },
};
for (const [name, job] of Object.entries(jobs)) if (!only.length || only.includes(name)) await job();
