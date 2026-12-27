/** Turns the painted sheets into WebP: node tools/people/encode.mjs <folder with cloth.png and faces.png> */
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
const from = process.argv[2],
  to = new URL('../../public/textures/people/', import.meta.url).pathname;
const dir = decodeURIComponent(to);
mkdirSync(dir, { recursive: true });
for (const [name, quality] of [
  ['cloth', 78],
  ['faces', 86],
]) {
  const info = await sharp(`${from}/${name}.png`).webp({ quality, smartSubsample: true, effort: 6 }).toFile(`${dir}${name}.webp`);
  console.log(name, info.width, 'x', info.height, Math.round(info.size / 1024), 'kB');
}
