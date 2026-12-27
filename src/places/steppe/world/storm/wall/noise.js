import * as THREE from 'three/webgpu';

/** Cuts the sheet made by tools/steppe/textures.mjs (128 slices, 16 x 8) into a cube of noise. */
export async function loadBillow(assets) {
  const sheet = await assets.texture('textures/steppe/billow.webp', { kind: 'data' }),
    N = 128;
  const canvas = document.createElement('canvas');
  canvas.width = N * 16;
  canvas.height = N * 8;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  c.drawImage(sheet.image, 0, 0);
  const data = new Uint8Array(N ** 3 * 4);
  for (let k = 0; k < N; k++) data.set(c.getImageData((k & 15) * N, (k >> 4) * N, N, N).data, k * N * N * 4);
  const cube = new THREE.Data3DTexture(data, N, N, N);
  cube.format = THREE.RGBAFormat;
  cube.minFilter = cube.magFilter = THREE.LinearFilter;
  cube.wrapS = cube.wrapT = cube.wrapR = THREE.RepeatWrapping;
  cube.needsUpdate = true;
  return cube;
}
