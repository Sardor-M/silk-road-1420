import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { keepStill } from './copies.js';
import { patiently } from './download.js';

/** Pictures with more pixels than this are halved for phones. */
const LARGE = 1024 * 1024;
const halve = ({ width, height }) => ({
  resizeWidth: width / 2,
  resizeHeight: height / 2,
  resizeQuality: 'medium',
  premultiplyAlpha: 'none',
  colorSpaceConversion: 'none',
});

/** Loads and caches files, and reports progress to the loading screen. frugal: for phones, see `texture`. */
export function createAssets({ onProgress, frugal = false } = {}) {
  const manager = new THREE.LoadingManager();
  manager.onProgress = (_url, done, total) => onProgress?.(done, total);
  const gltfLoader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
  const textureLoader = new THREE.TextureLoader(manager);
  const cache = new Map();
  const once = (key, make) => {
    if (!cache.has(key)) cache.set(key, make());
    return cache.get(key);
  };

  return {
    gltf: (url) => once(url, () => patiently(() => gltfLoader.loadAsync(url))),
    /**
     * kind: 'color' for albedo and emissive, 'data' for normal, roughness and masks
     * large: a phone may get the picture at half its size. Nobody sees it there, but these pictures fill most of its memory.
     */
    texture: (url, { kind = 'color', repeat = true, large = false } = {}) =>
      once(`${url}|${kind}|${repeat}`, async () => {
        const t = await patiently(() => textureLoader.loadAsync(url));
        if (frugal && large && t.image.width * t.image.height > LARGE) t.image = await createImageBitmap(t.image, halve(t.image));
        t.colorSpace = kind === 'color' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 16;
        return keepStill(t);
      }),
  };
}
