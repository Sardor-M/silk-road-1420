import * as THREE from 'three/webgpu';
import { download } from '../../../../core/download.js';

/**
 * The shape of the plain from above, worked out beforehand by tools/inn/bake-plain.mjs: red and green hold its slopes,
 * blue where mist lies, alpha how pale the soil is. The mesh is too coarse far out to carry these itself.
 */
export const PLAIN = { size: 640, reach: 1100, x: 0, z: -170, steepest: 0.8 };

export async function loadPlain() {
  const { size } = PLAIN,
    file = await download(`${import.meta.env.BASE_URL}textures/inn/plain.bin`).catch(() => null),
    baked = file?.byteLength === size * size * 4;
  if (!baked) console.warn('inn: no map of the plain, run node tools/inn/bake-plain.mjs');
  const data = baked ? new Uint8Array(file) : new Uint8Array(size * size * 4).map((_, i) => (i % 4 < 2 ? 128 : 0));
  const map = new THREE.DataTexture(data, size, size);
  Object.assign(map, {
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: true,
    anisotropy: 4,
    needsUpdate: true,
  });
  return map;
}
