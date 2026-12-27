import * as THREE from 'three/webgpu';
import { rng } from '../../../../world/bazaar/kit/random.js';
import { Kit, Site } from '../../../../world/bazaar/kit/site.js';
import { empty, quad, tube } from '../../../../world/bazaar/kit/shapes.js';

const TAU = Math.PI * 2;
export const ROPE = { layer: 'wicker', tint: 0xd9c6a0 };
const STRAW = [0xe6d6aa, 0xd2c294, 0xf0e2b8, 0xbcac86, 0xddcda2];

/** The bazaar's building kit with small goods in the same chunk: here nothing has to be swapped for a plainer version. */
class Yard extends Site {
  constructor(heightAt, part) {
    super(heightAt);
    this.part = part;
  }
  goodsAt(matrix) {
    return this.chunk(this.part(matrix.elements[12], matrix.elements[14])).solid;
  }
}

/**
 * A place to build in: kit(x, z, heading) starts at a point on the ground, meshes() gives what was built.
 * part: names the piece of the yard a point belongs to; each is one mesh, so that those out of view cost nothing.
 */
export function createWorkshop(heightAt, seed, part = () => 'all') {
  const yard = new Yard(heightAt, part),
    rnd = rng(seed);
  return {
    rnd,
    colliders: yard.colliders,
    kit: (x, z, heading = 0) => new Kit(yard, yard.chunk(part(x, z)), yard.frame(x, z, heading), rnd),
    meshes(materials) {
      const parts = [...yard.chunks.values()].flatMap(({ solid, cloth }) => [
        [solid, materials.solid],
        [cloth, materials.cloth],
      ]);
      return parts
        .filter(([batch]) => batch.v > 0)
        .map(([batch, material]) => {
          const mesh = new THREE.Mesh(batch.geometry(), material);
          mesh.castShadow = mesh.receiveShadow = true;
          return mesh;
        });
    },
  };
}

/** A bunch of loose reeds as thin flat strips from a to b, spread at the free end. */
export function strands(k, a, b, count, { width = 0.02, spread = 0.12, sway = 0.1, tints = STRAW } = {}) {
  const { rnd } = k;
  for (let i = 0; i < count; i++) {
    const g = empty(),
      off = () => rnd.around(0, spread),
      side = rnd.around(0, spread * 0.8),
      l = rnd.range(0.8, 1.08);
    const w = (width * rnd.range(0.6, 1.3)) / 2,
      [px, py, pz] = [a[0] + side, a[1] + off() * 0.15, a[2] + off() * 0.2];
    const [qx, qy, qz] = [
      a[0] + (b[0] - a[0]) * l + side + off() * 0.5,
      a[1] + (b[1] - a[1]) * l + off() * 0.25,
      a[2] + (b[2] - a[2]) * l + off() * 0.3,
    ];
    const uv = [0, 0, w * 2, 0, w * 2, 1, 0, 1];
    quad(g, [px - w, py, pz], [px + w, py, pz], [qx + w * 0.6, qy, qz], [qx - w * 0.6, qy, qz], uv);
    k.cloth(g, { layer: 'log', tint: rnd.pick(tints), shift: [rnd.next(), rnd.next()], sway });
  }
}

/** Rope lying in rings, the free end trailing off. */
export function coil(k, x, y, z, { r = 0.24, turns = 6, thick = 0.017, loose = 0.55 } = {}) {
  const points = [];
  for (let i = 0; i <= turns * 24; i++) {
    const t = i / 24,
      a = t * TAU,
      q = r * (0.72 + 0.28 * Math.sin(t * 2.6)) + k.rnd.around(0, 0.006);
    points.push([x + Math.cos(a) * q, y + thick + Math.floor(t / 2) * thick * 1.5 + 0.006 * Math.sin(a * 3), z + Math.sin(a) * q]);
  }
  k.solid(tube(points, thick, 6), ROPE);
  const [ex, , ez] = points[0],
    tail = [0, 0.3, 0.6, 1].map((t) => [ex + t * loose, y + thick, ez + 0.16 * Math.sin(t * 4)]);
  k.solid(tube(tail, thick, 6), ROPE);
}
