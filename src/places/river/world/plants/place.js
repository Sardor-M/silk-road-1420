import { LAYOUT } from '../../layout.js';
import { random, noise2, fbm, smoothstep } from '../../../../world/landscape/noise.js';
import { height, intoRiver, isNorth, reedEdge, reeds, scrub, toTrack } from '../plan.js';

const { landing, ferry, playable: P } = LAYOUT;
const CELL = 2,
  X0 = P.minX - 60,
  Z0 = P.minZ - 60,
  NX = (P.maxX - P.minX + 120) / CELL,
  NZ = (P.maxZ - P.minZ + 120) / CELL;
/** The ground that is planted in detail. */
const FIELD = [X0 + 4, X0 + NX * CELL - 4, Z0 + 4, Z0 + NZ * CELL - 4];
/** Beyond it, out to where the haze takes over: spacing, from and to metres. */
const RINGS = [
  [4.2, 0, 330],
  [8, 330, 640],
  [15, 640, 1150],
];

/** Old trees worth riding past. */
export const TREES = [
  { x: -266, z: -55, size: 1.05, kind: 'turangaA' },
  { x: -277, z: -108, size: 0.92, kind: 'turangaB' },
  { x: -301, z: -100, size: 1.15, kind: 'turangaA' },
  { x: -326, z: -128, size: 1.0, kind: 'turangaB' },
  { x: -303, z: -152, size: 0.85, kind: 'turangaA' },
  { x: -326, z: -172, size: 1.1, kind: 'turangaA' },
  { x: -268, z: -43, size: 0.95, kind: 'turangaB' },
  { x: -262, z: -98, size: 0.8, kind: 'turangaA' },
  { x: 11.5, z: -61, size: 0.9, kind: 'turangaB' },
  { x: 37, z: -122, size: 0.85, kind: 'turangaA' },
  { x: 2, z: -164, size: 1.0, kind: 'turangaA' },
  { x: -155.5, z: -118, size: 0.86, kind: 'turangaB' },
  { x: -148.4, z: -113, size: 1.05, kind: 'turangaA' },
  { x: -251, z: -127, size: 1.1, kind: 'turangaA' },
  { x: -246, z: -149, size: 0.9, kind: 'turangaB' },
  { x: -284, z: -24, size: 1.05, kind: 'turangaA' },
  { x: -292, z: -13, size: 0.8, kind: 'turangaB' },
  { x: -240, z: -108, size: 0.9, kind: 'turangaB' },
  { x: -301, z: 5, size: 1.1, kind: 'turangaA' },
];

/** Metres (roughly) from open ground into the thicket, on a coarse grid. */
function thickets() {
  const depth = new Float32Array(NX * NZ).fill(99),
    queue = [];
  for (let k = 0; k < depth.length; k++) {
    if (reeds(X0 + (k % NX) * CELL, Z0 + Math.floor(k / NX) * CELL) >= 0.5) continue;
    depth[k] = 0;
    queue.push(k);
  }
  for (let q = 0; q < queue.length; q++) {
    const deeper = depth[queue[q]] + CELL;
    for (const step of [1, -1, NX, -NX]) {
      const n = queue[q] + step;
      if (n < 0 || n >= depth.length || depth[n] <= deeper) continue;
      depth[n] = deeper;
      queue.push(n);
    }
  }
  return (x, z) => {
    const i = Math.round((x - X0) / CELL),
      j = Math.round((z - Z0) / CELL);
    return i < 0 || j < 0 || i >= NX || j >= NZ ? 99 : depth[j * NX + i];
  };
}

/** The beds are not all of one height: younger patches let the low sun through to the track. */
const growth = (x, z) => 1 - 0.58 * smoothstep(0.08, 0.34, noise2(x / 13, z / 13, 118));

