/**
 * Makes the pictures and heights of public/atlas from the raw data that tools/atlas/fetch.mjs downloaded:
 *   node tools/atlas/build.mjs <folder> [country,region,outline,tashkent,…,lines]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import sharp from 'sharp';
import { around, CLOSE_KM, COUNTRY, DESERT, FAR, NEAR_KM, REGION, SPOTS, WILD, WILD_KM } from '../../src/atlas/areas.js';
import { blur, eachPixel, heights, picture, sample } from './raster.mjs';
import { changed, lineDistance, paintPast } from './past.mjs';
import { joinRings, readShapes } from './shapes.mjs';
import { BEDS, townPlan } from './towns.mjs';
import { CITIES } from './cities.mjs';
import { fractal } from './noise.mjs';
import { HOURS } from '../../src/atlas/hours.js';

const [folder, only] = process.argv.slice(2);
if (!folder) throw new Error('usage: node tools/atlas/build.mjs <folder> [parts]');
const wanted = (name) => !only || only.split(',').includes(name);
const OUT = 'public/atlas';
mkdirSync(OUT, { recursive: true });

const report = (name, bytes) => console.log(`${name.padEnd(24)} ${(bytes / 1024).toFixed(0)} KB`);
async function savePicture(name, data, width, height, channels, quality) {
  const webp = sharp(data, { raw: { width, height, channels } }).webp({
    quality,
    alphaQuality: 70,
    effort: 6,
    smartSubsample: true,
  });
  report(name, (await webp.toFile(join(OUT, `${name}.webp`))).size);
}
/** Heights as differences from their neighbours in steps of `unit` metres, low and high bytes apart: these pack well. */
function saveHeights(name, plane, width, height, unit) {
  const steps = Int32Array.from(plane, (v) => Math.round(Math.max(-150, v) / unit)),
    low = Buffer.alloc(width * height),
    high = Buffer.alloc(width * height);
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) {
      const left = x ? steps[i - 1] : 0,
        up = y ? steps[i - width] : 0,
        corner = x && y ? steps[i - width - 1] : 0;
      const d = steps[i] - (x && y ? left + up - corner : left || up),
        zigzag = d < 0 ? -d * 2 - 1 : d * 2;
      low[i] = zigzag & 255;
      high[i] = zigzag >> 8;
    }
  }
  const head = Buffer.alloc(12);
  head.writeUInt32LE(width, 0);
  head.writeUInt32LE(height, 4);
  head.writeFloatLE(unit, 8);
  const packed = deflateRawSync(Buffer.concat([low, high]), { level: 9 });
  writeFileSync(join(OUT, `${name}.bin`), Buffer.concat([head, packed]));
  report(`${name} heights`, packed.length);
}

/** Shifts the colours of one picture so that, over the ground both show, their means and contrasts agree. */
function matchColours(rgb, area, width, height, model, modelArea, modelWidth, modelHeight) {
  const both = {
    west: Math.max(area.west, modelArea.west),
    east: Math.min(area.east, modelArea.east),
    south: Math.max(area.south, modelArea.south),
    north: Math.min(area.north, modelArea.north),
  };
  const SIDE = 220;
  for (let c = 0; c < 3; c++) {
    const stats = [
      [rgb, area, width, height],
      [model, modelArea, modelWidth, modelHeight],
    ].map(([data, a, w, h]) => {
      const rx = Math.max(1, Math.round((((both.east - both.west) / SIDE) * (w / (a.east - a.west))) / 2)),
        values = [];
      eachPixel(both, SIDE, SIDE, (_, lon, lat) => {
        const x = ((lon - a.west) / (a.east - a.west)) * w,
          y = ((a.north - lat) / (a.north - a.south)) * h;
        let sum = 0;
        for (const dy of [-rx, 0, rx]) for (const dx of [-rx, 0, rx]) sum += sample(data, w, h, x + dx * 0.7, y + dy * 0.7, c, 3);
        values.push(sum / 9);
      });
      const mean = values.reduce((p, q) => p + q, 0) / values.length;
      return { mean, spread: Math.sqrt(values.reduce((p, q) => p + (q - mean) ** 2, 0) / values.length) };
    });
    const gain = Math.min(1.25, Math.max(0.75, stats[1].spread / stats[0].spread));
    for (let i = c; i < rgb.length; i += 3) rgb[i] = Math.max(0, Math.min(255, (rgb[i] - stats[0].mean) * gain + stats[1].mean));
  }
  return rgb;
}

const rivers = readShapes(join(folder, 'earth', 'ne_10m_rivers_lake_centerlines.zip'));
const course = (name) => rivers.filter((r) => r.fields.name === name).flatMap((r) => r.parts);
const great = [...course('Syr Darya'), ...course('Amu Darya'), ...course('Naryn')];

