/** PNG -> WebP:  node tools/landscape/encode.mjs <png folder> [name-part] */
import sharp from 'sharp';
import { readdirSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';

const [from, only = ''] = process.argv.slice(2);
const to = new URL('../../public/textures/landscape/', import.meta.url).pathname.replaceAll('%20', ' ');
const QUALITY = {
  'earth-color': 80,
  'earth-surface': 84,
  'brick-color': 80,
  'brick-surface': 86,
  'prints-surface': 86,
  'ruts-surface': 86,
  'sand-surface': 88,
};

for (const file of readdirSync(from).filter((f) => f.endsWith('.png') && f.includes(only))) {
  const name = basename(file, '.png'),
    out = join(to, `${name}.webp`);
  await sharp(join(from, file))
    .webp({ quality: QUALITY[name] ?? 86, alphaQuality: 70, smartSubsample: true, effort: 6 })
    .toFile(out);
  console.log(name, (statSync(out).size / 1e6).toFixed(2), 'MB');
}
