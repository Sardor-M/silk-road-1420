import * as THREE from 'three/webgpu';
import { loadGroundTiles } from '../../../nature/tiles.js';
import { createStreamMaterial, streamGeometry } from '../../../nature/ground/stream.js';
import { DITCHES } from './build/outlands.js';

/** The water in the ditches of the garden. */
export async function createDitchWater(ctx, mirror) {
  const tiles = await loadGroundTiles(ctx.quality.detail);
  const mesh = new THREE.Mesh(
    streamGeometry(DITCHES, { width: 0.95, level: () => 0.1 }),
    mirror(createStreamMaterial(tiles, { speed: 0.3, silt: 0.5, calm: 0.7 })),
  );
  mesh.name = 'inn-ditches';
  mesh.receiveShadow = true;
  return mesh;
}