const size = { country: [4096, 3264], region: [4096, 3872] };
const region = await picture(folder, REGION, 11, ...size.region);
const wild = (km, zoom, side) =>
  picture(folder, around(WILD, km), zoom, side, side).then((rgb) => ({
    rgb: matchColours(rgb, around(WILD, km), side, side, region, REGION, ...size.region),
    size: side,
    km,
  }));

const DESERT_KM = 80;
const desert = async (side) => ({ rgb: await picture(folder, DESERT, 11, side, side), size: side, km: DESERT_KM });

const MASK = [1024, 968];
const small = await picture(folder, REGION, 11, ...MASK);
const regionMask = changed(small, heights(folder, REGION, 2, ...MASK), REGION, ...MASK);
const inRegion = (lon, lat) =>
  sample(
    regionMask,
    ...MASK,
    ((lon - REGION.west) / (REGION.east - REGION.west)) * MASK[0] - 0.5,
    ((REGION.north - lat) / (REGION.north - REGION.south)) * MASK[1] - 0.5,
  );

if (wanted('region')) {
  await savePicture('region', region, ...size.region, 3, 82);
  const [w, h] = [2048, 1936],
    high = heights(folder, REGION, 2, w, h);
  const past = paintPast({
    area: REGION,
    width: w,
    height: h,
    high,
    mask: inRegion,
    wild: await desert(520),
    river: lineDistance(
      [
        ...course('Syr Darya'),
        ...Object.values(BEDS)
          .filter((b) => b.water)
          .map((b) => b.line),
      ],
      REGION,
      w,
      h,
      6,
    ),
    bed: 0.16,
    detail: 0,
  });
  await savePicture('region-past', past, w, h, 4, 70);
  const grid = [1280, 1210];
  saveHeights('region', heights(folder, REGION, 2, ...grid), ...grid, 4);
}

