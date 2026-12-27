import sharp from 'sharp';
import { hex, clamp } from '../noise.mjs';
import { S, field } from '../field.mjs';

export const shade = (c, k) => c.map((q) => q * k);
export const grey = (k) => [k, k, k];

/** Runs fn(u, v, index) -> { rgb, h } over the whole picture. */
export function paint(fn) {
  const rgb = new Float32Array(S * S * 3);
  const height = field((u, v, i) => {
    const p = fn(u, v, i);
    rgb.set(p.rgb, i * 3);
    return clamp(p.h);
  });
  return { rgb, height };
}

/** Brings the average colour to a given one, so that tints chosen elsewhere keep their look. */
export function balance(picture, average) {
  const { rgb } = picture,
    target = hex(average);
  for (let c = 0; c < 3; c++) {
    let sum = 0;
    for (let i = c; i < rgb.length; i += 3) sum += rgb[i];
    const k = target[c] / (sum / (S * S));
    for (let i = c; i < rgb.length; i += 3) rgb[i] *= k;
  }
  return picture;
}

/** A vector drawing as pixels: r(u, v) for grey, rgb(u, v) for colour. */
export async function raster(svg, soft = 0) {
  let image = sharp(Buffer.from(svg)).resize(S, S).removeAlpha();
  if (soft) image = image.blur(soft);
  const d = await image.raw().toBuffer();
  const at = (u, v) => (Math.floor(clamp(v, 0, 0.9999) * S) * S + Math.floor((((u % 1) + 1) % 1) * S)) * 3;
  return {
    r: (u, v) => d[at(u, v)] / 255,
    rgb: (u, v) => {
      const i = at(u, v);
      return [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255];
    },
  };
}
