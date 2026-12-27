/** PNG -> WebP into public/textures/river:  node tools/river/encode.mjs <png folder> [name-part] */
import sharp from 'sharp';
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';

const [from, only = ''] = process.argv.slice(2),
  to = 'public/textures/river';
const QUALITY = { ripples: 92 };
mkdirSync(to, { recursive: true });
for (const file of readdirSync(from).filter((f) => f.endsWith('.png') && f.includes(only))) {
  const name = basename(file, '.png'),
    out = join(to, `${name}.webp`);
  await sharp(join(from, file))
    .webp({ quality: QUALITY[name] ?? 86, alphaQuality: 90, smartSubsample: true, effort: 6 })
    .toFile(out);
  console.log(name, (statSync(out).size / 1e6).toFixed(2), 'MB');
}
