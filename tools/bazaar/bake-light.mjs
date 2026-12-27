/**
 * Works out the soft light inside the street and saves public/textures/bazaar/light.bin.
 *   node tools/bazaar/bake-light.mjs      Run it again after moving walls, awnings or lamps.
 */
import { writeFileSync } from 'node:fs';
import { Site } from '../../src/world/bazaar/kit/site.js';
import { build } from '../../src/world/bazaar/build.js';
import { GRID, BOUNCE_SCALE } from '../../src/world/bazaar/light.js';

const [NX, NY, NZ] = GRID.cells,
  CELL = GRID.max.map((m, i) => (m - GRID.min[i]) / GRID.cells[i]);
const count = NX * NY * NZ,
  id = (x, y, z) => x + NX * (y + NY * z);
const site = build(new Site(() => 0));

// share of light each cell lets through
const pass = new Float32Array(count).fill(1);
const fill = (b) => {
  const lo = [],
    hi = [];
  for (let a = 0; a < 3; a++) {
    const p = (b.min[a] - GRID.min[a]) / CELL[a],
      q = (b.max[a] - GRID.min[a]) / CELL[a];
    let i = Math.floor(p),
      j = Math.ceil(q) - 1;
    if (j > i && i + 1 - p < 0.4) i++;
    if (j > i && q - j < 0.4) j--;
    lo[a] = Math.max(0, i);
    hi[a] = Math.min(GRID.cells[a] - 1, j);
  }
  for (let z = lo[2]; z <= hi[2]; z++)
    for (let y = lo[1]; y <= hi[1]; y++) for (let x = lo[0]; x <= hi[0]; x++) pass[id(x, y, z)] = Math.min(pass[id(x, y, z)], b.pass);
};
site.blockers.forEach(fill);
fill({ min: [GRID.min[0], GRID.min[1], GRID.min[2]], max: [GRID.max[0], 0, GRID.max[2]], pass: 0 }); // the ground

