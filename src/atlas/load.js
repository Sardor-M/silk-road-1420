import * as THREE from 'three/webgpu';
import { patiently } from '../core/download.js';

/** Downloads files and reports every piece that arrives, so that a line that has gone dead can be told from a slow one. */
export function createLoader(folder, onBytes) {
  const get = (name) => patiently(() => ask(name));
  async function ask(name) {
    const answer = await fetch(`${folder}${name}`);
    if (!answer.ok) throw new Error(`${answer.status} ${name}`);
    const pieces = [],
      reader = answer.body.getReader();
    for (let piece = await reader.read(); !piece.done; piece = await reader.read()) {
      pieces.push(piece.value);
      onBytes();
    }
    return new Blob(pieces);
  }
  return {
    json: async (name) => JSON.parse(await (await get(name)).text()),
    heights: async (name) => unpackHeights(await get(`${name}.bin`)),
    picture: async (name, scale) => toTexture(await get(`${name}.webp`), scale),
  };
}

const SLICE = 6;
/** Splits long work into slices: await the returned function often, and it lets a frame through whenever one is due. */
export function inSlices() {
  let began = performance.now();
  return async () => {
    if (performance.now() - began < SLICE) return;
    await new Promise((resolve) => setTimeout(resolve, 4));
    began = performance.now();
  };
}

/** Undoes what tools/atlas/build.mjs did to the heights. Returns metres in rows from north to south. */
async function unpackHeights(file) {
  const head = new DataView(await file.slice(0, 12).arrayBuffer());
  const width = head.getUint32(0, true),
    height = head.getUint32(4, true),
    unit = head.getFloat32(8, true);
  const stream = file.slice(12).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer()),
    count = width * height;
  const steps = new Int32Array(count),
    metres = new Float32Array(count),
    breath = inSlices();
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) {
      const zigzag = bytes[i] | (bytes[count + i] << 8),
        d = zigzag & 1 ? -(zigzag + 1) / 2 : zigzag / 2;
      const left = x ? steps[i - 1] : 0,
        up = y ? steps[i - width] : 0,
        corner = x && y ? steps[i - width - 1] : 0;
      steps[i] = d + (x && y ? left + up - corner : left || up);
      metres[i] = steps[i] * unit;
    }
    await breath();
  }
  return { metres, width, height };
}

/** A picture as a texture that is ready to upload. `scale` below 1 saves memory on phones. */
async function toTexture(file, scale = 1) {
  const options = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  let picture = await createImageBitmap(file, options);
  if (scale < 1) {
    const small = await createImageBitmap(picture, {
      ...options,
      resizeWidth: Math.round(picture.width * scale),
      resizeHeight: Math.round(picture.height * scale),
      resizeQuality: 'high',
    });
    picture.close();
    picture = small;
  }
  const texture = new THREE.Texture(picture);
  return Object.assign(texture, {
    flipY: false,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    anisotropy: 8,
    needsUpdate: true,
  });
}

export function plainTexture(r, g, b, a) {
  const texture = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1);
  texture.needsUpdate = true;
  return texture;
}
