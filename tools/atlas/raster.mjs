import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { tilesOf, toX, toY } from './mercator.mjs';

const mix = (a, b, k) => a + (b - a) * k;

/** Calls visit(index, lon, lat) for the middle of every pixel of an area. Row 0 is the north edge. */
export function eachPixel(area, width, height, visit) {
  for (let y = 0, i = 0; y < height; y++) {
    const lat = mix(area.north, area.south, (y + 0.5) / height);
    for (let x = 0; x < width; x++, i++) visit(i, mix(area.west, area.east, (x + 0.5) / width), lat);
  }
}

/** The satellite picture of an area, cut from Mercator tiles to an even grid of degrees, as RGB bytes. */
export async function picture(folder, area, zoom, width, height) {
  const tiles = tilesOf(area, zoom),
    x0 = Math.min(...tiles.map((t) => t.x)),
    y0 = Math.min(...tiles.map((t) => t.y));
  const wide = (Math.max(...tiles.map((t) => t.x)) - x0 + 1) * 256,
    high = (Math.max(...tiles.map((t) => t.y)) - y0 + 1) * 256;
  const sheet = new Uint8Array(wide * high * 3);
  await Promise.all(
    tiles.map(async ({ x, y }) => {
      const { data } = await sharp(join(folder, 'sentinel', `${zoom}-${y}-${x}.jpg`))
        .removeAlpha()
        .toColourspace('srgb')
        .raw()
        .toBuffer({ resolveWithObject: true });
      for (let row = 0; row < 256; row++) {
        sheet.set(data.subarray(row * 768, row * 768 + 768), (((y - y0) * 256 + row) * wide + (x - x0) * 256) * 3);
      }
    }),
  );
  const out = new Uint8Array(width * height * 3),
    step = (toX(area.east, zoom) - toX(area.west, zoom)) / width;
  const spread = step > 1.2 ? [-0.25, 0.25] : [0],
    share = 1 / spread.length ** 2;
  eachPixel(area, width, height, (i, lon, lat) => {
    const cx = toX(lon, zoom) - x0 * 256 - 0.5,
      cy = toY(lat, zoom) - y0 * 256 - 0.5;
    for (let c = 0; c < 3; c++) {
      let sum = 0;
      for (const dy of spread) for (const dx of spread) sum += sample(sheet, wide, high, cx + dx * step, cy + dy * step, c, 3);
      out[i * 3 + c] = Math.round(sum * share);
    }
  });
  return out;
}

export function sample(data, width, height, x, y, channel = 0, channels = 1) {
  const fx = Math.min(width - 1.001, Math.max(0, x)),
    fy = Math.min(height - 1.001, Math.max(0, y));
  const ix = Math.floor(fx),
    iy = Math.floor(fy),
    at = (a, b) => data[((iy + b) * width + ix + a) * channels + channel];
  return mix(mix(at(0, 0), at(1, 0), fx - ix), mix(at(0, 1), at(1, 1), fx - ix), fy - iy);
}

/** Heights of an area in metres. `step` is the thinning of the 90 m original that was downloaded. */
export function heights(folder, area, step, width, height) {
  const open = new Map(),
    cells = 1200 / step;
  const square = (lat, lon) => {
    const name = `${lat}-${lon}-${step}`,
      file = join(folder, 'dem', `${name}.f32`);
    if (!open.has(name)) {
      const raw = existsSync(file) ? readFileSync(file) : Buffer.alloc(0);
      open.set(name, raw.length ? new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)) : null);
    }
    return open.get(name);
  };
  const out = new Float32Array(width * height);
  eachPixel(area, width, height, (i, lon, lat) => {
    const la = Math.floor(lat),
      lo = Math.floor(lon),
      data = square(la, lo);
    out[i] = data ? sample(data, cells, cells, (lon - lo) * cells - 0.5, (la + 1 - lat) * cells - 0.5) : 0;
  });
  return out;
}

/** Blurs a plane with three passes of a running mean, which is close to a Gaussian of that radius. */
export function blur(plane, width, height, radius) {
  let from = Float32Array.from(plane),
    to = new Float32Array(plane.length);
  const run = (count, length, start, stride) => {
    for (let k = 0; k < count; k++) {
      const o = start(k),
        at = (i) => from[o + Math.min(length - 1, Math.max(0, i)) * stride];
      let sum = 0;
      for (let i = -radius; i <= radius; i++) sum += at(i);
      for (let i = 0; i < length; i++) {
        to[o + i * stride] = sum / (radius * 2 + 1);
        sum += at(i + radius + 1) - at(i - radius);
      }
    }
    [from, to] = [to, from];
  };
  for (let pass = 0; pass < 3; pass++) {
    run(height, width, (y) => y * width, 1);
    run(width, height, (x) => x, width);
  }
  return from;
}
