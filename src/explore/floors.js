const CELL = 0.5,
  SLICE = 40000;
const NEARBY = 5; // metres from a mesh at which its floors are gathered
const FLAT = 0.72; // up part of the normal of something you can stand on
const SMALL = 0.0025; // m²: bowls and pebbles are not floors
const LAND = 200000; // m²: a mesh that covers more is the land itself, which heightAt knows
const SPOTS = [
  [0, 0],
  [0.13, 0],
  [-0.13, 0],
  [0, 0.13],
  [0, -0.13],
];

/**
 * Stairs, plinths, decks and roofs, read from the building itself, so that a place does not have to describe them twice.
 * Every mesh is looked through once, a slice per frame, when somebody on foot comes near it.
 */
export function createFloors(ctx) {
  const { Box3, Vector3 } = ctx.THREE;
  const cells = new Map(),
    waiting = [];
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    side = new Vector3(),
    normal = new Vector3();
  const key = (x, z) => Math.floor(x / CELL) * 73856093 + Math.floor(z / CELL);
  let meshes = null,
    job = null;

  /** Everything solid that the place itself built. */
  function survey() {
    meshes = [];
    for (const name of Object.keys(ctx.place.modules)) {
      if (name === 'landscape' || name === 'finds') continue;
      const { object } = ctx.modules[name] || {};
      object?.updateMatrixWorld(true);
      object?.traverse((o) => {
        // copies of plants and animals are placed by the graphics card: here they would all stand in the middle of the map
        if (
          !o.isMesh ||
          o.userData.moves ||
          o.isInstancedMesh ||
          o.isSkinnedMesh ||
          o.geometry.isInstancedBufferGeometry ||
          o.material.transparent ||
          !o.geometry.attributes.position
        )
          return;
        const box = new Box3().setFromObject(o);
        if ((box.max.x - box.min.x) * (box.max.z - box.min.z) < LAND) meshes.push({ mesh: o, box });
      });
    }
  }

  function put(triangle, minX, maxX, minZ, maxZ) {
    for (let x = Math.floor(minX / CELL) * CELL; x <= maxX; x += CELL) {
      for (let z = Math.floor(minZ / CELL) * CELL; z <= maxZ; z += CELL) {
        const k = key(x, z);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(triangle);
      }
    }
  }

  function read(limit) {
    const { mesh } = job,
      {
        index,
        attributes: { position },
      } = mesh.geometry,
      count = index ? index.count : position.count;
    const corner = (i, out) => out.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
    const end = Math.min(count, job.at + limit * 3);
    for (let i = job.at; i < end; i += 3) {
      corner(i, a);
      corner(i + 1, b);
      corner(i + 2, c);
      normal.subVectors(b, a).cross(side.subVectors(c, a));
      const area = normal.length();
      if (area < SMALL * 2 || normal.y < FLAT * area) continue;
      const triangle = [a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z];
      put(triangle, Math.min(a.x, b.x, c.x), Math.max(a.x, b.x, c.x), Math.min(a.z, b.z, c.z), Math.max(a.z, b.z, c.z));
    }
    job.at = end;
    if (end === count) job = null;
  }

  /** Call every frame while somebody walks. */
  function gather({ x, z }) {
    if (!meshes) survey();
    meshes = meshes.filter((m) => {
      const { min, max } = m.box;
      const near = x > min.x - NEARBY && x < max.x + NEARBY && z > min.z - NEARBY && z < max.z + NEARBY;
      if (near) waiting.push({ mesh: m.mesh, at: 0 });
      return !near;
    });
    job ??= waiting.shift() ?? null;
    if (job) read(SLICE);
  }

  /** The highest floor at a point that is not above `limit`. */
  function under(x, z, limit) {
    let best = -Infinity;
    for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of cells.get(key(x, z)) || []) {
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d,
        v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
      if (u < -0.001 || v < -0.001 || u + v > 1.001) continue;
      const y = u * ay + v * by + (1 - u - v) * cy;
      if (y > best && y <= limit) best = y;
    }
    return best;
  }

  /** Where a foot rests: at least three of five spots under the sole must agree, so nobody climbs a bowl. */
  function at(x, z, limit) {
    const heights = SPOTS.map(([dx, dz]) => Math.max(ctx.heightAt(x + dx, z + dz), under(x + dx, z + dz, limit)));
    return heights.sort((p, q) => q - p)[2];
  }
  return {
    gather,
    at,
    get ready() {
      return !!meshes && !job && !waiting.length;
    },
  };
}
