import * as THREE from 'three/webgpu';
import { clamp01, fbm, noise2, smoothstep } from '../../landscape/noise.js';
import { createGroundMaterial, loadGroundTextures } from '../../landscape/groundMaterial.js';
import { BAY, STREET, bays } from '../plan.js';

const HALF = 4.6,
  WEST = STREET.endZ - 3,
  EAST = STREET.startZ + 1,
  CELL = 0.25,
  LANE = 7; // how far the side lanes can be seen into
/** Lies this far above the open land's ground, which runs on below. */
export const ABOVE = 0.008;

/** Puddles and trodden mud: x across the street, z, radius, depth 0..1. The first is the water carrier's. */
const WET = [
  [-2.7, 189.6, 1.5, 1],
  [-1.9, 188.4, 0.8, 0.8],
  [2.6, 212, 1.0, 0.75],
  [-0.9, 170.5, 1.1, 0.9],
  [0.8, 152, 0.8, 0.7],
  [-2.5, 163, 0.9, 0.8],
  [2.2, 136, 1.0, 0.85],
  [1.0, 201.5, 0.7, 0.7],
  [-1.4, 121.5, 0.9, 0.8],
  [0.2, 227.5, 0.7, 0.7],
];
/** Paved stretches: under the gates and the two brick arches, where wheels would dig the earth away. */
const PAVED = [STREET.startZ - 1, STREET.startZ - 9 * BAY, STREET.startZ - 20 * BAY, STREET.endZ + 2];

/** What lies at a point: drifted dust, traffic, brick and damp, as the ground's material wants it. */
function zoneAt(x, z) {
  const side = Math.abs(x) / 4,
    slow = fbm(x / 5, z / 9, 3, 61);
  const paved = Math.max(...PAVED.map((at) => smoothstep(4.6, 2.4, Math.abs(z - at) + 1.6 * noise2(x / 1.3, z / 1.3, 64))));
  const remains = smoothstep(0.1, 0.34, fbm(x / 4.5, z / 8, 3, 62) - 0.12 * side);
  const damp = Math.max(
    ...WET.map(([wx, wz, r, deep]) => {
      const d = Math.hypot(x - wx, (z - wz) * 0.8) + 0.45 * noise2(x / 0.8, z / 0.8, 63) * r;
      return deep * smoothstep(r * 1.5, r * 0.25, d);
    }),
  );
  const fronts = smoothstep(0.62, 0.9, side + 0.12 * noise2(x / 0.7, z / 0.9, 65));
  const drift = clamp01(0.2 + 0.5 * slow + 0.75 * fronts - 0.6 * damp);
  // both kinds of ground have to look the same where the street opens to the square
  const mouth = smoothstep(WEST + 8, WEST + 1, z);
  return [drift * (1 - mouth) + 0.3 * mouth, 0.95 - 0.35 * fronts, Math.max(paved, remains) * 0.95 * (1 - mouth), damp * (1 - mouth)];
}

/** Collects squares of ground with everything the ground's material asks for. */
class Ground {
  constructor(heightAt) {
    this.heightAt = heightAt;
    this.lists = { position: [], normal: [], zone: [], trackA: [], trackB: [] };
    this.index = [];
  }

  /** A rectangle; x is measured from the middle of the street. */
  lay(x0, x1, z0, z1) {
    const { position, normal, zone, trackA, trackB } = this.lists;
    const nx = Math.round((x1 - x0) / CELL),
      nz = Math.round((z1 - z0) / CELL),
      first = position.length / 3;
    for (let j = 0; j <= nz; j++) {
      const z = z0 + ((z1 - z0) * j) / nz,
        bend = 0.35 * noise2(0.5, z / 23, 66);
      for (let i = 0; i <= nx; i++) {
        const x = x0 + ((x1 - x0) * i) / nx,
          main = x + 0.55 - bend;
        position.push(STREET.x + x, this.heightAt(STREET.x + x, z) + ABOVE, z);
        normal.push(0, 1, 0);
        zone.push(...zoneAt(x, z));
        // the main track is laid twice, so its ruts are twice as deep
        trackA.push(main, z, x - 0.7 - bend * 1.6, z + 2.3);
        trackB.push(main, z);
        if (i < nx && j < nz) {
          const a = first + j * (nx + 1) + i,
            c = a + nx + 1;
          this.index.push(a, c, a + 1, a + 1, c, c + 1);
        }
      }
    }
  }

  geometry() {
    const g = new THREE.BufferGeometry(),
      size = { position: 3, normal: 3, zone: 4, trackA: 4, trackB: 2 };
    for (const [name, list] of Object.entries(this.lists)) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size[name]));
    g.setIndex(this.index);
    return g;
  }
}

/** The street's own floor: trodden earth with old paving, ruts, mud by the water carrier and dust along the shop fronts. */
export async function createFloor({ ctx, heightAt, lightInStreet }) {
  const ground = new Ground(heightAt);
  ground.lay(-HALF, HALF, WEST, EAST);
  for (const { trade, side, z } of bays) {
    if (trade !== 'lane') continue;
    const [x0, x1] = [side * HALF, side * (HALF + LANE)].sort((a, b) => a - b);
    ground.lay(x0, x1, z - BAY / 2, z + BAY / 2);
  }
  const textures = await loadGroundTextures(ctx.assets, ctx.quality.detail);
  const material = lightInStreet(createGroundMaterial(textures, ctx.sky), { wet: true });
  const mesh = new THREE.Mesh(ground.geometry(), material);
  return Object.assign(mesh, { name: 'street floor', receiveShadow: true, matrixAutoUpdate: false });
}
