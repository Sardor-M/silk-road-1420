import { hash, perlin, fbm, cells, clamp, step, mix, mix3, hex } from '../noise.mjs';
import { S, field, blur, cavity, grit, fibres } from '../field.mjs';
import { paint, balance, shade } from './common.mjs';

/**
 * The marks of a wooden float drawn over wet mud. Every sweep levels what was under it, drags fine lines along
 * its path and leaves a thin lip at each side.
 */
function sweeps(count, seed) {
  const height = grit(34, seed).map((x) => x * 0.05),
    tone = new Float32Array(S * S);
  for (let n = 0; n < count; n++) {
    const r = (k) => hash(n, k, seed);
    const x0 = r(1) * S,
      y0 = r(2) * S,
      half = 26 + 24 * r(3),
      long = 120 + 260 * r(4),
      radius = (r(5) < 0.5 ? -1 : 1) * (260 + 700 * r(6));
    const angle = r(7) * Math.PI * 2,
      tilt = (r(8) - 0.5) * 0.16,
      level = (r(9) - 0.5) * 0.13,
      mark = (r(10) - 0.5) * 2;
    const reach = Math.ceil(long / 2 + half + 6),
      ca = Math.cos(angle),
      sa = Math.sin(angle);
    for (let j = -reach; j <= reach; j++)
      for (let i = -reach; i <= reach; i++) {
        const a = i * ca + j * sa,
          b = j * ca - i * sa,
          t = (b - (a * a) / (2 * radius)) / half,
          end = Math.abs(a) / (long / 2);
        if (Math.abs(t) > 1.12 || end > 1) continue;
        const at = ((Math.round(y0) + j) & (S - 1)) * S + ((Math.round(x0) + i) & (S - 1));
        const hold = step(1, 0.7, end) * step(1.12, 0.96, Math.abs(t));
        const line = perlin((t + 2) / 4, 0.5, 90, 1, seed + n) * 0.03,
          lip = step(0.8, 0.98, t) * step(1.12, 1, t) * 0.09 * r(11);
        height[at] = mix(height[at], level + t * tilt + line, hold * 0.86) + lip * step(1, 0.75, end);
        tone[at] = mix(tone[at], mark, hold * 0.8);
      }
  }
  return { height: blur(height, 1), tone };
}

export function mud() {
  const { height: float, tone } = sweeps(150, 301),
    sand = grit(1, 302),
    silt = grit(5, 303);
  const chaff = fibres({ count: 9000, length: 9, width: 0.8, seed: 304 });
  const lit = cavity(float, 7);
  return balance(
    paint((u, v, i) => {
      const broad = fbm(u, v, 3, 3, 5, 1),
        damp = step(0.12, 0.5, fbm(u, v, 5, 2, 4, 71));
      let c = mix3(hex(0xa98a66), hex(0xc7aa82), clamp(0.5 + broad * 0.8 + tone[i] * 0.13 + silt[i] * 0.05));
      c = mix3(c, hex(0x957a5a), damp * 0.35);
      c = mix3(c, hex(0xdcc593), chaff.rise[i] * 0.4);
      return {
        rgb: shade(c, 1 + sand[i] * 0.028 + clamp(lit[i] * 1.1, -0.1, 0.045)),
        h: 0.46 + float[i] * 1.15 + silt[i] * 0.02 + sand[i] * 0.013 + chaff.rise[i] * 0.03,
      };
    }),
    0xb89b74,
  );
}