/** Every plant: { kind, x, y, z, size, turn, tone }. `far` ones are only ever flat pictures. */
export function placePlants() {
  const r = random(1420),
    depth = thickets(),
    near = [],
    far = [],
    tamarisks = ['tamariskA', 'tamariskB'];
  const grid = (step, [x0, x1, z0, z1], fn) => {
    for (let z = z0; z < z1; z += step) for (let x = x0; x < x1; x += step) fn(x + r() * step, z + r() * step);
  };
  const put = (list, kind, x, z, size, tone = r.range(0.82, 1.12)) => {
    list.push({ kind, x, y: height(x, z) - 0.04, z, size, turn: r() * 6.28, tone });
  };

  // the edge of the reeds, clump by clump
  grid(0.66, FIELD, (x, z) => {
    const d = depth(x, z);
    if (d > 6) return;
    const k = reeds(x, z);
    if (k < 0.25 || r() > k * (d > 4 ? 0.55 : 0.95)) return;
    const size = r.range(0.8, 1.1) * growth(x, z) * (0.62 + 0.38 * smoothstep(0.25, 0.8, k));
    put(near, r.pick(['reedA', 'reedB', 'reedC']), x, z, size);
  });
  // behind it, wide stands that only show their tops
  grid(1.9, FIELD, (x, z) => {
    const d = depth(x, z);
    if (d > 3.5 && d <= 14 && reeds(x, z) > 0.6) put(near, 'stand', x, z, r.range(0.86, 1.08) * growth(x, z));
  });
  grid(3.6, FIELD, (x, z) => {
    if (depth(x, z) > 14 && reeds(x, z) > 0.5) put(near, 'stand', x, z, r.range(1.0, 1.2) * growth(x, z));
  });

  // young shoots and sedge on the bars, away from the trodden ways
  grid(0.9, [P.minX, P.maxX, P.minZ, P.maxZ], (x, z) => {
    const n = fbm(x / 8, z / 8, 2, 45);
    if (n < 0.22) return;
    const h = height(x, z),
      busy = Math.hypot(x - landing.x, z - landing.z) < 20 || Math.abs(z - ferry.z) < 5;
    if (h < -0.1 || h > 0.42 || busy || toTrack(x, z) < 3.5) return;
    if (r() < 0.4 * smoothstep(0.22, 0.4, n)) put(near, r.pick(['reedA', 'reedC']), x, z, r.range(0.26, 0.5), r.range(0.75, 1.0));
  });

  // tamarisk on the drier ground and along the reeds
  grid(3.4, FIELD, (x, z) => {
    const h = height(x, z),
      track = toTrack(x, z),
      north = isNorth(x, z);
    const edge = north && h > 0.1 && track > 7 && Math.abs(x - reedEdge(z) + 2) < 2.5 && noise2(x / 9, z / 9, 5) > 0.2;
    const grows = r() < 0.55 * scrub(x, z, h, track) * (north ? 0.12 : 1) || (edge && r() < 0.5);
    if (grows) put(near, r.pick(tamarisks), x, z, r.range(0.6, 1.15));
  });
  for (const t of TREES) put(near, t.kind, t.x, t.z, t.size, 1);

  const [x0, x1, z0, z1] = FIELD;
  for (const [step, from, to] of RINGS) {
    const big = step / RINGS[0][0] - 1;
    grid(step, [-190 - to, -190 + to, -100 - to, -100 + to], (x, z) => {
      const planted = x >= x0 && x <= x1 && z >= z0 && z <= z1;
      if (planted || Math.max(Math.abs(x + 190), Math.abs(z + 100)) < from) return;
      const inland = -intoRiver(x, z);
      if (inland < 1 || inland > 230) return;
      const n = fbm(x / 40, z / 40, 3, 71);
      if (inland < 70 + 60 * n) {
        if (n > -0.22 && r() < 0.8) put(far, 'stand', x, z, r.range(1.0, 1.35) * (1 + 0.16 * big));
      } else if (r() < 0.16) put(far, r.pick(tamarisks), x, z, r.range(1, 1.5) * (1 + 0.3 * big));
      if (inland > 14 && n > 0.02 && r() < 0.05 * (big + 1)) put(far, r.pick(['turangaA', 'turangaB']), x, z, r.range(0.85, 1.4));
    });
  }
  return { near, far };
}
