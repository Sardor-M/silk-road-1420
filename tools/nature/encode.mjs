/**
 * Joins the square tiles of each set into one WebP, in columns as src/nature/tiles.js reads them:
 * node tools/nature/encode.mjs <png folder> [set]
 */
import sharp from 'sharp';
import { readdirSync, mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const [from, only = ''] = process.argv.slice(2);
const to = fileURLToPath(new URL('../../public/textures/nature/', import.meta.url));
const SETS = { plants: { color: 82, surface: 80 }, ground: { color: 76, surface: 70 } };
const COLUMN = 24;
mkdirSync(to, { recursive: true });

for (const [set, kinds] of Object.entries(SETS)) {
  if (!set.includes(only)) continue;
  for (const [kind, quality] of Object.entries(kinds)) {
    const files = readdirSync(from)
      .filter((f) => f.startsWith(`${set}-`) && f.endsWith(`-${kind}.png`))
      .sort();
    const { width } = await sharp(join(from, files[0])).metadata();
    const columns = Math.ceil(files.length / COLUMN),
      rows = Math.min(files.length, COLUMN);
    const create = { width: width * columns, height: width * rows, channels: 3, background: '#000' };
    const strip = sharp({ create, limitInputPixels: false });
    const out = join(to, `${set}-${kind}.webp`);
    await strip
      .composite(files.map((f, i) => ({ input: join(from, f), left: Math.floor(i / COLUMN) * width, top: (i % COLUMN) * width })))
      .webp({ quality, smartSubsample: true, effort: 5 })
      .toFile(out);
    console.log(`${set}-${kind}: ${files.length} tiles, ${(statSync(out).size / 1e6).toFixed(2)} MB`);
  }
}
