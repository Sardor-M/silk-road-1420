import * as THREE from 'three/webgpu';
import { box, lathe, mudBox } from '../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../world/bazaar/kit/joinery.js';
import * as P from '../../../world/bazaar/goods/pieces.js';
import { createStreamMaterial } from '../../../nature/ground/stream.js';
import { platform } from './yardthings.js';

/** The pond where the quarter draws its water. */
export const POND = { x: 13, z: 17, w: 9, d: 8 };

export function buildPond(site) {
  const k = site.kit('square-mid', POND.x, POND.z, 0, 'pond'),
    { w, d } = POND,
    stone = { layer: 'brickmud', tint: 0xe8dcc8 };
  for (const [bw, bd, x, z] of [
    [w + 1.6, 0.8, 0, d / 2 + 0.4],
    [w + 1.6, 0.8, 0, -d / 2 - 0.4],
    [0.8, d, w / 2 + 0.4, 0],
    [0.8, d, -w / 2 - 0.4, 0],
  ]) {
    k.solid(mudBox(bw, 0.6, bd, 0.6, false), { ...stone, warp: 0.035, shift: shift(k) }, x, -0.32, z);
    k.solid(box(bw, 0.08, bd + 0.1, { bevel: 0.025 }), { layer: 'ground', tint: 0xf0e4d0, shift: shift(k) }, x, 0.26, z);
  }
  k.collideBox(0, 0, w + 1.7, d + 1.7);
  // a jar being filled, buckets, and steps to the water
  P.jar(k, w / 2 + 0.45, 0.34, 1.0, { h: 0.6, kind: 1 });
  P.jar(k, w / 2 + 0.4, 0.34, 0.45, { h: 0.45, kind: 0 });
  P.jar(k, -1.2, 0.34, -d / 2 - 0.45, { h: 0.5 });
  for (const [x, z] of [
    [-w / 2 - 1.9, -d / 2 - 1.2],
    [w / 2 + 1.8, -d / 2 - 1.5],
    [w / 2 + 2.0, d / 2 + 1.4],
    [-w / 2 - 2.0, d / 2 + 1.0],
  ]) {
    const p = k.f.point(x, 0, z);
    site.trees.push({
      x: p.x,
      z: p.z,
      height: 11 + k.rnd.range(-1, 1.5),
      kind: k.rnd.chance(0.5) ? 'elm' : 'mulberry',
    });
    k.solid(
      lathe(
        [
          [1.15, -0.1],
          [1.1, 0.24],
          [0.85, 0.32],
          [0.6, 0.26],
        ],
        14,
        { wobble: 0.08 },
      ),
      { layer: 'mud', tint: 0xf0e4d4, warp: 0.04 },
      x,
      0,
      z,
    );
    k.collideCircle(x, z, 1.0);
  }
  platform(k, 0.4, -d / 2 - 2.6, 0.05, { w: 3.0, d: 2.2 });
  platform(k, -w / 2 - 3.0, 1.0, Math.PI / 2 + 0.06, { w: 2.8, d: 2.1 });
}
/** Water of the pond, as its own mesh. */
export function pondWater(tex, mirror) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(POND.w + 0.3, POND.d + 0.3).rotateX(-Math.PI / 2).translate(POND.x, 0.1, POND.z),
    mirror(createStreamMaterial(tex.tiles, { speed: 0, silt: 0.2, calm: 0.85 })),
  );
  mesh.receiveShadow = true;
  return mesh;
}
