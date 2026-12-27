const CELL = 1,
  REACH = 70;
const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/**
 * A way round obstacles for the camel, as points a metre apart. Breadth first over a grid that is only looked at where
 * the search passes. Ends at the reachable point nearest to the goal, so that it always leads closer.
 */
export function findWay(from, to, collision) {
  const { minX, minZ, maxX, maxZ } = collision.playable;
  const nx = Math.ceil((maxX - minX) / CELL),
    nz = Math.ceil((maxZ - minZ) / CELL);
  const cellOf = (p) => Math.floor((p.z - minZ) / CELL) * nx + Math.floor((p.x - minX) / CELL);
  const centre = (c) => ({ x: minX + ((c % nx) + 0.5) * CELL, z: minZ + (Math.floor(c / nx) + 0.5) * CELL });
  const start = cellOf(from),
    came = new Map([[start, start]]),
    queue = [start];
  const distance = (c) => {
    const p = centre(c);
    return Math.hypot(p.x - to.x, p.z - to.z);
  };
  let best = start,
    least = distance(start);

  for (let head = 0; head < queue.length && least > CELL; head++) {
    const c = queue[head],
      x = c % nx,
      z = Math.floor(c / nx);
    for (const [dx, dz] of SIDES) {
      const n = c + dx + dz * nx;
      if (x + dx < 0 || x + dx >= nx || z + dz < 0 || z + dz >= nz || came.has(n)) continue;
      const p = centre(n);
      if (Math.hypot(p.x - from.x, p.z - from.z) > REACH || collision.resolve(p)) continue;
      came.set(n, c);
      queue.push(n);
      const d = distance(n);
      if (d < least) {
        least = d;
        best = n;
      }
    }
  }
  const way = [];
  for (let c = best; c !== start; c = came.get(c)) way.push(centre(c));
  return way.reverse();
}
