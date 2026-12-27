import * as THREE from 'three/webgpu';
import { keepStill } from '../../core/copies.js';
import { download, downloadZipped } from '../../core/download.js';

const PER_ROW = 1024;

export function dataTexture(data, width, height, format = THREE.RGBAFormat) {
  const t = new THREE.DataTexture(data, width, height, format, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}

const breath = () =>
  new Promise((resume) => {
    setTimeout(resume);
  });

/**
 * Undoes `split` and `signless` of tools/people/build.py: `length` 16-bit steps, all low bytes before all high bytes.
 * Every `run` values the sum starts again from zero.
 */
function unfold(bytes, at, length, run, put) {
  let value = 0;
  for (let i = 0; i < length; i++) {
    if (i % run === 0) value = 0;
    const step = bytes[at + i] | (bytes[at + length + i] << 8);
    value = ((value + ((step >>> 1) ^ -(step & 1))) << 16) >> 16;
    put(i, value);
  }
  return at + length * 2;
}

/**
 * Reads one of the files made by tools/people/build.py: body parts at one or more levels of detail.
 *
 * All parts live in two textures, so that a single draw call can show people made of different parts.
 * `order` lists a point for every triangle corner. A point is position + (material, shade, fray),
 * normal + cloth coordinates, bones + weights and, at the portrait level, four marks for the shader.
 */
async function readParts(name, marked) {
  const base = `${import.meta.env.BASE_URL}models/${name}`;
  const [info, file] = await Promise.all([download(`${base}.json`, 'json'), downloadZipped(`${base}.bin`)]);
  const bytes = new Uint8Array(file);
  const count = info.points,
    texels = marked ? 4 : 3,
    stride = texels * 4,
    rows = Math.ceil(count / PER_ROW);
  const points = new Float32Array(PER_ROW * rows * stride);
  await breath();

  const words = new Int16Array(count * 7),
    small = [];
  let at = 0;
  for (let c = 0; c < 7; c++)
    at = unfold(bytes, at, count, count, (i, value) => {
      words[i * 7 + c] = value;
    });
  for (let c = 0; c < (marked ? 14 : 10); c++, at += count) {
    const column = bytes.subarray(at, at + count);
    for (let i = 1; i < count; i++) column[i] += column[i - 1];
    small.push(column);
  }
  await breath();
  const [slot, shade, fray, b0, b1, b2, b3, w0, w1, w2, ...marks] = small;
  for (let i = 0, o = 0, w = 0; i < count; i++, o += stride, w += 7) {
    for (let k = 0; k < 3; k++) points[o + k] = words[w + k] / 8192;
    points[o + 3] = slot[i] * 65536 + shade[i] * 256 + fray[i];
    points[o + 4] = words[w + 3] / 32704;
    points[o + 5] = words[w + 4] / 32704;
    points[o + 6] = words[w + 5] / 8192;
    points[o + 7] = words[w + 6] / 8192;
    points[o + 8] = b0[i] + b1[i] * 64 + b2[i] * 4096 + b3[i] * 262144;
    points[o + 9] = w0[i] / 255;
    points[o + 10] = w1[i] / 255;
    points[o + 11] = w2[i] / 255;
    for (let k = 0; k < marks.length; k++) points[o + 12 + k] = ((marks[k][i] << 24) >> 24) / 127;
  }
  await breath();

  const orderRows = Math.ceil(info.corners / PER_ROW),
    order = new Float32Array(orderRows * PER_ROW),
    parts = {};
  const high = at + info.corners;
  for (const [part, levels] of Object.entries(info.parts)) {
    parts[part] = levels.map(([firstPoint, , start, length]) => {
      for (let i = start, next = firstPoint; i < start + length; i++) {
        const back = bytes[at + i] | (bytes[high + i] << 8);
        order[i] = next - back;
        if (!back) next++;
      }
      return { start, count: length };
    });
  }
  const source = {
    parts,
    texels,
    perRow: PER_ROW,
    points: dataTexture(points, PER_ROW * texels, rows),
    order: dataTexture(order, PER_ROW, orderRows, THREE.RedFormat),
  };
  return { info, source, bytes, at: high + info.corners };
}

/** Bodies for the near, middle and far levels, and the baked movements. */
export async function loadLibrary() {
  const { info, source, bytes, at } = await readParts('people', false);
  // quaternion and shift for every bone and frame
  const lanes = info.bones.length * 7,
    motion = new Float32Array(info.frames * lanes);
  unfold(bytes, at, motion.length, info.frames, (i, value) => {
    const lane = Math.floor(i / info.frames);
    motion[(i % info.frames) * lanes + lane] = value / (lane % 7 < 4 ? 32767 : 8192);
  });
  return { source, motion, clips: info.clips, bones: info.bones, rest: info.rest, slots: info.slots };
}

/** The level for people within a few steps. */
export const loadPortraits = async () => (await readParts('people-near', true)).source;

/** A tall strip of squares becomes a texture array. shrink: 2 halves its sides. */
export async function loadStack(name, { shrink = 1 } = {}) {
  const file = await download(`${import.meta.env.BASE_URL}textures/people/${name}.webp`, 'blob');
  const image = await createImageBitmap(file, { colorSpaceConversion: 'none' });
  const layers = image.height / image.width,
    size = image.width / shrink;
  const canvas = new OffscreenCanvas(size, size * layers);
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, 0, size, size * layers);
  const data = new Uint8Array(g.getImageData(0, 0, size, size * layers).data.buffer),
    row = size * 4;
  // WebP blends the colours of neighbouring layers along their common edge
  for (let first = 0; first < data.length; first += size * row) {
    data.copyWithin(first, first + row, first + 2 * row);
    data.copyWithin(first + (size - 1) * row, first + (size - 2) * row, first + (size - 1) * row);
  }
  const t = new THREE.DataArrayTexture(data, size, size, layers);
  t.format = THREE.RGBAFormat;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return keepStill(t);
}
