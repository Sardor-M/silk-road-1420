/** Painted layers side by side.   node tools/surfaces/sheet.mjs out.jpg <pixels> <file.webp> ... */
import sharp from 'sharp';

const [out, size, ...files] = process.argv.slice(2),
  S = Number(size),
  across = Math.min(files.length, 4);
const tiles = await Promise.all(
  files.map(async (file, i) => ({
    input: await sharp(file).resize(S, S, { fit: 'cover', position: 'left top' }).toBuffer(),
    left: (i % across) * (S + 6),
    top: Math.floor(i / across) * (S + 6),
  })),
);
const canvas = { width: across * (S + 6), height: Math.ceil(files.length / across) * (S + 6), channels: 3, background: '#000' };
await sharp({ create: canvas }).composite(tiles).jpeg({ quality: 92 }).toFile(out);
