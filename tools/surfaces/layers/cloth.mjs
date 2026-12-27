import { hash, perlin, clamp, step, mix3, hex } from '../noise.mjs';
import { grit, field, cavity } from '../field.mjs';
import { paint, balance, raster, shade, grey } from './common.mjs';
import { carpet } from '../carpets.mjs';
import * as draw from '../drawings.mjs';

/** Threads over and under each other. Returns the height, and which thread lies on top. */
function weave(u, v, n, wobbleU = 0, wobbleV = 0) {
  const x = u * n + wobbleU,
    y = v * n + wobbleV,
    i = Math.floor(x),
    j = Math.floor(y),
    over = (i + j) & 1;
  const a = Math.sin((x - i) * Math.PI),
    b = Math.sin((y - j) * Math.PI),
    top = over ? a : b,
    along = over ? b : a;
  return { h: Math.sqrt(top) * (0.45 + 0.55 * along), id: over ? hash((i + n) % n, 0, 9) : hash((j + n) % n, 1, 9), a, b };
}

/** Hand-spun cotton in plain weave, grey so that it can be dyed. */
export function cloth() {
  const thick = grit(1.4, 501, 40),
    thin = grit(40, 502, 1.4),
    pull = grit(24, 503),
    broad = grit(60, 504);
  return balance(
    paint((u, v, i) => {
      const w = weave(u, v, 144, pull[i] * 0.25, thick[i] * 0.08),
        slub = (thick[i] + thin[i]) * 0.5;
      const k = 0.62 + w.h * 0.24 + slub * 0.035 + (w.id - 0.5) * 0.06 + broad[i] * 0.02;
      return { rgb: grey(clamp(k)), h: 0.12 + w.h * 0.62 + slub * 0.06 };
    }),
    0xc9c9c9,
  );
}

/** Half-silk stripes: the threads along v carry the colour and wander a little at every border. */
export function stripes() {
  const dyes = [0x7c1f2b, 0xd9a441, 0x7c1f2b, 0x23395b, 0xe8dcc0, 0x23395b, 0x3f6b4f, 0xe8dcc0, 0xa8432a, 0x23395b, 0xd9a441, 0x5b2140].map(
    hex,
  );
  const widths = [6, 1.2, 4, 3, 0.7, 5, 3, 0.8, 5, 1.4, 1, 4],
    sum = widths.reduce((a, b) => a + b),
    N = 420;
  const slub = grit(0.8, 511, 50),
    fade = grit(30, 512, 90);
  return balance(
    paint((u, v, i) => {
      const thread = Math.floor(u * N),
        f = u * N - thread,
        id = hash(thread, 1, 513),
        rib = Math.sin(v * 210 * Math.PI) ** 2;
      let x = ((((thread + 0.5) / N) * 2 + perlin(u, v, 60, 5, 514) * 0.0016 + 1) % 1) * sum,
        k = 0;
      while (x > widths[k]) x -= widths[k++];
      const round = Math.sin(f * Math.PI),
        light = 0.72 + id * 0.16 + round * 0.14 + rib * 0.1 + slub[i] * 0.05 + fade[i] * 0.025;
      return { rgb: shade(dyes[k], light), h: 0.25 + round * 0.3 + rib * 0.28 + slub[i] * 0.06 };
    }),
    0x643d3f,
  );
}

