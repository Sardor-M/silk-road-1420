import { LAYOUT } from '../../layout.js';

const { minX, maxX, minZ, maxZ } = LAYOUT.playable,
  { start } = LAYOUT;
const NX = Math.ceil(maxX - minX),
  NZ = Math.ceil(maxZ - minZ);
const cell = (x, z) => Math.floor(z - minZ) * NX + Math.floor(x - minX);

/** Squares of the map that a camel can get to from the start. */
function flood(collision) {
  const reached = new Uint8Array(NX * NZ),
    seen = new Uint8Array(NX * NZ),
    queue = [cell(start.x, start.z)];
  reached[queue[0]] = seen[queue[0]] = 1;
  for (let q = 0; q < queue.length; q++) {
    for (const d of [1, -1, NX, -NX]) {
      const n = queue[q] + d;
      if (n < 0 || n >= seen.length || seen[n]) continue;
      seen[n] = 1;
      if (collision.resolve({ x: minX + (n % NX) + 0.5, z: minZ + Math.floor(n / NX) + 0.5 })) continue;
      reached[n] = 1;
      queue.push(n);
    }
  }
  return reached;
}

/**
 * Tells whether a camel can ride from a point to the start, by the same walls that stop the rider.
 * Worked out when it is first asked, because by then everything that stands in the way has been added.
 */
export function createReach(collision) {
  let reached = null;
  return (x, z) => {
    reached ??= flood(collision);
    return x > minX && x < maxX && z > minZ && z < maxZ && reached[cell(x, z)] === 1;
  };
}
