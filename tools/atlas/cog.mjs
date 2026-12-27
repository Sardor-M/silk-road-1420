import { inflateSync } from 'node:zlib';

const TAG = {
  width: 256,
  height: 257,
  compression: 259,
  predictor: 317,
  tileWidth: 322,
  tileHeight: 323,
  offsets: 324,
  counts: 325,
};
const SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 11: 4, 12: 8, 16: 8 };

function directories(head) {
  const list = [];
  for (let at = head.readUInt32LE(4); at && at < head.length;) {
    const count = head.readUInt16LE(at),
      entry = {};
    for (let i = 0; i < count; i++) {
      const o = at + 2 + i * 12,
        type = head.readUInt16LE(o + 2),
        n = head.readUInt32LE(o + 4);
      const from = SIZE[type] * n > 4 ? head.readUInt32LE(o + 8) : o + 8;
      if (type === 3 || type === 4) {
        entry[head.readUInt16LE(o)] = Array.from({ length: n }, (_, k) =>
          type === 3 ? head.readUInt16LE(from + k * 2) : head.readUInt32LE(from + k * 4),
        );
      }
    }
    list.push(entry);
    at = head.readUInt32LE(at + 2 + count * 12);
  }
  return list;
}

/** Undoes TIFF's floating-point predictor: bytes are stored by significance and as differences along a row. */
function unpredict(raw, width, height) {
  const out = new Float32Array(width * height),
    bytes = Buffer.from(out.buffer),
    row = width * 4;
  for (let y = 0; y < height; y++) {
    const line = raw.subarray(y * row, (y + 1) * row);
    for (let i = 1; i < row; i++) line[i] = (line[i] + line[i - 1]) & 255;
    for (let x = 0; x < width; x++) for (let b = 0; b < 4; b++) bytes[y * row + x * 4 + 3 - b] = line[b * width + x];
  }
  return out;
}

/**
 * Reads one resolution of a cloud-optimised GeoTIFF of floats without downloading the rest of the file.
 * get(from, to) returns those bytes, or null if there is no such file.
 */
export async function readCog(get, wantedWidth) {
  const head = await get(0, 16383);
  if (!head) return null;
  const level = directories(head).find((d) => d[TAG.width]?.[0] === wantedWidth);
  if (!level) throw new Error(`no picture ${wantedWidth} wide, only ${directories(head).map((d) => d[TAG.width]?.[0])}`);
  if (level[TAG.compression][0] !== 8 || level[TAG.predictor]?.[0] !== 3) throw new Error('unexpected compression');
  const [width] = level[TAG.width],
    [height] = level[TAG.height],
    [tw] = level[TAG.tileWidth],
    [th] = level[TAG.tileHeight];
  const out = new Float32Array(width * height),
    across = Math.ceil(width / tw);
  for (const [i, offset] of level[TAG.offsets].entries()) {
    const packed = await get(offset, offset + level[TAG.counts][i] - 1);
    const tile = unpredict(inflateSync(packed), tw, th),
      x0 = (i % across) * tw,
      y0 = Math.floor(i / across) * th;
    for (let y = 0; y < th && y0 + y < height; y++) {
      out.set(tile.subarray(y * tw, y * tw + Math.min(tw, width - x0)), (y0 + y) * width + x0);
    }
  }
  return out;
}
