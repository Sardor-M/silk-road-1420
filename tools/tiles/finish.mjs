/** Turns drawn layers into the three texture maps: colour, normal, and AO / roughness / glaze. */
import sharp from 'sharp';
import { join } from 'node:path';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** Smooth random field that wraps at the edges, about -1..1. `cells` is [across, down]: blobs per side. */
export function noise(w, h, cells, seed) {
  let s = seed * 7919 + 17;
  const rnd = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let f = Float32Array.from({ length: w * h }, () => rnd() * 2 - 1);
  const rx = Math.round(w / cells[0] / 3),
    ry = Math.round(h / cells[1] / 3);
  for (let k = 0; k < 3; k++) f = blur(f, w, h, rx, true, ry);
  let sum = 0;
  for (const v of f) sum += v * v;
  const gain = 0.45 / Math.sqrt(sum / f.length);
  return f.map((v) => clamp(v * gain, -1.2, 1.2));
}

function fbm(w, h, cells, octaves, seed) {
  const sum = new Float32Array(w * h);
  let amp = 0.55,
    c = cells;
  for (let o = 0; o < octaves; o++) {
    const n = noise(w, h, c, seed + o * 31);
    for (let i = 0; i < sum.length; i++) sum[i] += n[i] * amp;
    amp *= 0.5;
    c = c.map((v) => v * 2.03);
  }
  return sum;
}

function blur(src, w, h, r, wrap, ry = r) {
  const pass = (input, n, m, step, line, r) => {
    if (r < 1) return input;
    const out = new Float32Array(input.length),
      size = 2 * r + 1;
    const at = (k) => (wrap ? (k + n) % n : clamp(k, 0, n - 1));
    for (let l = 0; l < m; l++) {
      const base = l * line;
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += input[base + at(k) * step];
      for (let k = 0; k < n; k++) {
        out[base + k * step] = sum / size;
        sum += input[base + at(k + r + 1) * step] - input[base + at(k - r) * step];
      }
    }
    return out;
  };
  return pass(pass(src, w, h, 1, w, r), h, w, w, 1, ry);
}

const raw = async (b64) => await sharp(Buffer.from(b64, 'base64')).ensureAlpha().raw().toBuffer();

export async function finish(name, { w, h, metres, wrap, look, layers }, outDir) {
  const [color, height, surface, tilt] = await Promise.all([layers.color, layers.height, layers.surface, layers.tilt].map(raw));
  const n = w * h;
  const pxX = metres[0] / w,
    pxY = metres[1] / h;
  const perMetre = (k) => [metres[0] * k, metres[1] * k];

  // real heights in metres: drawn relief, plus grain on brick and a slow ripple on glaze
  const glaze = new Float32Array(n),
    H = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    glaze[i] = surface[i * 4] / 255;
    H[i] = (height[i * 4] / 255) * look.relief;
  }
  const soft = blur(H, w, h, look.bevel, wrap);
  const grain = noise(w, h, perMetre(look.grainScale), 5),
    grain2 = noise(w, h, perMetre(look.grainScale * 0.31), 9);
  const ripple = noise(w, h, perMetre(24), 13),
    blotch = fbm(w, h, perMetre(3), 3, 21);
  for (let i = 0; i < n; i++) {
    const g = glaze[i];
    soft[i] += (1 - g) * look.grain * (grain[i] * 0.5 + grain2[i]) + g * 0.00022 * ripple[i];
  }

  const normal = Buffer.alloc(n * 3),
    orm = Buffer.alloc(n * 3),
    hasAlpha = look.alpha;
  const albedo = Buffer.alloc(n * (hasAlpha ? 4 : 3)),
    ch = hasAlpha ? 4 : 3;
  const wide = blur(H, w, h, Math.max(2, Math.round(0.012 / pxX)), wrap);
  const ix = wrap ? (x) => (x + w) % w : (x) => clamp(x, 0, w - 1);
  const iy = wrap ? (y) => (y + h) % h : (y) => clamp(y, 0, h - 1);

  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        g = glaze[i];
      const dx = (soft[y * w + ix(x + 1)] - soft[y * w + ix(x - 1)]) / (2 * pxX);
      const dy = (soft[iy(y + 1) * w + x] - soft[iy(y - 1) * w + x]) / (2 * pxY);
      const nx = -dx + ((tilt[i * 4] - 128) / 127) * 0.12,
        ny = dy + ((tilt[i * 4 + 1] - 128) / 127) * 0.12;
      const len = Math.hypot(nx, ny, 1);
      normal[i * 3] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      normal[i * 3 + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      normal[i * 3 + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);

      const cave = clamp((wide[i] - soft[i]) / (look.relief * 0.6 + 1e-6));
      const ao = 1 - cave * 0.62;
      orm[i * 3] = Math.round(ao * 255);
      orm[i * 3 + 1] = Math.round(clamp(surface[i * 4 + 1] / 255 + (1 - g) * grain2[i] * 0.05 + g * (blotch[i] * 0.05)) * 255);
      orm[i * 3 + 2] = Math.round(g * 255);

      const tone = 1 + (1 - g) ** 2 * look.mottle * blotch[i] + (1 - g) * (0.1 * grain2[i] + 0.06 * grain[i]) + g * 0.05 * blotch[i];
      const warm = (1 - g) * blotch[i] * look.mottle * 0.18,
        shade = tone * lerp(1, ao, 0.35);
      albedo[i * ch] = clamp(color[i * 4] * shade * (1 + warm), 0, 255);
      albedo[i * ch + 1] = clamp(color[i * 4 + 1] * shade, 0, 255);
      albedo[i * ch + 2] = clamp(color[i * 4 + 2] * shade * (1 - warm), 0, 255);
      if (hasAlpha) albedo[i * 4 + 3] = 255 - surface[i * 4 + 2];
    }

  const save = (buf, channels, file, quality, scale = 1) =>
    sharp(buf, { raw: { width: w, height: h, channels } })
      .resize(Math.round(w * scale), Math.round(h * scale), { kernel: 'lanczos3' })
      .webp({ quality, smartSubsample: true, effort: 4 })
      .toFile(join(outDir, file));
  await save(albedo, ch, `${name}.color.webp`, look.quality);
  await save(normal, 3, `${name}.normal.webp`, look.quality - 4);
  await save(orm, 3, `${name}.orm.webp`, 72, 0.5);
}

/** Two slow noise fields. The materials read them by world position, so repeats never show. */
export async function bakeMacro(file) {
  const s = 512,
    a = fbm(s, s, [5, 5], 6, 101),
    b = fbm(s, s, [7, 7], 5, 202),
    c = fbm(s, s, [40, 6], 5, 303);
  const buf = Buffer.alloc(s * s * 3);
  for (let i = 0; i < s * s; i++) {
    buf[i * 3] = clamp(a[i] * 0.75 + 0.5) * 255;
    buf[i * 3 + 1] = clamp(b[i] * 0.75 + 0.5) * 255;
    buf[i * 3 + 2] = clamp(c[i] * 0.75 + 0.5) * 255;
  }
  await sharp(buf, { raw: { width: s, height: s, channels: 3 } })
    .webp({ quality: 88 })
    .toFile(file);
}
