import { loadPack, numbers, bytes } from './unpack.js';

/** The land seen from above, as made by tools/pass/build_maps.py. Every other file asks here how high the ground is and what is near. */
export async function loadMaps() {
  const { info, raw } = await loadPack('models/pass-maps.bin');
  const { near, wide, sky } = info,
    size = near.nx * near.nz,
    big = wide.nx * wide.nz;
  const ground = numbers(raw('ground'), new Float32Array(size), 1 / 400, -60);
  const relief = numbers(raw('relief'), new Float32Array(big), 1 / 200, -60),
    hill = numbers(raw('hill'), new Float32Array(big), 1 / 200, -60);
  const skyBase = numbers(raw('base'), new Float32Array(sky.nx * sky.nz), 1 / 200, -60);
  const layer = Object.fromEntries(
    ['edge', 'road', 'brook', 'soil', 'talus', 'rocky', 'glow', 'sky'].map((name) => [name, bytes(raw(name))]),
  );

  /** Height of the drawn ground: the same two triangles per cell as the mesh, so feet stand exactly on it. */
  function heightAt(x, z) {
    const gx = Math.min(near.nx - 1.001, Math.max(0, (x - near.x0) / near.step)),
      gz = Math.min(near.nz - 1.001, Math.max(0, (z - near.z0) / near.step));
    const i = Math.floor(gx),
      j = Math.floor(gz),
      u = gx - i,
      v = gz - j,
      k = j * near.nx + i;
    const a = ground[k],
      b = ground[k + 1],
      c = ground[k + near.nx],
      d = ground[k + near.nx + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  /** Smooth reading of one of the maps. */
  function read(map, grid, x, z) {
    const gx = Math.min(grid.nx - 1.001, Math.max(0, (x - grid.x0) / grid.step)),
      gz = Math.min(grid.nz - 1.001, Math.max(0, (z - grid.z0) / grid.step));
    const i = Math.floor(gx),
      j = Math.floor(gz),
      u = gx - i,
      v = gz - j,
      k = j * grid.nx + i;
    return (map[k] * (1 - u) + map[k + 1] * u) * (1 - v) + (map[k + grid.nx] * (1 - u) + map[k + grid.nx + 1] * u) * v;
  }
  return {
    near,
    wide,
    ground,
    relief,
    hill,
    layer,
    heightAt,
    sky: { ...sky, x0: near.x0, z0: near.z0, base: skyBase },
    walls: info.walls,
    brook: info.brook,
    roadline: info.roadline,
    beds: info.beds,
    /** Metres from the edge of the open ground; negative among the rocks. */
    edge: (x, z) => (read(layer.edge, near, x, z) - 128) / 10,
    road: (x, z) => read(layer.road, near, x, z) / 5,
    /** Metres from the water's edge; negative in the water. */
    brookAt: (x, z) => (read(layer.brook, near, x, z) - 40) / 20,
    soil: (x, z) => read(layer.soil, near, x, z) / 255,
    hillAt: (x, z) => read(hill, wide, x, z),
    readWide: (map, x, z) => read(map, wide, x, z),
    reliefAt: (x, z) => read(relief, wide, x, z),
  };
}
