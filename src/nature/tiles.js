import * as THREE from 'three/webgpu';
import { keepStill } from '../core/copies.js';
import { download } from '../core/download.js';

const PLANTS = [
  'elmA',
  'elmB',
  'mulberryA',
  'mulberryB',
  'poplar',
  'willow',
  'apricot',
  'plane',
  'juniper',
  'saxaul',
  'vine',
  'fallen',
  'thorn',
  'wormwood',
  'herbs',
  'blades',
  'plume',
  'feathers',
  'fruit',
  'reed',
  'elmBough',
  'mulberryBough',
  'poplarBough',
  'willowBough',
  'apricotBough',
  'planeBough',
  'juniperBough',
  'saxaulBough',
  'sallowBough',
  'elmBark',
  'mulberryBark',
  'poplarBark',
  'willowBark',
  'apricotBark',
  'planeBark',
  'juniperBark',
  'saxaulBark',
  'stone',
  'dung',
];
const GROUND = ['earth', 'dust', 'gravel', 'litter', 'mud', 'grit', 'sand', 'turf'];
const numbered = (names) => Object.fromEntries(names.map((name, i) => [name, i]));

/** Where each picture lies in the texture arrays, in the order in which tools/nature writes them. */
export const PLANT = numbered(PLANTS),
  SOIL = numbered(GROUND);
export const FIRST_BOUGH = PLANT.elmBough,
  FIRST_BARK = PLANT.elmBark;

/** WebP pictures end at 16383 pixels, so long sets stand in several columns of this many tiles. */
const COLUMN = 24;

async function pixels(url, size, count) {
  const file = await download(url, 'blob');
  const columns = Math.ceil(count / COLUMN),
    rows = Math.min(count, COLUMN);
  const options = { resizeWidth: size * columns, resizeHeight: size * rows, colorSpaceConversion: 'none' };
  const image = await createImageBitmap(file, options);
  const canvas = new OffscreenCanvas(size, size * count),
    g = canvas.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < columns; i++) g.drawImage(image, i * -size, i * rows * size);
  image.close();
  return g.getImageData(0, 0, size, size * count).data;
}

function toArray(data, size, count, format, colorSpace) {
  const t = new THREE.DataArrayTexture(data, size, size, count);
  return Object.assign(keepStill(t), {
    format,
    colorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearMipmapLinearFilter,
    generateMipmaps: true,
    anisotropy: 8,
    needsUpdate: true,
  });
}

/** One set of tiles as two texture arrays: colour with height (or coverage) in alpha, and the two slopes. */
export async function loadSet(path, count, size) {
  const [color, surface] = await Promise.all(['color', 'surface'].map((kind) => pixels(`textures/${path}-${kind}.webp`, size, count)));
  const slope = new Uint8Array(size * size * count * 2);
  for (let i = 0, a = 0; i < color.length; i += 4) {
    slope[a++] = surface[i];
    slope[a++] = surface[i + 1];
    color[i + 3] = surface[i + 2];
  }
  return {
    color: toArray(new Uint8Array(color.buffer), size, count, THREE.RGBAFormat, THREE.SRGBColorSpace),
    slope: toArray(slope, size, count, THREE.RGFormat, THREE.NoColorSpace),
  };
}

const sets = new Map();
const once = (name, count, size) => {
  if (!sets.has(name)) sets.set(name, loadSet(`nature/${name}`, count, size));
  return sets.get(name);
};
export const loadPlantTiles = (detail) => once('plants', PLANTS.length, detail ? 512 : 256);
export const loadGroundTiles = (detail) => once('ground', GROUND.length, detail > 1 ? 1024 : 512);
