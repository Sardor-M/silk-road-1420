import * as THREE from 'three/webgpu';
import { SteppeSite } from './site.js';

/** One thing that can be moved or taken into the hand, made with the kit: build(k) stands it on its own origin. */
export function makePiece(material, name, build) {
  const site = new SteppeSite(() => 0);
  build(site.kit(name, 0, 0, 0, name));
  const mesh = new THREE.Mesh(site.goods.get(name).geometry(), material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = name;
  return mesh;
}
