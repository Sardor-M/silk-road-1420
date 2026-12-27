/**
 * Stacks the PNG files of tools/pass/textures.py into one tall picture each for colour and surface, and writes WebP.
 *   node tools/pass/encode.mjs <png folder>
 */
import sharp from 'sharp';
import { mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STONE_TILES } from '../../src/places/pass/world/stoneTiles.js';

const SIZE = 1024;
const from = process.argv[2];
const to = fileURLToPath(new URL('../../public/textures/pass/', import.meta.url));
mkdirSync(to, { recursive: true });

async function write(picture, name, options) {
  const file = join(to, `${name}.webp`);
  await picture.webp({ smartSubsample: true, effort: 6, ...options }).toFile(file);
  console.log(name, (statSync(file).size / 1e6).toFixed(2), 'MB');
}

for (const [kind, quality] of [
  ['color', 72],
  ['surface', 68],
]) {
  const layers = await Promise.all(
    STONE_TILES.map((name) =>
      sharp(join(from, `${name}-${kind}.png`))
        .resize(SIZE, SIZE)
        .png()
        .toBuffer(),
    ),
  );
  const stack = sharp({ create: { width: SIZE, height: SIZE * layers.length, channels: 3, background: '#808080' } }).composite(
    layers.map((input, i) => ({ input, left: 0, top: i * SIZE })),
  );
  await write(stack, `stone-${kind}`, { quality });
}
// ordinary WebP lets the three masks bleed into each other
await write(sharp(join(from, 'blots.png')), 'blots', { nearLossless: true, quality: 40 });
