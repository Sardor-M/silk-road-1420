import { clamp01, fbm, smoothstep } from '../../../world/landscape/noise.js';

/** Metres from the drawn cliffs over which the hills keep the shape they were cut with, and then lose it. */
const JOINT = [5, 28];
const GAP = 13;

/** Averages a map over a square of 2n + 1 cells, along one axis and then the other. */
function blur(map, nx, nz, n) {
  const half = new Float32Array(map.length),
    out = new Float32Array(map.length);
  const pass = (from, to, lines, length, next, along) => {
    for (let l = 0; l < lines; l++) {
      const at = (i) => from[l * next + Math.min(length - 1, Math.max(0, i)) * along];
      let sum = 0;
      for (let i = -n; i <= n; i++) sum += at(i);
      for (let i = 0; i < length; i++) {
        to[l * next + i * along] = sum / (2 * n + 1);
        sum += at(i + n + 1) - at(i - n);
      }
    }
  };
  pass(map, half, nz, nx, nx, 1);
  pass(half, out, nx, nz, 1, nx);
  return out;
}

/** Lowers every cell until it stands no higher than its neighbours and the step between them allow. */
function settle(map, nx, nz, stepOf) {
  const ring = [
    [-1, 0, 1],
    [0, -1, 1],
    [-1, -1, Math.SQRT2],
    [1, -1, Math.SQRT2],
  ];
  for (let round = 0; round < 2; round++) {
    for (const way of [1, -1]) {
      for (let q = 0; q < map.length; q++) {
        const k = way > 0 ? q : map.length - 1 - q,
          i = k % nx,
          j = (k - i) / nx;
        for (const [a, b, far] of ring) {
          const x = i + a * way,
            z = j + b * way;
          if (x >= 0 && z >= 0 && x < nx && z < nz) map[k] = Math.min(map[k], map[z * nx + x] + stepOf[k] * far);
        }
      }
    }
  }
}

/** Metres from each cell to the nearest marked one. */
function distanceTo(marked, nx, nz, step) {
  const far = Float32Array.from(marked, (m) => (m ? 0 : 1e4));
  settle(far, nx, nz, new Float32Array(far.length).fill(step));
  return far;
}

/**
 * Weathers the hills behind the cliffs: slopes no steeper than rubble lies, round crests, and gullies between them. The
 * joint with the cliffs stays as it is. Adds `hollowAt`: 1 in the bottom of a gully, -1 on a ridge.
 */
export function wearHills(maps, rockTop) {
  const { wide, hill, relief, edge, near } = maps,
    { nx, nz, step, x0, z0 } = wide;
  const inside = (x, z) => x > near.x0 && z > near.z0 && x < near.x0 + (near.nx - 1) * near.step && z < near.z0 + (near.nz - 1) * near.step;
  const kept = new Uint8Array(hill.length),
    top = new Float32Array(hill.length),
    limit = new Float32Array(hill.length),
    worn = new Float32Array(hill.length);
  for (let k = 0; k < hill.length; k++) {
    const x = x0 + (k % nx) * step,
      z = z0 + Math.floor(k / nx) * step;
    top[k] = rockTop(x, z);
    kept[k] = (inside(x, z) && edge(x, z) > -12.7) || top[k] > hill[k] - 7 ? 1 : 0;
    // behind the cliffs that are drawn as rock, the land goes on at the height of their tops
    if (top[k] === -Infinity) hill[k] = Math.max(hill[k], relief[k]);
    limit[k] = step * (0.62 + 0.55 * smoothstep(0.05, 0.4, fbm(x / 74, z / 74, 3, 51)));
  }
  // what lies between two cliffs belongs to them
  const outer = distanceTo(kept, nx, nz, step).map((d) => (d < GAP ? 0 : 1)),
    inner = distanceTo(outer, nx, nz, step);
  for (let k = 0; k < hill.length; k++) {
    if (inner[k] > GAP) kept[k] = 1;
    worn[k] = kept[k] ? 1e4 : hill[k];
    if (kept[k]) limit[k] = 1e4;
  }
  settle(worn, nx, nz, limit);
  for (let k = 0; k < hill.length; k++) if (kept[k]) worn[k] = hill[k];
  const round = blur(blur(worn, nx, nz, 2), nx, nz, 2),
    fromRock = distanceTo(kept, nx, nz, step);
  for (let k = 0; k < hill.length; k++) {
    const free = smoothstep(...JOINT, fromRock[k]);
    if (free === 0) continue;
    const x = x0 + (k % nx) * step,
      z = z0 + Math.floor(k / nx) * step;
    const gully = (size, seed) => 1 - clamp01(Math.abs(fbm(x / size, z / size, 3, seed)) * 3.4);
    const height = Math.max(top[k] + 0.6, round[k] - 3.4 * gully(47, 52) - 1.1 * gully(17, 53) + 1.4);
    hill[k] += (height - hill[k]) * free;
    relief[k] += (hill[k] - relief[k]) * free;
  }
  const broad = blur(blur(hill, nx, nz, 5), nx, nz, 4),
    small = blur(hill, nx, nz, 2);
  const hollow = new Float32Array(hill.length);
  for (let k = 0; k < hill.length; k++) hollow[k] = Math.min(1, Math.max(-1, (broad[k] - hill[k]) * 0.3 + (small[k] - hill[k]) * 0.7));
  maps.hollowAt = (x, z) => maps.readWide(hollow, x, z);
}
