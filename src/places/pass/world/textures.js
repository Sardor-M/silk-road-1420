import * as THREE from 'three/webgpu';
import { random } from '../../../world/landscape/noise.js';
import { loadGroundTiles, loadSet } from '../../../nature/tiles.js';
import { STONE_TILES } from './stoneTiles.js';

/** The gorge's own stone (tools/pass/textures.py), the soils every place shares, and masks. Rows run with the world's z. */
export async function loadTextures(assets, detail) {
  const load = async (url, repeat = true) => {
    const t = await assets.texture(`textures/${url}.webp`, { kind: 'data', repeat });
    t.flipY = false;
    return t;
  };
  const [stone, soil, blots, prints, track] = await Promise.all([
    loadSet('pass/stone', STONE_TILES.length, detail > 0 ? 1024 : 512),
    loadGroundTiles(detail),
    load('pass/blots'),
    load('landscape/prints-surface'),
    assets.texture('textures/landscape/track-surface.webp', { kind: 'data', repeat: false }),
  ]);
  return { stone, soil, blots, prints, track };
}

/** The heights that the picture of the beds covers, in metres above the lowest bed. */
export const BEDS = { from: -90, to: 330, size: 4096 };

/** One colour for every bed of rock, from the same list of beds the cliffs were cut with. */
export function createBedMap(beds) {
  const r = random(61);
  const tints = beds.map(([, , hard]) => {
    const warm = r.range(-1, 1),
      value = hard > 0.6 ? r.range(0.9, 1.14) : r.range(0.68, 0.92);
    return [0.055, 0.005, -0.07].map((share) => Math.min(255, value * (1 + share * warm) * 150));
  });
  const data = new Uint8Array(BEDS.size * 4);
  for (let i = 0, k = 0; i < BEDS.size; i++) {
    const height = BEDS.from + ((i + 0.5) / BEDS.size) * (BEDS.to - BEDS.from);
    while (k < beds.length - 1 && beds[k + 1][0] <= height) k++;
    data.set([...tints[k], beds[k][2] * 255], i * 4);
  }
  const map = new THREE.DataTexture(data, BEDS.size, 1);
  return Object.assign(map, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping,
    needsUpdate: true,
  });
}

/** What lies near each spot of ground: metres to the rocks, the road and the water, and how much rubble covers it. */
export function createNearMap({ near, layer, trail }) {
  const count = near.nx * near.nz,
    data = new Uint8Array(count * 4);
  for (let i = 0; i < count; i++) data.set([layer.edge[i], Math.min(layer.road[i], trail[i]), layer.brook[i], layer.talus[i]], i * 4);
  const map = new THREE.DataTexture(data, near.nx, near.nz);
  return Object.assign(map, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
}
