/** A trodden line reads in the ground like the outer part of the road: this many metres from the middle of it. */
const MIDDLE = 1.15;
const REACH = 3;

/** Adds `trail` to the maps, a layer like `road`: how far each cell lies from the nearest line, as the ground should show it. */
export function markTrails(maps, lines) {
  const { near, layer } = maps,
    trail = new Uint8Array(layer.road.length).fill(255);
  for (const line of lines) {
    for (let n = 1; n < line.length; n++) {
      const a = line[n - 1],
        b = line[n],
        dx = b.x - a.x,
        dz = b.z - a.z,
        long = Math.hypot(dx, dz);
      const from = (lo, o) => Math.max(0, Math.floor((lo - REACH - o) / near.step)),
        to = (hi, o, last) => Math.min(last, Math.ceil((hi + REACH - o) / near.step));
      for (let j = from(Math.min(a.z, b.z), near.z0); j <= to(Math.max(a.z, b.z), near.z0, near.nz - 1); j++) {
        for (let i = from(Math.min(a.x, b.x), near.x0); i <= to(Math.max(a.x, b.x), near.x0, near.nx - 1); i++) {
          const x = near.x0 + i * near.step - a.x,
            z = near.z0 + j * near.step - a.z,
            along = Math.min(long, Math.max(0, (x * dx + z * dz) / long)),
            // feet never keep to a straight line
            sway = Math.sin(along * 0.5 + a.x) * 0.35 + Math.sin(along * 0.21 + a.z) * 0.5,
            ends = Math.sin((along / long) * Math.PI);
          const d = Math.hypot(x - (dx / long) * along - (dz / long) * sway * ends, z - (dz / long) * along + (dx / long) * sway * ends);
          const k = j * near.nx + i;
          if (d < REACH) trail[k] = Math.min(trail[k], Math.round((MIDDLE + d * 1.9) * 5));
        }
      }
    }
  }
  maps.trail = trail;
  /** Whether feet have worn a spot bare. */
  maps.isTrodden = (x, z) => {
    const i = Math.round((x - near.x0) / near.step),
      j = Math.round((z - near.z0) / near.step);
    return i >= 0 && j >= 0 && i < near.nx && j < near.nz && trail[j * near.nx + i] < (MIDDLE + 0.8) * 5;
  };
}
