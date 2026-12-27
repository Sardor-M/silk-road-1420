/**
 * Downloads the open data behind the map into a folder of your choice, about 165 MB:
 *   node tools/atlas/fetch.mjs <folder> [seconds]
 * It stops after so many seconds, 55 if none are given, and goes on when it is run again: files that are already there are not
 * asked for twice. Once it says 'complete', run tools/atlas/build.mjs with the same folder.
 *
 * Sentinel-2 cloudless 2016, https://cloudless.eox.at, CC BY 4.0. Later years have a stricter licence; do not switch.
 * Copernicus DEM GLO-90, https://registry.opendata.aws/copernicus-dem, free with the notice shown on the credits page.
 * Natural Earth, https://www.naturalearthdata.com, public domain.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { around, CLOSE_KM, COUNTRY, FAR, NEAR_KM, REGION, SPOTS, WILD, WILD_KM } from '../../src/atlas/areas.js';
import { tilesOf } from './mercator.mjs';
import { readCog } from './cog.mjs';

const folder = process.argv[2];
if (!folder) throw new Error('usage: node tools/atlas/fetch.mjs <folder>');
const LIMIT_MB = 300,
  seconds = Number(process.argv[3] || 55);
const until = Date.now() + seconds * 1000;
const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; map-preparation/1.0)' };
const SOURCES = {
  sentinel: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g',
  dem: 'https://copernicus-dem-90m.s3.amazonaws.com',
  earth: 'https://naturalearth.s3.amazonaws.com',
};

const ledger = join(folder, 'bytes.json');
for (const kind of Object.keys(SOURCES)) mkdirSync(join(folder, kind), { recursive: true });
const bytes = existsSync(ledger) ? JSON.parse(readFileSync(ledger, 'utf8')) : { sentinel: 0, dem: 0, earth: 0 };
const total = () => Object.values(bytes).reduce((a, b) => a + b, 0) / 1e6;

async function get(kind, path, range) {
  if (total() > LIMIT_MB) throw new Error(`stopped at ${LIMIT_MB} MB`);
  const headers = range ? { ...HEADERS, Range: `bytes=${range[0]}-${range[1]}` } : HEADERS;
  const answer = await fetch(`${SOURCES[kind]}/${path}`, { headers });
  if (answer.status === 404) return null;
  if (!answer.ok) throw new Error(`${answer.status} for ${path}`);
  const data = Buffer.from(await answer.arrayBuffer());
  bytes[kind] += data.length;
  return data;
}

async function save(file, kind, path) {
  const data = await get(kind, path);
  if (!data) throw new Error(`404 for ${path}`);
  writeFileSync(file, data);
}

/** A few requests at a time with a pause after each, so that the servers are not burdened. */
async function politely(jobs, atOnce) {
  const queue = [...jobs];
  let left = 0;
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      if (Date.now() > until) {
        left++;
        continue;
      }
      await job();
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
  };
  try {
    await Promise.all(Array.from({ length: atOnce }, worker));
  } finally {
    writeFileSync(ledger, JSON.stringify(bytes));
  }
  return left;
}

const wanted = [
  [COUNTRY, 8],
  [FAR, 5],
  [REGION, 11],
  [around(WILD, WILD_KM), 13],
  [around(WILD, CLOSE_KM), 14],
];
for (const spot of Object.values(SPOTS)) wanted.push([around(spot, NEAR_KM), 13], [around(spot, CLOSE_KM), 14]);
const pictures = new Set(wanted.flatMap(([area, zoom]) => tilesOf(area, zoom).map(({ x, y }) => `${zoom}/${y}/${x}`)));
const missingPictures = [...pictures]
  .map((path) => [path, join(folder, 'sentinel', `${path.replaceAll('/', '-')}.jpg`)])
  .filter(([, file]) => !existsSync(file));

/** One square degree of heights: `step` is the size of a cell in the 1200-cell original, 1, 2 or 4. */
const degrees = new Map();
const cover = (area, step) => {
  for (let lat = Math.floor(area.south); lat < area.north; lat++) {
    for (let lon = Math.floor(area.west); lon < area.east; lon++) degrees.set(`${lat}-${lon}-${step}`, { lat, lon, step });
  }
};
cover(COUNTRY, 4);
cover(REGION, 2);
for (const spot of Object.values(SPOTS)) cover(around(spot, NEAR_KM), 1);
const missingHeights = [...degrees].map(([name, d]) => [join(folder, 'dem', `${name}.f32`), d]).filter(([file]) => !existsSync(file));

const EARTH = [
  '50m_cultural/ne_50m_admin_0_countries.zip',
  '10m_cultural/ne_10m_admin_0_boundary_lines_land.zip',
  '10m_cultural/ne_10m_populated_places_simple.zip',
  '10m_physical/ne_10m_rivers_lake_centerlines.zip',
];
const missingEarth = EARTH.map((path) => [path, join(folder, 'earth', path.split('/')[1])]).filter(([, file]) => !existsSync(file));

const left = await politely(
  [
    ...missingEarth.map(
      ([path, file]) =>
        () =>
          save(file, 'earth', path),
    ),
    ...missingPictures.map(
      ([path, file]) =>
        () =>
          save(file, 'sentinel', `${path}.jpg`),
    ),
    ...missingHeights.map(([file, { lat, lon, step }]) => async () => {
      const name = `Copernicus_DSM_COG_30_N${lat}_00_E${String(lon).padStart(3, '0')}_00_DEM`;
      const cells = await readCog((from, to) => get('dem', `${name}/${name}.tif`, [from, to]), 1200 / step);
      writeFileSync(file, cells ? Buffer.from(cells.buffer) : Buffer.alloc(0));
    }),
  ],
  5,
);
console.log(
  left ? `${left} files left, run it again` : 'complete',
  Object.fromEntries(Object.entries(bytes).map(([k, v]) => [k, `${(v / 1e6).toFixed(1)} MB`])),
);