if (wanted('country')) {
  const rgb = matchColours(await picture(folder, COUNTRY, 8, ...size.country), COUNTRY, ...size.country, region, REGION, ...size.region);
  await savePicture('country', rgb, ...size.country, 3, 76);
  const far = [1280, 1120];
  const wide = matchColours(await picture(folder, FAR, 5, ...far), FAR, ...far, rgb, COUNTRY, ...size.country);
  await savePicture('far', wide, ...far, 3, 62);
  const [w, h] = [2048, 1632],
    high = heights(folder, COUNTRY, 4, w, h),
    now = await picture(folder, COUNTRY, 8, w, h);
  matchColours(now, COUNTRY, w, h, region, REGION, ...size.region);
  const mask = changed(now, high, COUNTRY, w, h);
  const at = (lon, lat) =>
    sample(
      mask,
      w,
      h,
      ((lon - COUNTRY.west) / (COUNTRY.east - COUNTRY.west)) * w - 0.5,
      ((COUNTRY.north - lat) / (COUNTRY.north - COUNTRY.south)) * h - 0.5,
    );
  const past = paintPast({
    area: COUNTRY,
    width: w,
    height: h,
    high,
    mask: at,
    wild: await desert(180),
    river: lineDistance(great, COUNTRY, w, h, 8),
    bed: 0.3,
    detail: 0,
  });
  await savePicture('country-past', past, w, h, 4, 66);
  const grid = [1024, 816];
  saveHeights('country', heights(folder, COUNTRY, 4, ...grid), ...grid, 8);
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
for (const [id, spot] of Object.entries(SPOTS)) {
  if (!wanted(id)) continue;
  const levels = [
    ['near', NEAR_KM, 13, 2048, 1024, 80, wild(WILD_KM, 13, 1024)],
    ['close', CLOSE_KM, 14, 1280, 2048, 85, wild(CLOSE_KM, 14, 1400)],
  ];
  for (const [level, km, zoom, side, past, quality, sampleOfWild] of levels) {
    const area = around(spot, km),
      rgb = await picture(folder, area, zoom, side, side);
    matchColours(rgb, area, side, side, region, REGION, ...size.region);
    await savePicture(`${id}-${level}`, rgb, side, side, 3, quality);
    // the heights include houses and trees, which must not show as hills in the light of 1420
    const high = blur(heights(folder, area, 1, past, past), past, past, Math.round((past / km) * 0.09)),
      beds = Object.values(BEDS).filter((b) => b.places.includes(id));
    const river = beds.length
        ? lineDistance(
            beds.map((b) => b.line),
            area,
            past,
            past,
            6,
          )
        : null,
      halfBed = beds[0]?.half ?? 0;
    const own = changed(
      await picture(folder, area, zoom, 512, 512).then((d) => matchColours(d, area, 512, 512, region, REGION, ...size.region)),
      heights(folder, area, 1, 512, 512),
      area,
      512,
      512,
      true,
    );
    const mask = (lon, lat) => {
      const x = ((lon - area.west) / (area.east - area.west)) * 512 - 0.5,
        y = ((area.north - lat) / (area.north - area.south)) * 512 - 0.5;
      const farmed = Math.max(inRegion(lon, lat), sample(own, 512, 512, x, y));
      return id === 'samarkand' && level === 'close' ? 1 : farmed;
    };
    const land = paintPast({
      area,
      width: past,
      height: past,
      high,
      mask,
      wild: await sampleOfWild,
      river,
      bed: 0,
      belt: beds[0]?.belt,
      detail: level === 'close' ? 1 : 0.55,
      keep: river?.map((d) => smooth(halfBed * 1.25, halfBed * 0.8, d)),
    });
    const plan = level === 'close' ? townPlan(id, past) : null;
    const base = sharp(land, { raw: { width: past, height: past, channels: 4 } });
    const done = plan
      ? await base
          .composite([{ input: Buffer.from(plan) }])
          .raw()
          .toBuffer()
      : land;
    await savePicture(`${id}-${level}-past`, done, past, past, 4, 68);
  }
  saveHeights(id, heights(folder, around(spot, NEAR_KM), 1, 512, 512), 512, 512, 2);
}

const isOurs = (border) => [border.fields.adm0_left, border.fields.adm0_right].includes('Uzbekistan');

if (wanted('outline')) {
  const [w, h] = [1408, 1122],
    borders = readShapes(join(folder, 'earth', 'ne_10m_admin_0_boundary_lines_land.zip'));
  const x = (lon) => (((lon - COUNTRY.west) / (COUNTRY.east - COUNTRY.west)) * w).toFixed(2);
  const y = (lat) => (((COUNTRY.north - lat) / (COUNTRY.north - COUNTRY.south)) * h).toFixed(2);
  const rings = joinRings(borders.filter(isOurs).flatMap((b) => b.parts));
  const path = rings.map((ring) => `M${ring.map(([lon, lat]) => `${x(lon)} ${y(lat)}`).join('L')}Z`).join('');
  const drawing = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <rect width="100%" height="100%" fill="#000"/><path d="${path}" fill="#fff" fill-rule="evenodd"/></svg>`;
  const plane = await sharp(Buffer.from(drawing)).blur(1.6).removeAlpha().raw().toBuffer();
  await savePicture('outline', plane, w, h, 3, 70);
}

if (wanted('lines')) {
  const round = (line) => line.map((p) => p.map((v) => Number(v.toFixed(3)))),
    near = ([x, y]) => x > 52 && x < 78 && y > 33 && y < 49;
  const borders = readShapes(join(folder, 'earth', 'ne_10m_admin_0_boundary_lines_land.zip')).filter((s) =>
    s.parts.some((p) => p.some(near)),
  );
  const part = (filter) =>
    borders
      .filter(filter)
      .flatMap((s) => s.parts.map((p) => round(p.filter(near))))
      .filter((p) => p.length > 1);
  const towns = readShapes(join(folder, 'earth', 'ne_10m_populated_places_simple.zip'));
  const cities = CITIES.map(({ find, ...rest }) => {
    const town = towns.find((t) => t.fields.name === find && near(t.parts[0][0]));
    if (!town) throw new Error(`no city ${find}`);
    return { ...rest, at: round(town.parts[0])[0] };
  });
  const json = JSON.stringify({ border: part(isOurs), others: part((s) => !isOurs(s)), cities });
  writeFileSync(join(OUT, 'lines.json'), json);
  report('lines', json.length);
}

if (wanted('veils')) {
  const [w, h] = [480, 270];
  for (const [
    hour,
    {
      veil: [lit, shade],
    },
  ] of Object.entries(HOURS)) {
    if (hour === 'today') continue; // no page opens behind today's clouds
    const data = Buffer.alloc(w * h * 3);
    for (let y = 0, i = 0; y < h; y++) {
      for (let x = 0; x < w; x++, i++) {
        const u = x / 150,
          v = y / 150,
          puff = fractal(u, v, 7, 5),
          k = smooth(0.12, 0.88, 0.5 + (puff - fractal(u + 0.05, v - 0.12, 7, 5)) * 1.9 + (puff - 0.5) * 0.9 + (0.5 - y / h) * 0.2);
        for (let c = 0; c < 3; c++) data[i * 3 + c] = 255 * (shade[c] + (lit[c] - shade[c]) * k);
      }
    }
    await savePicture(
      `veil-${hour}`,
      await sharp(data, { raw: { width: w, height: h, channels: 3 } })
        .blur(5)
        .raw()
        .toBuffer(),
      w,
      h,
      3,
      82,
    );
  }
}
