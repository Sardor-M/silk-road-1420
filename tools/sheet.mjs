/** Joins screenshots into one picture: node tools/sheet.mjs out.jpg 2 a.png b.png ... (2 = columns) */
import sharp from 'sharp';
const [out, cols, ...files] = process.argv.slice(2);
const meta = await sharp(files[0]).metadata(),
  w = Math.min(1000, meta.width),
  h = Math.round((w * meta.height) / meta.width),
  n = Number(cols);
const tiles = await Promise.all(
  files.map(async (f, i) => ({ input: await sharp(f).resize(w, h).toBuffer(), left: (i % n) * w, top: Math.floor(i / n) * h })),
);
await sharp({ create: { width: w * n, height: h * Math.ceil(files.length / n), channels: 3, background: '#000' } })
  .composite(tiles)
  .jpeg({ quality: 86 })
  .toFile(out);
console.log('saved', out);
