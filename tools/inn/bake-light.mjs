/**
 * Works out the soft light in and around the inn and saves public/textures/inn/light.bin (see src/places/inn/world/light.js).
 *   node tools/inn/bake-light.mjs      Run it again after moving walls or lamps. Takes about half a minute.
 */
import { writeFileSync } from 'node:fs';
import { build } from '../../src/places/inn/world/build/index.js';
import { GRID, BOUNCE_SCALE, DIRECT_SCALE } from '../../src/places/inn/world/light.js';

const [NX, NY, NZ] = GRID.cells,
  CELL = GRID.max.map((m, i) => (m - GRID.min[i]) / GRID.cells[i]),
  count = NX * NY * NZ;
const id = (x, y, z) => x + NX * (y + NY * z),
  site = build();

const solid = new Uint8Array(count);
function fill({ min, max, pass }) {
  if (pass > 0.5) return;
  const lo = [],
    hi = [];
  for (let a = 0; a < 3; a++) {
    // a cell counts as wall when its middle is inside; thin walls still fill one cell
    const p = (min[a] - GRID.min[a]) / CELL[a],
      q = (max[a] - GRID.min[a]) / CELL[a];
    let i = Math.ceil(p - 0.5),
      j = Math.floor(q - 0.5);
    if (j < i) i = j = Math.floor((p + q) / 2);
    lo[a] = Math.max(0, i);
    hi[a] = Math.min(GRID.cells[a] - 1, j);
  }
  for (let z = lo[2]; z <= hi[2]; z++) for (let y = lo[1]; y <= hi[1]; y++) for (let x = lo[0]; x <= hi[0]; x++) solid[id(x, y, z)] = 1;
}
site.blockers.forEach(fill);
fill({ min: [...GRID.min], max: [GRID.max[0], 0, GRID.max[2]], pass: 0 });

const RAYS = 72,
  dirs = Array.from({ length: RAYS }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / RAYS,
      r = Math.sqrt(1 - y * y),
      a = i * 2.399963;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  }),
  STEP = 0.4;
/** Follows a ray. Returns -1 when it leaves the grid or reaches `far`, else the last free cell before the wall. */
function walk(x, y, z, d, far) {
  const dx = (d[0] * STEP) / CELL[0],
    dy = (d[1] * STEP) / CELL[1],
    dz = (d[2] * STEP) / CELL[2];
  let from = id(x | 0, y | 0, z | 0);
  for (let t = STEP; t < far; t += STEP) {
    x += dx;
    y += dy;
    z += dz;
    if (x < 0 || y < 0 || z < 0 || x >= NX || y >= NY || z >= NZ) return -1;
    const c = id(x | 0, y | 0, z | 0);
    if (solid[c]) return from;
    from = c;
  }
  return -1;
}

const inGrid = (list, soft) =>
  list.map((l) => ({
    soft,
    c: [l.position.x, l.position.y, l.position.z].map((v, i) => (v - GRID.min[i]) / CELL[i]),
    I: l.intensity ?? 18,
    R: l.range ?? 11,
  }));
const lamps = [...inGrid(site.lamps, false), ...inGrid(site.glows, true)],
  direct = new Float32Array(count),
  open = new Float32Array(count),
  hit = new Float32Array(count),
  soft = new Float32Array(count);
for (const l of lamps) {
  const reach = CELL.map((c) => Math.ceil(l.R / c)),
    a = (i) => Math.max(0, Math.floor(l.c[i] - reach[i])),
    b = (i) => Math.min(GRID.cells[i], Math.ceil(l.c[i] + reach[i]));
  for (let z = a(2); z < b(2); z++)
    for (let y = a(1); y < b(1); y++)
      for (let x = a(0); x < b(0); x++) {
        const i = id(x, y, z);
        if (solid[i]) continue;
        const v = [(l.c[0] - x - 0.5) * CELL[0], (l.c[1] - y - 0.5) * CELL[1], (l.c[2] - z - 0.5) * CELL[2]],
          raw = Math.hypot(...v),
          dist = Math.max(0.6, raw);
        if (raw > l.R) continue;
        const e = (l.I / dist ** 2) * (1 - (dist / l.R) ** 4) ** 2,
          got =
            raw < 0.6 ||
            walk(
              x + 0.5,
              y + 0.5,
              z + 0.5,
              v.map((q) => q / raw),
              raw - 0.45,
            ) < 0
              ? e
              : 0;
        direct[i] += got;
        if (l.soft) soft[i] += (got * 0.45) / Math.PI;
        else {
          open[i] += e;
          hit[i] += got;
        }
      }
}
let seen = hit.map((d, i) => (open[i] > 0 ? d / open[i] : 1)),
  sky = new Float32Array(count),
  warm = new Float32Array(count);