/** Sun-dried bricks laid in mud, corners rounded by a hundred winters. */
export function brickmud() {
  const ROWS = 14,
    COLUMNS = 6,
    bite = grit(3, 311),
    lump = grit(8, 312),
    sand = grit(1, 313);
  const straw = fibres({ count: 2600, length: 15, width: 0.9, seed: 314 });
  const height = field((u, v, i) => {
    const y = (v + perlin(u, v, 9, 9, 3) * 0.005) * ROWS,
      row = ((Math.floor(y) % ROWS) + ROWS) % ROWS,
      fv = y - Math.floor(y);
    const x = (u + perlin(u, v, 7, 14, 4) * 0.004 + ((row & 1) * 0.5) / COLUMNS) * COLUMNS,
      column = ((Math.floor(x) % COLUMNS) + COLUMNS) % COLUMNS,
      fu = x - Math.floor(x);
    const id = hash(column, row, 4),
      a = Math.min(fu, 1 - fu) * (1.7 / COLUMNS),
      b = Math.min(fv, 1 - fv) * (1.7 / ROWS);
    const r = 0.028,
      inside = r - Math.hypot(Math.max(0, r - a), Math.max(0, r - b)); // metres from the rounded outline
    const body = step(0.004, 0.017, inside + bite[i] * 0.0016 + lump[i] * 0.0012);
    const tilt = (fu - 0.5) * (hash(column, row, 6) - 0.5) * 0.2 + (fv - 0.5) * (hash(column, row, 7) - 0.5) * 0.16;
    const eaten = step(0.62, 0.95, id) * step(-0.2, 0.7, fbm(u, v, 24, 24, 3, 9)) * 0.3;
    return clamp(
      mix(0.2 + lump[i] * 0.035, 0.62 + (id - 0.5) * 0.22 + tilt - eaten + lump[i] * 0.03, body) +
        bite[i] * 0.016 +
        sand[i] * 0.01 +
        straw.rise[i] * 0.03,
    );
  });
  // scraps of the old coat still stick to the bricks
  const coat = field((u, v, i) => step(0.13, 0.16, fbm(u, v, 3, 3, 5, 21) + bite[i] * 0.003));
  for (let i = 0; i < height.length; i++) height[i] = mix(height[i], 0.86 + lump[i] * 0.02 + bite[i] * 0.008, coat[i]);
  const lit = cavity(height, 5),
    wide = cavity(height, 18);
  return balance(
    paint((u, v, i) => {
      const row = Math.floor(v * ROWS),
        id = hash(Math.floor((u + ((row & 1) * 0.5) / COLUMNS) * COLUMNS) % COLUMNS, row, 5),
        n = fbm(u, v, 18, 18, 4, 6);
      const brick = mix3(hex(0x9a7a58), hex(0xb99a72), clamp(id * 0.8 + n * 0.5 + 0.1));
      let c = mix3(mix3(hex(0xa88c67), brick, step(0.3, 0.5, height[i])), hex(0xb89b74), coat[i]);
      c = mix3(c, hex(0xdcc593), straw.rise[i] * 0.4);
      return { rgb: shade(c, 1 + sand[i] * 0.03 + clamp(lit[i] * 0.75, -0.2, 0.08) + clamp(wide[i] * 0.4, -0.14, 0.06)), h: height[i] };
    }),
    0xa58662,
  );
}

/** Trodden earth with worn stones showing through, straw and small gravel. */
export function ground() {
  const silt = grit(4, 321),
    lump = grit(12, 322),
    sand = grit(1, 323),
    broad = grit(60, 324);
  const straw = fibres({ count: 1500, length: 15, width: 0.8, seed: 325 });
  const height = field((u, v, i) => {
    const c = cells(u + silt[i] * 0.0014, v + lump[i] * 0.0016, 13, 13, 6, 0.85),
      show = step(0.35, 1.3, broad[i] + lump[i] * 0.2);
    const stone = step(0.05, 0.2, c.d2 - c.d1) * show * (0.7 + 0.3 * c.id);
    const g = cells(u + silt[i] * 0.0006, v, 62, 62, 16),
      size = 0.08 + 0.3 * hash(Math.round(g.id * 9999), 1, 17) ** 2;
    const gravel = g.id > 0.7 ? Math.sqrt(clamp(1 - (g.d1 / size) ** 2)) : 0;
    return clamp(
      0.34 +
        broad[i] * 0.045 +
        lump[i] * 0.045 * (1 - stone) +
        silt[i] * 0.02 +
        sand[i] * 0.012 +
        stone * 0.24 +
        gravel * 0.13 +
        straw.rise[i] * 0.05,
    );
  });
  const lit = cavity(height, 4),
    wide = cavity(height, 20);
  return balance(
    paint((u, v, i) => {
      const c = cells(u + silt[i] * 0.0014, v + lump[i] * 0.0016, 13, 13, 6, 0.85),
        stone = step(0.05, 0.16, c.d2 - c.d1) * step(0.35, 1.3, broad[i] + lump[i] * 0.2);
      let rgb = mix3(hex(0x84705a), hex(0xa89273), clamp(0.5 + lump[i] * 0.1 + silt[i] * 0.05 - broad[i] * 0.08));
      rgb = mix3(rgb, mix3(hex(0x8d7e6a), hex(0xab9b84), c.id), stone * 0.75);
      rgb = mix3(rgb, hex(0xd8bd82), straw.rise[i] * 0.55);
      return { rgb: shade(rgb, 1 + sand[i] * 0.03 + clamp(lit[i] * 1.2, -0.22, 0.16) + clamp(wide[i] * 0.6, -0.16, 0.08)), h: height[i] };
    }),
    0x937f63,
  );
}

/** Smooth and pale, meant to be tinted: pots, glazes, leather, fruit. Only a hint of the potter's wheel. */
export function clay() {
  const mottle = grit(9, 331),
    wide = grit(44, 332),
    sand = grit(1, 333),
    wheel = grit(200, 334, 3);
  return balance(
    paint((_u, _v, i) => ({
      rgb: Array(3).fill(0.8 + wide[i] * 0.028 + mottle[i] * 0.014 + sand[i] * 0.008 + wheel[i] * 0.005),
      h: 0.5 + wide[i] * 0.05 + mottle[i] * 0.02 + wheel[i] * 0.035 + sand[i] * 0.008,
    })),
    0xcbcbcb,
  );
}