// evenly spread directions
const RAYS = 96,
  dirs = Array.from({ length: RAYS }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / RAYS,
      r = Math.sqrt(1 - y * y),
      a = i * 2.399963;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
const skyDirs = dirs.filter((d) => d[1] > 0).length,
  STEP = 0.3;

/** Walks a ray through the grid. Returns light left on leaving, and calls hit(cell, share) where some is stopped. */
function walk(x, y, z, d, far, hit) {
  let left = 1,
    last = id(Math.floor(x), Math.floor(y), Math.floor(z)),
    from = last;
  for (let t = STEP; t < far; t += STEP) {
    const px = x + (d[0] * t) / CELL[0],
      py = y + (d[1] * t) / CELL[1],
      pz = z + (d[2] * t) / CELL[2];
    if (px < 0 || py < 0 || pz < 0 || px >= NX || py >= NY || pz >= NZ) return left;
    const c = id(px | 0, py | 0, pz | 0);
    if (c !== last) {
      last = c;
      if (pass[c] < 1) {
        hit?.(from, left * (1 - pass[c]));
        left *= pass[c];
        if (left < 0.02) return 0;
      }
    }
    if (pass[c] === 1) from = c;
  }
  return left;
}

const inGrid = (list, soft) =>
  list
    .map((l) => ({
      soft,
      c: [l.position.x, l.position.y, l.position.z].map((v, i) => (v - GRID.min[i]) / CELL[i]),
      I: l.intensity ?? 18,
      R: l.range ?? 11,
    }))
    .filter((l) => l.c.every((v, i) => v > 0 && v < GRID.cells[i]));
const lamps = [...inGrid(site.lamps, false), ...inGrid(site.glows, true)];
const direct = new Float32Array(count),
  open = new Float32Array(count),
  seenBy = new Float32Array(count),
  soft = new Float32Array(count);
for (const l of lamps) {
  const reach = CELL.map((c) => Math.ceil(l.R / c));
  for (let z = Math.max(0, (l.c[2] - reach[2]) | 0); z < Math.min(NZ, l.c[2] + reach[2]); z++)
    for (let y = 0; y < NY; y++)
      for (let x = 0; x < NX; x++) {
        const i = id(x, y, z);
        if (pass[i] < 1) continue;
        const v = [(l.c[0] - x - 0.5) * CELL[0], (l.c[1] - y - 0.5) * CELL[1], (l.c[2] - z - 0.5) * CELL[2]],
          dist = Math.max(0.4, Math.hypot(...v));
        if (dist > l.R) continue;
        const e = (l.I / dist ** 2) * (1 - (dist / l.R) ** 4) ** 2;
        const got =
          e *
          walk(
            x + 0.5,
            y + 0.5,
            z + 0.5,
            v.map((q) => q / dist),
            dist - 0.3,
          );
        direct[i] += got;
        if (l.soft) soft[i] += (got * 0.45) / Math.PI;
        else {
          open[i] += e;
          seenBy[i] += got;
        } // small flames are not real lights, so their first light is baked too
      }
}

let seen = seenBy.map((d, i) => (open[i] > 0 ? d / open[i] : 1)),
  sky = new Float32Array(count),
  warm = new Float32Array(count);
const ALBEDO = 0.42;
for (let round = 0; round < 3; round++) {
  const s2 = new Float32Array(count),
    w2 = new Float32Array(count);
  for (let z = 0; z < NZ; z++)
    for (let y = 0; y < NY; y++)
      for (let x = 0; x < NX; x++) {
        const i = id(x, y, z);
        if (pass[i] < 1) continue;
        let s = 0,
          w = 0;
        for (const d of dirs) {
          const out = walk(x + 0.5, y + 0.5, z + 0.5, d, 26, (c, share) => {
            s += share * ALBEDO * sky[c] * 0.5;
            w += share * ALBEDO * ((direct[c] * 0.5) / Math.PI + warm[c]);
          });
          if (d[1] > 0) s += out;
        }
        s2[i] = Math.min(1, s / skyDirs);
        w2[i] = w / RAYS;
      }
  sky = s2;
  warm = w2;
}

warm = warm.map((w, i) => w + soft[i]);

// spread values into the walls, so that sampling near a surface never picks up black
for (let n = 0; n < 2; n++) {
  const s2 = sky.slice(),
    w2 = warm.slice(),
    v2 = seen.slice(),
    p2 = pass.slice();
  for (let z = 1; z < NZ - 1; z++)
    for (let y = 1; y < NY - 1; y++)
      for (let x = 1; x < NX - 1; x++) {
        const i = id(x, y, z);
        if (pass[i] === 1) continue;
        let k = 0,
          s = 0,
          w = 0,
          v = 0;
        for (const o of [1, -1, NX, -NX, NX * NY, -NX * NY])
          if (pass[i + o] === 1) {
            k++;
            s += sky[i + o];
            w += warm[i + o];
            v += seen[i + o];
          }
        if (k) {
          s2[i] = s / k;
          w2[i] = w / k;
          v2[i] = v / k;
          p2[i] = 1;
        }
      }
  sky = s2;
  warm = w2;
  seen = v2;
  pass.set(p2);
}

const out = Buffer.alloc(count * 4, 255);
let top = 0;
for (let i = 0; i < count; i++) {
  out[i * 4] = Math.min(255, sky[i] * 255);
  out[i * 4 + 1] = Math.min(255, (warm[i] / BOUNCE_SCALE) * 255);
  out[i * 4 + 2] = seen[i] * 255;
  top = Math.max(top, warm[i]);
}
writeFileSync('public/textures/bazaar/light.bin', out);
const mid = (x, y, z) => {
  const c = [x, y, z].map((v, i) => Math.floor((v - GRID.min[i]) / CELL[i]));
  return [sky[id(...c)].toFixed(2), warm[id(...c)].toFixed(2), seen[id(...c)].toFixed(2)];
};
console.log(
  'lamps',
  lamps.length,
  'brightest bounce',
  top.toFixed(2),
  'lane',
  mid(-42, 1.5, 180),
  'shop',
  mid(-47.5, 1.5, 178),
  'gate',
  mid(-42, 1.5, 108),
);
