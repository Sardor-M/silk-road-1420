const CAMEL = 0.85; // how wide the ridden camel is, as a radius

/** Slides a point out of one shape. Returns true if it was inside. */
function pushOut(p, s, r) {
  if (s.type === 'circle') {
    const dx = p.x - s.x,
      dz = p.z - s.z,
      min = s.r + r,
      d2 = dx * dx + dz * dz;
    if (d2 >= min * min) return false;
    const d = Math.sqrt(d2) || 1e-4;
    p.x = s.x + (dx / d) * min;
    p.z = s.z + (dz / d) * min;
    return true;
  }
  const c = Math.cos(s.rot || 0),
    n = Math.sin(s.rot || 0);
  const dx = p.x - s.x,
    dz = p.z - s.z;
  const lx = dx * c - dz * n,
    lz = dx * n + dz * c;
  const hw = s.w / 2,
    hd = s.d / 2;
  const qx = Math.max(-hw, Math.min(hw, lx)),
    qz = Math.max(-hd, Math.min(hd, lz));
  const ox = lx - qx,
    oz = lz - qz,
    d2 = ox * ox + oz * oz;
  if (d2 >= r * r) return false;
  let nx = lx,
    nz = lz;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    nx = qx + (ox / d) * r;
    nz = qz + (oz / d) * r;
  } else if (hw - Math.abs(lx) < hd - Math.abs(lz)) nx = Math.sign(lx || 1) * (hw + r);
  else nz = Math.sign(lz || 1) * (hd + r);
  p.x = s.x + nx * c + nz * n;
  p.z = s.z - nx * n + nz * c;
  return true;
}

/** Slides a point out of every shape in the groups and back inside the bounds. Returns true if it touched something. */
export function slide(p, r, groups, bounds) {
  let hit = false;
  for (let i = 0; i < 3; i++) {
    let again = false;
    for (const group of groups) for (const s of group) if (pushOut(p, s, r)) again = hit = true;
    if (!again) break;
  }
  const { minX, maxX, minZ, maxZ } = bounds;
  const x = Math.max(minX + r, Math.min(maxX - r, p.x)),
    z = Math.max(minZ + r, Math.min(maxZ - r, p.z));
  if (x !== p.x || z !== p.z) {
    hit = true;
    p.x = x;
    p.z = z;
  }
  return hit;
}

/**
 * Flat collision shapes, seen from above.
 *   { type: 'box', x, z, w, d, rot?, stops? }   w along X, d along Z, rot in radians
 *   { type: 'circle', x, z, r, stops? }
 * stops: 'camel' for something a person can climb or pass, 'foot' for the walls behind it; both by default.
 * Moving things may change x and z of their own shape at any time.
 */
export function createCollision(playable) {
  const shapes = new Set(),
    camel = new Set(),
    foot = new Set();

  return {
    add(list = []) {
      const homes = list.map((s) => ({ foot, camel })[s.stops] ?? shapes);
      list.forEach((s, i) => homes[i].add(s));
      return () => list.forEach((s, i) => homes[i].delete(s));
    },
    /** For the camel, and for everybody who keeps to the same ground. */
    resolve(p, r = CAMEL) {
      return slide(p, r, [shapes, camel], playable);
    },
    /** For somebody on foot. groups: more lists of shapes that only they meet. */
    resolveOnFoot(p, r, { bounds = playable, groups = [] } = {}) {
      return slide(p, r, [shapes, foot, ...groups], bounds);
    },
    shapes,
    playable,
  };
}
