/** Contact sheet of baked colour maps: node tools/tiles/sheet.mjs out.png 1600 name name ... (add "x2" to repeat 2 x 2) */
import sharp from 'sharp';
import { CATALOG } from '../../src/world/tiles/catalog.js';
const [out, size, ...names] = process.argv.slice(2);
const tall = Number(size) / 2,
  cells = [];
let left = 0;
for (const name of names) {
  const { w, h } = CATALOG[name],
    width = Math.round((tall * w) / h);
  cells.push({
    input: await sharp(`public/textures/tiles/${name}.color.webp`).resize(width, tall, { fit: 'fill' }).toBuffer(),
    left,
    top: 0,
  });
  left += width + 8;
}
await sharp({ create: { width: left, height: tall, channels: 3, background: '#111' } })
  .composite(cells)
  .toFile(out);
