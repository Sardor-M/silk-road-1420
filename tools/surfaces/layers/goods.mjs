import { perlin, fbm, cells, clamp, step, mix3, hex } from '../noise.mjs';
import { blur, field, fibres, grit } from '../field.mjs';
import { paint, balance, raster, shade, grey } from './common.mjs';
import * as draw from '../drawings.mjs';

/** Ground spice, flour, salt. */
export const powder = () =>
  paint((u, v) => {
    const g = perlin(u, v, 300, 300, 2),
      c = cells(u, v, 60, 60, 4),
      n = fbm(u, v, 6, 6, 5, 5),
      lump = step(0.45, 0.1, c.d1) * step(0.72, 0.95, c.id);
    return {
      rgb: grey(clamp(0.76 + g * 0.16 + n * 0.22 + lump * 0.12 - (c.id > 0.93 ? 0.16 : 0))),
      h: 0.45 + n * 0.45 + g * 0.1 + lump * 0.22,
    };
  });

/** A packed heap of nuts or dried fruit. */
export const lumpy = () =>
  paint((u, v) => {
    const a = cells(u, v, 13, 13, 4, 0.9),
      b = cells(u + 0.37, v + 0.21, 13, 13, 14, 0.9),
      top = a.d1 < b.d1 * 0.92 ? a : b;
    const dome = Math.sqrt(clamp(1 - top.d1 * 1.45)),
      wrinkle = perlin(u, v, 90, 90, 3);
    const seam = Math.abs(Math.sin(Math.atan2(top.py, top.px) * 1.5 + top.id * 6));
    return {
      rgb: grey(clamp((0.28 + dome * 0.6) * (0.8 + top.id * 0.36) + wrinkle * 0.07)),
      h: dome * 0.9 + wrinkle * 0.05 - (1 - seam) * 0.03,
    };
  });

/** Stamped round bread. */
export async function crust() {
  const soft = await raster(draw.bread(), 5),
    sharp = await raster(draw.bread(), 1.2);
  return paint((u, v) => {
    const h = soft.r(u, v),
      n = fbm(u, v, 8, 8, 5, 3),
      blister = cells(u, v, 26, 26, 6),
      r = Math.hypot(u - 0.5, v - 0.5) * 2;
    let c = mix3(hex(0xd9a65e), hex(0x9a4f1d), clamp(step(0.45, 0.95, h) * 0.75 + n * 0.8 + step(0.92, 1.0, r) * 0.25));
    c = mix3(c, hex(0x5a2a10), step(0.2, 0.05, blister.d1) * step(0.8, 0.95, blister.id) * 0.6 + (sharp.r(u, v) < 0.12 ? 0.55 : 0));
    const seed = cells(u, v, 58, 58, 21),
      isSeed = seed.d1 < 0.2 && seed.id > 0.72 && r > 0.25 && r < 0.92;
    return { rgb: isSeed ? hex(0xefd9a6) : shade(c, 0.95 + n * 0.25), h: h * 0.85 + n * 0.1 + (isSeed ? 0.06 : 0) };
  });
}

/** Blue painting under a clear glaze: the cobalt runs a little and pools in the strokes. */
export async function porcelain() {
  const drawing = await raster(draw.porcelain(), 1.5),
    run = grit(3, 601),
    pool = grit(8, 602),
    wide = grit(50, 603);
  return paint((u, v, i) => {
    const c = drawing.rgb(u + run[i] * 0.0006, v + run[(i * 5) % run.length] * 0.0006),
      ink = 1 - c[0];
    return { rgb: shade(c, 1 + ink * pool[i] * 0.09 + wide[i] * 0.012), h: 0.5 + wide[i] * 0.09 - ink * 0.06 };
  });
}

/** Sheet metal raised with a round hammer: every blow leaves a shallow dish, and the dishes meet in soft ridges. */
export function hammered() {
  const lines = fibres({ count: 500, length: 90, width: 0.8, seed: 612 });
  const dish = blur(
    field((u, v) => {
      const c = cells(u, v, 13, 13, 613, 0.8);
      return clamp(c.d1 * c.d1 * 1.5 + (c.id - 0.5) * 0.1);
    }),
    4,
  );
  return balance(
    paint((u, v, i) => ({ rgb: grey(0.86 - lines.rise[i] * 0.05), h: 0.3 + dish[i] * 0.6 - lines.rise[i] * 0.03 })),
    0xdddddd,
  );
}

/** Melon rind, u around and v from pole to pole. */
export const melon = () =>
  paint((u, v) => {
    const rib = Math.abs(Math.sin(u * Math.PI * 9 + perlin(u, v, 6, 3, 3) * 0.3)),
      net = cells(u, v, 46, 26, 5),
      web = step(0.13, 0.03, net.d2 - net.d1),
      n = fbm(u, v, 6, 6, 4, 7);
    const c = mix3(hex(0xa57a1e), hex(0xe0b043), clamp(rib * 0.7 + n * 0.6 + 0.15));
    return { rgb: mix3(c, hex(0xe8dcae), web * 0.5 * step(-0.2, 0.2, n + 0.1)), h: rib * 0.55 + web * 0.18 + 0.1 };
  });
