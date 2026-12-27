const CELL = 1,
  MOST = 60000;
const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** Finds ways for somebody of this width (as a radius) through a place on a grid that remembers which cells are free, so that several people may ask every second. */
export function createNav(collision, wide = 0.7) {
  const { minX, minZ, maxX, maxZ } = collision.playable;
  const nx = Math.ceil((maxX - minX) / CELL),
    nz = Math.ceil((maxZ - minZ) / CELL);
  const known = new Uint8Array(nx * nz),
    came = new Int32Array(nx * nz),
    seen = new Int32Array(nx * nz),
    queue = new Int32Array(nx * nz);
  const inside = (v, most) => Math.max(0, Math.min(most - 1, v));
  const cellOf = (p) => inside(Math.floor((p.z - minZ) / CELL), nz) * nx + inside(Math.floor((p.x - minX) / CELL), nx);
  const centre = (c) => ({ x: minX + ((c % nx) + 0.5) * CELL, z: minZ + (Math.floor(c / nx) + 0.5) * CELL });
  let round = 0,
    looked = -Infinity;

  function open(c) {
    if (!known[c]) known[c] = collision.resolve(centre(c), wide) ? 2 : 1;
    return known[c] === 1;
  }
  function straight(a, b) {
    const d = Math.hypot(b.x - a.x, b.z - a.z),
      n = Math.ceil(d / 0.8);
    for (let i = 1; i < n; i++) if (!open(cellOf({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n }))) return false;
    return true;
  }
  /** Drops the points between two that see each other. */
  function pull(from, points) {
    const out = [];
    let at = from,
      i = 0;
    while (i < points.length) {
      let far = Math.min(points.length - 1, i + 40);
      while (far > i && !straight(at, points[far])) far = i + Math.floor((far - i) / 2);
      at = points[far];
      out.push(at);
      i = far + 1;
    }
    return out;
  }

  return {
    free: (p) => open(cellOf(p)),
    /** Points from here to there, or to the reachable place nearest to it. */
    way(from, to, most = MOST) {
      if (straight(from, to)) return [{ x: to.x, z: to.z }];
      const start = cellOf(from),
        goal = centre(cellOf(to));
      round++;
      let head = 0,
        tail = 0,
        best = start,
        least = Infinity;
      queue[tail++] = start;
      seen[start] = round;
      came[start] = start;
      while (head < tail && head < most && least > 0.01) {
        const c = queue[head++],
          x = c % nx,
          z = (c / nx) | 0;
        const d = Math.hypot(minX + (x + 0.5) * CELL - goal.x, minZ + (z + 0.5) * CELL - goal.z);
        if (d < least) {
          least = d;
          best = c;
        }
        for (const [dx, dz] of SIDES) {
          const n = c + dx + dz * nx;
          if (x + dx < 0 || x + dx >= nx || z + dz < 0 || z + dz >= nz || seen[n] === round) continue;
          seen[n] = round;
          if (!open(n)) continue;
          came[n] = c;
          queue[tail++] = n;
        }
      }
      // somebody may have stood in a narrow lane when its cells were looked at: look again, but not at every question
      if (least > 3 && performance.now() - looked > 4000) {
        looked = performance.now();
        for (let i = 0; i < known.length; i++) if (known[i] === 2) known[i] = 0;
      }
      const points = [];
      for (let c = best; c !== start; c = came[c]) points.push(centre(c));
      return pull(from, points.reverse());
    },
  };
}
