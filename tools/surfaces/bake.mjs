/**
 * Paints the surfaces of the whole site, by arithmetic only.
 *   node tools/surfaces/bake.mjs [name ...]     every layer and every grain, wear and marks, or just these
 * Layers go to public/textures/bazaar/ as <name>.webp and <name>-h.webp (height).
 * Grains and wear go to public/textures/surfaces/ as one grey picture with the channels under each other.
 */
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { clamp } from './noise.mjs';
import { S } from './field.mjs';
import { PAINT_GRAIN } from './grains.mjs';
import { PAINT_WEAR } from './wear.mjs';
import { paintMarks } from './marks.mjs';
import { PAINT_LAYER } from './layers/index.mjs';

const LAYERS = 'public/textures/bazaar/',
  SURFACES = 'public/textures/surfaces/';
for (const folder of [LAYERS, SURFACES]) mkdirSync(folder, { recursive: true });

const bytes = (fields) => {
  const out = Buffer.alloc(S * S * fields.length);
  fields.forEach((f, n) => {
    for (let i = 0; i < f.length; i++) out[n * S * S + i] = clamp(f[i]) * 255 + 0.5;
  });
  return out;
};
const grey = (fields) => sharp(bytes(fields), { raw: { width: S, height: S * fields.length, channels: 1 } });

async function saveLayer(name) {
  const { rgb, height } = await PAINT_LAYER[name]();
  const colour = Buffer.alloc(S * S * 3);
  for (let i = 0; i < colour.length; i++) colour[i] = clamp(rgb[i]) * 255 + 0.5;
  const a = await sharp(colour, { raw: { width: S, height: S, channels: 3 } })
    .webp({ quality: 86, smartSubsample: true })
    .toFile(`${LAYERS}${name}.webp`);
  const b = await grey([height]).webp({ quality: 82 }).toFile(`${LAYERS}${name}-h.webp`);
  return a.size + b.size;
}
const saveGrain = async (name) => {
  const { height, shade, mask } = PAINT_GRAIN[name]();
  return (await grey([height, shade, mask]).webp({ quality: 74 }).toFile(`${SURFACES}${name}.webp`)).size;
};
const saveWear = async () => {
  const fields = Object.values(PAINT_WEAR).map((paint) => paint());
  return (await grey(fields).webp({ quality: 88 }).toFile(`${SURFACES}wear.webp`)).size;
};
const saveMarks = async () => {
  const { width, height, out } = paintMarks(),
    image = sharp(Buffer.from(out.map((x) => x * 255 + 0.5)), { raw: { width, height, channels: 1 } });
  return (await image.webp({ quality: 80 }).toFile(`${SURFACES}marks.webp`)).size;
};

const SAVE = {
  ...Object.fromEntries(Object.keys(PAINT_LAYER).map((name) => [name, saveLayer])),
  ...Object.fromEntries(Object.keys(PAINT_GRAIN).map((name) => [name, saveGrain])),
  wear: saveWear,
  marks: saveMarks,
};
const wanted = process.argv.slice(2);
for (const name of wanted.length ? wanted : Object.keys(SAVE)) {
  const start = Date.now(),
    size = await SAVE[name](name);
  console.log(name.padEnd(10), `${size >> 10} KB`, `${Date.now() - start} ms`);
}