const ALBEDO = 0.42,
  up = dirs.filter((d) => d[1] > 0).length;
for (let round = 0; round < 2; round++) {
  const s2 = new Float32Array(count),
    w2 = new Float32Array(count);
  for (let z = 0; z < NZ; z++)
    for (let y = 0; y < NY; y++)
      for (let x = 0; x < NX; x++) {
        const i = id(x, y, z);
        if (solid[i]) continue;
        let s = 0,
          w = 0;
        for (const d of dirs) {
          const c = walk(x + 0.5, y + 0.5, z + 0.5, d, 24);
          if (c < 0) {
            if (d[1] > 0) s++;
          } else {
            s += ALBEDO * sky[c] * 0.5;
            w += ALBEDO * ((direct[c] * 0.5) / Math.PI + warm[c]);
          }
        }
        s2[i] = Math.min(1, s / up);
        w2[i] = w / RAYS;
      }
  sky = s2;
  warm = w2;
}
warm = warm.map((w, i) => w + soft[i]);
let lampLight = direct.map((d, i) => ((d - (soft[i] * Math.PI) / 0.45) * 0.5) / Math.PI);

// spread values into the walls, so that sampling near a surface never picks up black
const free = solid.map((v) => 1 - v);
for (let n = 0; n < 2; n++) {
  const next = [sky.slice(), warm.slice(), seen.slice(), lampLight.slice()],
    old = [sky, warm, seen, lampLight],
    f2 = free.slice();
  for (let z = 1; z < NZ - 1; z++)
    for (let y = 1; y < NY - 1; y++)
      for (let x = 1; x < NX - 1; x++) {
        const i = id(x, y, z);
        if (free[i]) continue;
        let k = 0;
        const sum = [0, 0, 0, 0];
        for (const o of [1, -1, NX, -NX, NX * NY, -NX * NY])
          if (free[i + o]) {
            k++;
            old.forEach((a, q) => {
              sum[q] += a[i + o];
            });
          }
        if (k) {
          next.forEach((a, q) => {
            a[i] = sum[q] / k;
          });
          f2[i] = 1;
        }
      }
  [sky, warm, seen, lampLight] = next;
  free.set(f2);
}
const out = Buffer.alloc(count * 4),
  byte = (v) => Math.min(255, Math.max(0, Math.round(v * 255)));
for (let i = 0; i < count; i++) {
  out[i * 4] = byte(sky[i]);
  out[i * 4 + 1] = byte(warm[i] / BOUNCE_SCALE);
  out[i * 4 + 2] = byte(seen[i]);
  out[i * 4 + 3] = byte(lampLight[i] / DIRECT_SCALE);
}
writeFileSync('public/textures/inn/light.bin', out);
const tell = (name, x, y, z) => {
  const i = id(...[x, y, z].map((v, a) => Math.floor((v - GRID.min[a]) / CELL[a])));
  console.log(name, 'sky', sky[i].toFixed(2), 'bounce', warm[i].toFixed(2), 'seen', seen[i].toFixed(2), 'direct', lampLight[i].toFixed(2));
};
console.log('lamps', site.lamps.length, 'glows', site.glows.length, 'colliders', site.colliders.length, performance.now() | 0, 'ms');
tell('court', 0, 1.6, -211);
tell('gate', 0, 1.6, -186);
tell('iwan', 5.7, 2, -230);
tell('ramp', 26, 4, -215);
tell('roof', 5, 7, -236);
tell('road', 0, 1.6, -177);
