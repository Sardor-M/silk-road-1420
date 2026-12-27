import * as THREE from 'three/webgpu';
import { keepStill } from '../core/copies.js';
import { download } from '../core/download.js';
import { GRAINS, GRAIN_NAMES } from './grains.js';

const FOLDER = `${import.meta.env.BASE_URL}textures/surfaces/`;

/** Reads a picture whose channels lie under each other, all in grey, as one list of bytes. */
async function readStack(file, size, channels) {
  const image = await createImageBitmap(await download(`${FOLDER}${file}.webp`, 'blob'), {
    resizeWidth: size,
    resizeHeight: size * channels,
    colorSpaceConversion: 'none',
  });
  const context = new OffscreenCanvas(size, size * channels).getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0);
  image.close();
  return context.getImageData(0, 0, size, size * channels).data;
}

function finish(texture, anisotropy) {
  return Object.assign(keepStill(texture), {
    format: THREE.RGBAFormat,
    colorSpace: THREE.NoColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearMipmapLinearFilter,
    generateMipmaps: true,
    anisotropy,
    needsUpdate: true,
  });
}

/** Close-up detail as an array: slope along u and v (0.5 is flat, 0 and 1 are 45 degrees), tone, mask. */
async function loadGrains(size) {
  const px = size * size,
    data = new Uint8Array(px * 4 * GRAIN_NAMES.length),
    last = size - 1;
  await Promise.all(
    GRAIN_NAMES.map(async (name, layer) => {
      const from = await readStack(name, size, 3),
        { size: metres, deep } = GRAINS[name];
      const steep = (deep * size) / metres / 2; // the slope across two pixels, for heights of 0..255
      for (let y = 0, i = 0, o = layer * px * 4; y < size; y++) {
        const up = ((y - 1) & last) * size,
          down = ((y + 1) & last) * size,
          row = y * size;
        for (let x = 0; x < size; x++, i++, o += 4) {
          data[o] = 127.5 - (from[(row + ((x + 1) & last)) * 4] - from[(row + ((x - 1) & last)) * 4]) * steep * 0.5;
          data[o + 1] = 127.5 - (from[(down + x) * 4] - from[(up + x) * 4]) * steep * 0.5;
          data[o + 2] = from[(px + i) * 4];
          data[o + 3] = from[(2 * px + i) * 4];
        }
      }
    }),
  );
  return finish(new THREE.DataArrayTexture(data, size, size, GRAIN_NAMES.length), 4);
}

/** Falling plaster, cracks, repairs and rain, for old mud walls. */
async function loadWear(size) {
  const px = size * size,
    from = await readStack('wear', size, 4),
    data = new Uint8Array(px * 4);
  for (let i = 0; i < px; i++) for (let c = 0; c < 4; c++) data[i * 4 + c] = from[(c * px + i) * 4];
  return finish(new THREE.DataTexture(data, size, size), 1);
}

let loading = null;
/** The close-up textures, shared by every material of the site. */
export function loadCloseUps({ detail = 2 } = {}) {
  loading ??= Promise.all([loadGrains(detail >= 2 ? 1024 : 512), loadWear(1024)]).then(([grain, wear]) => ({ grain, wear }));
  return loading;
}