/** Warps dyed before weaving, so the edges of every figure feather along v. */
export function ikat() {
  const dye = { ground: 0xe6d9bd, red: 0x9c1f2e, blue: 0x1f3f74, gold: 0xd99a2b, green: 0x2f6b57, dark: 0x3a1630 };
  for (const k in dye) dye[k] = hex(dye[k]);
  const N = 384,
    slub = grit(0.8, 521, 60),
    fade = grit(40, 522);
  const figure = (u, vv) => {
    const column = Math.floor(u * 3),
      s = Math.abs(((u * 3) % 1) - 0.5),
      t = Math.abs(((vv * 2 + (column & 1) * 0.5) % 1) - 0.5),
      d = s * 1.05 + t * 0.86;
    if (d > 0.62 && t > 0.36) return s < 0.3 ? dye.blue : dye.red;
    if (d > 0.5 && s > 0.39 && (vv * 24 + s * 10) % 2 < 1) return dye.dark;
    for (const [edge, name] of [
      [0.1, 'red'],
      [0.19, 'green'],
      [0.23, 'ground'],
      [0.33, 'blue'],
      [0.37, 'gold'],
      [0.46, 'red'],
    ])
      if (d < edge) return dye[name];
    return dye.ground;
  };
  return balance(
    paint((u, v, i) => {
      const thread = Math.floor(u * N),
        f = u * N - thread,
        slip = (hash(thread, 1, 3) - 0.5) * 0.02 + perlin(u, v, 40, 3, 6) * 0.014;
      const at = (((v + slip) % 1) + 1) % 1,
        soft = mix3(figure((thread + 0.5) / N, at), figure((thread + 0.5) / N, (at + 0.004) % 1), 0.5);
      const rib = Math.sin(v * 256 * Math.PI) ** 2,
        round = Math.sin(f * Math.PI),
        id = hash(thread, 2, 3);
      return {
        rgb: shade(soft, 0.76 + id * 0.15 + round * 0.1 + rib * 0.08 + slub[i] * 0.045 + fade[i] * 0.02),
        h: 0.3 + rib * 0.34 + round * 0.18 + slub[i] * 0.05,
      };
    }),
    0x916b67,
  );
}

/** Satin with figures in gold thread that float above it. */
export async function brocade() {
  const figure = await raster(draw.brocade(), 0.8),
    n = grit(1.2, 531);
  const ink = field((u, v) => 1 - figure.r(u, v));
  const lit = cavity(ink, 4);
  return balance(
    paint((u, v, i) => {
      const k = ink[i],
        twill = Math.sin((u + v) * 200 * Math.PI) ** 2,
        gold = Math.sin((v * 130 + u * 26) * Math.PI) ** 2;
      const c = mix3(grey(0.62), mix3(hex(0xe9c274), hex(0xfff2c8), gold), k);
      return {
        rgb: shade(c, 0.8 + twill * 0.12 * (1 - k) + gold * 0.16 * k + n[i] * 0.025 + clamp(lit[i] * 0.5, -0.25, 0.05)),
        h: 0.24 + k * 0.4 + twill * 0.12 * (1 - k) + gold * 0.24 * k,
      };
    }),
    0x9e9b93,
  );
}

export const carpetA = () =>
  rug(0x6e544e, {
    field: 0x8c1d22,
    motif: 0x1f3658,
    second: 0xc98b2e,
    border: 0x1c2f4c,
    bright: 0xe5d6b4,
    dark: 0x2c1318,
    variant: 0,
    seed: 3,
  });
export const carpetB = () =>
  rug(0x735452, {
    field: 0x23406a,
    motif: 0xa02a26,
    second: 0xd3a24a,
    border: 0x7d1d20,
    bright: 0xe9dcc0,
    dark: 0x1a1a24,
    variant: 1,
    seed: 8,
  });

/** Pile leans down the carpet, so every knot is dark at its root and bright at its tip. */
function rug(average, look) {
  const knot = carpet(look),
    lean = grit(26, 541),
    fuzz = grit(1, 542);
  return balance(
    paint((u, v, i) => {
      const { rgb, h, root } = knot(u + fuzz[i] * 0.0005, v + fuzz[(i * 7) % fuzz.length] * 0.0005);
      return { rgb: shade(rgb, (0.66 + 0.4 * root) * (1 + lean[i] * 0.045)), h: h + lean[i] * 0.03 };
    }),
    average,
  );
}

