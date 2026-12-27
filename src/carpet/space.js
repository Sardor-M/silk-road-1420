import { SOFT } from './ranges.js';

const CELL = 0.5,
  WORDS = 6,
  HIGH = WORDS * 32; // every column of cells is a row of bits, from the bottom up
const STEP = 0.4; // metres between the spots at which a large surface is felt
const SLICE = 1500; // spots felt between two looks at the clock
const LAND = 150; // metres: a longer edge belongs to the land, which heightAt knows
const WIDE = 0.95; // half of the carpet and a little air
const BELOW = 0.45,
  ABOVE = 1.55; // room for the hanging cloth and the head of the one who sits on it
const OVER_GROUND = 1.3;
const SKIPPED = new Set(['finds', 'tiles']);

/**
 * What is solid in a place, read once from its own triangles, so that arches, streets and awnings stay open below.
 * The work is cut into slices: call read(milliseconds) until it returns true. Until then nothing below the sky counts as free.
 */
export function createSpace(ctx, range) {
  const { Box3, Matrix4, Vector3 } = ctx.THREE;
  const left = range.minX - SOFT - 4,
    near = range.minZ - SOFT - 4;
  const nx = Math.ceil((range.maxX + SOFT + 4 - left) / CELL),
    nz = Math.ceil((range.maxZ + SOFT + 4 - near) / CELL);
  let bits = new Uint32Array(nx * nz * WORDS),
    ready = false;
  const bottom = lowest() - 1,
    work = reading();

  function lowest() {
    let least = Infinity;
    for (let x = range.minX; x <= range.maxX; x += 8) {
      for (let z = range.minZ; z <= range.maxZ; z += 8) least = Math.min(least, ctx.heightAt(x, z));
    }
    return least;
  }

  function mark(x, y, z) {
    const i = Math.floor((x - left) / CELL),
      k = Math.floor((z - near) / CELL),
      j = Math.floor((y - bottom) / CELL);
    if (i < 0 || k < 0 || j < 0 || i >= nx || k >= nz || j >= HIGH) return;
    bits[(k * nx + i) * WORDS + (j >> 5)] |= 1 << (j & 31);
  }

  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    from = new Vector3(),
    to = new Vector3();
  let felt = 0;

  const swap = (p, q) => {
    from.copy(p);
    p.copy(q);
    q.copy(from);
  };

  /** Feels a triangle in rows along its longest edge. */
  function* feel(edge) {
    if (a.distanceToSquared(c) === edge) swap(b, c);
    else if (b.distanceToSquared(c) === edge) swap(a, c);
    const height = from.subVectors(b, a).cross(to.subVectors(c, a)).length() / Math.sqrt(edge),
      rows = Math.ceil(height / STEP) || 1;
    for (let row = 0; row <= rows; row++) {
      from.lerpVectors(a, c, row / rows);
      to.lerpVectors(b, c, row / rows);
      const n = Math.ceil(from.distanceTo(to) / STEP) || 1,
        dx = (to.x - from.x) / n,
        dy = (to.y - from.y) / n,
        dz = (to.z - from.z) / n;
      for (let i = 0; i <= n; i++) mark(from.x + dx * i, from.y + dy * i, from.z + dz * i);
      if ((felt += n) > SLICE) {
        felt = 0;
        yield;
      }
    }
  }

  function* readShape({ index, attributes: { position } }, matrix) {
    const count = index ? index.count : position.count,
      corner = (i, out) => {
        out.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(matrix);
      };
    for (let i = 0; i + 2 < count; i += 3) {
      corner(i, a);
      corner(i + 1, b);
      corner(i + 2, c);
      const edge = Math.max(a.distanceToSquared(b), a.distanceToSquared(c), b.distanceToSquared(c));
      // a triangle no larger than a cell is felt at one corner
      if (edge < STEP * STEP) mark(a.x, a.y, a.z);
      else if (edge <= LAND * LAND) yield* feel(edge);
      if ((felt += 2) > SLICE) {
        felt = 0;
        yield;
      }
    }
  }

  function* solids() {
    const found = [],
      crowns = [],
      meshes = [],
      box = new Box3();
    for (const name of Object.keys(ctx.place.modules)) {
      const { object } = ctx.modules[name] ?? {};
      if (!object || SKIPPED.has(name)) continue;
      object.updateMatrixWorld(true);
      object.traverse((o) => {
        crowns.push(...(o.userData.crowns ?? []));
        const { geometry: g, material } = o;
        if (!o.isMesh || o.isSkinnedMesh || o.userData.moves) return;
        if (g.isInstancedBufferGeometry || !g.attributes.position || material.transparent) return;
        meshes.push(o);
      });
      yield;
    }
    for (const o of meshes) {
      if (!o.isInstancedMesh) {
        const { min, max } = box.setFromObject(o);
        yield;
        if (max.x < left || max.z < near || min.x > left + nx * CELL || min.z > near + nz * CELL) continue;
      }
      found.push(o);
    }
    return { found, crowns };
  }

  /** Twigs give way, so only the heart of a tree is solid. */
  function plant({ x, y, z, wide, low, high }) {
    const middle = y + (low + high) / 2,
      half = (high - low) / 2,
      r = wide * 0.75;
    for (let dy = -half; dy <= half; dy += CELL) {
      const across = r * Math.sqrt(1 - (dy / half) ** 2);
      for (let dx = -across; dx <= across; dx += CELL) {
        for (let dz = -across; dz <= across; dz += CELL) if (dx * dx + dz * dz <= across * across) mark(x + dx, middle + dy, z + dz);
      }
    }
    for (let h = 0; h < low; h += CELL) mark(x, y + h, z);
  }

  /** Lets every solid cell grow sideways by the width of the carpet, so that one column answers for all of it. */
  function* widen() {
    const wide = new Uint32Array(bits.length),
      reach = Math.ceil(WIDE / CELL),
      offsets = [];
    for (let i = -reach; i <= reach; i++) {
      for (let k = -reach; k <= reach; k++) if (Math.hypot(i, k) * CELL <= WIDE) offsets.push((k * nx + i) * WORDS);
    }
    for (let k = reach; k < nz - reach; k++) {
      for (let at = (k * nx + reach) * WORDS, end = (k * nx + nx - reach) * WORDS; at < end; at++) {
        const cell = bits[at];
        if (cell) for (const offset of offsets) wide[at + offset] |= cell;
      }
      if (k % 8 === 0) yield;
    }
    bits = wide;
  }

  function* reading() {
    const { found, crowns } = yield* solids(),
      matrix = new Matrix4();
    for (const o of found) {
      for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
        if (o.isInstancedMesh) {
          o.getMatrixAt(i, matrix);
          matrix.premultiply(o.matrixWorld);
        } else matrix.copy(o.matrixWorld);
        yield* readShape(o.geometry, matrix);
      }
    }
    for (const crown of crowns) {
      plant(crown);
      yield;
    }
    yield* widen();
  }

  const levelOf = (y) => Math.floor((y - bottom) / CELL);
  const columnAt = (x, z) => {
    const i = Math.floor((x - left) / CELL),
      k = Math.floor((z - near) / CELL);
    return i < 0 || k < 0 || i >= nx || k >= nz ? -1 : (k * nx + i) * WORDS;
  };
  const solid = (column, j) => j >= 0 && j < HIGH && ((bits[column + (j >> 5)] >>> (j & 31)) & 1) === 1;

  function openAt(column, y) {
    for (let j = levelOf(y - BELOW), end = levelOf(y + ABOVE); j <= end; j++) if (solid(column, j)) return false;
    return true;
  }

  return {
    read(milliseconds) {
      const end = performance.now() + milliseconds;
      while (!ready && performance.now() < end) ready = !!work.next().done;
      return ready;
    },
    get ready() {
      return ready;
    },
    bottom,
    /** The lowest the carpet may be over the bare ground. */
    floor: (x, z) => ctx.heightAt(x, z) + OVER_GROUND,
    /** Whether the carpet and its rider fit here. */
    free(x, y, z) {
      const column = columnAt(x, z);
      return column < 0 || openAt(column, y);
    },
    /** The nearest height at or above y with room for the carpet. */
    above(x, y, z) {
      const column = columnAt(x, z);
      let at = y;
      while (column >= 0 && at < bottom + HIGH * CELL && !openAt(column, at)) at += CELL;
      return at;
    },
    /** The same downward, or -Infinity where the way down is closed. */
    beneath(x, y, z) {
      const column = columnAt(x, z),
        least = this.floor(x, z);
      for (let at = y; at >= least; at -= CELL) if (column < 0 || openAt(column, at)) return at;
      return -Infinity;
    },
    /** True when nothing hangs over this place. */
    roofless(x, y, z) {
      const column = columnAt(x, z);
      for (let j = levelOf(y); column >= 0 && j < HIGH; j++) if (solid(column, j)) return false;
      return true;
    },
  };
}