/** Goat hair and jute: thick uneven yarn with daylight between. */
export function sack() {
  const pull = grit(9, 551),
    thick = grit(3, 552, 20),
    hair = grit(0.8, 553, 5),
    broad = grit(50, 554);
  return balance(
    paint((u, v, i) => {
      const w = weave(u, v, 44, pull[i] * 0.12, thick[i] * 0.06),
        hole = step(0.42, 0.1, w.a) * step(0.42, 0.1, w.b);
      const c = mix3(hex(0x8d7048), hex(0xc9aa76), clamp(w.h * 0.55 + w.id * 0.35 + broad[i] * 0.07 + hair[i] * 0.05));
      return { rgb: shade(c, 1 - hole * 0.6), h: w.h * 0.8 + hair[i] * 0.045 };
    }),
    0xab8e60,
  );
}

/** Split reeds laid side by side and tied with cord. */
export function mat() {
  const N = 56,
    line = grit(0.7, 561, 40),
    bow = grit(20, 562, 90),
    broad = grit(60, 563);
  return balance(
    paint((u, v, i) => {
      const x = u * N + bow[i] * 0.09,
        reed = ((Math.floor(x) % N) + N) % N,
        f = x - Math.floor(x),
        id = hash(reed, 1, 7),
        wide = 0.86 + 0.14 * hash(reed, 2, 7);
      const round = Math.sqrt(clamp(1 - (((f - 0.5) * 2) / wide) ** 2)),
        joint = step(0.007, 0.002, Math.abs(((v + id) % 0.5) - 0.25));
      const split = hash(reed, 3, 7) > 0.8 ? step(0.1, 0.02, Math.abs(f - 0.45)) * step(-0.2, 0.4, perlin(u, v, N, 3, 564)) : 0;
      const cord = Math.max(...[0.1, 0.35, 0.6, 0.85].map((y) => step(0.011, 0.006, Math.abs(v - y + Math.sin(x * Math.PI) * 0.003)))),
        twist = Math.sin((x * 3 + v * 300) * Math.PI) ** 2;
      let c = mix3(hex(0x9b7f4c), hex(0xe2cc97), clamp(id * 0.75 + 0.18 + line[i] * 0.07 + broad[i] * 0.05));
      c = mix3(c, hex(0x7d6238), step(0.75, 0.95, hash(reed, 4, 7)) * 0.4);
      c = mix3(shade(c, 0.34 + round * 0.72 - split * 0.3), shade(hex(0x7a5836), 0.7 + twist * 0.5), Math.max(joint * 0.4, cord * 0.9));
      return { rgb: c, h: round * (0.6 + id * 0.12) + line[i] * 0.015 - split * 0.2 + cord * (0.18 + twist * 0.08) + joint * 0.05 };
    }),
    0xa68f60,
  );
}

/** Willow rods woven round upright stakes. */
export function wicker() {
  const COLUMNS = 16,
    ROWS = 32,
    line = grit(30, 571, 0.8),
    broad = grit(40, 572);
  return balance(
    paint((u, v, i) => {
      const x = u * COLUMNS,
        column = Math.floor(x),
        row = Math.floor(v * ROWS),
        f = v * ROWS - row,
        id = hash(row, 3, 5),
        stem = hash(column >> 1, row, 6);
      const front = 0.5 + 0.5 * Math.sin((x + (row & 1)) * Math.PI),
        round = Math.sqrt(clamp(1 - ((f - 0.5) * 2) ** 2));
      const stake = Math.exp(-((x - column - 0.5) ** 2) * 60),
        h = Math.max(round * (0.35 + front * 0.6), stake * 0.55 * (1 - front));
      const c = mix3(hex(0x7a552f), hex(0xcfa566), clamp(id * 0.35 + stem * 0.25 + 0.2 + line[i] * 0.09 + broad[i] * 0.05));
      return { rgb: shade(c, 0.2 + h * 0.92), h: clamp(h + line[i] * 0.018) };
    }),
    0x735733,
  );
}
