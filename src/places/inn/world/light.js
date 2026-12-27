import * as THREE from 'three/webgpu';
import { texture3D, vec3, vec4, positionWorld, clamp, mix } from 'three/tsl';
import { download } from '../../../core/download.js';

/**
 * Soft light in and around the inn, worked out beforehand by tools/inn/bake-light.mjs. Same meaning as src/world/bazaar/light.js:
 *   red    share of the sky a point can see          green  lamp light that has bounced once or more
 *   blue   share of the direct lamp light that is not blocked by a wall
 *   alpha  the direct lamp light itself, for computers that cannot draw this many real lights
 */
export const GRID = { min: [-34, -0.4, -243], max: [34, 11.6, -175], cells: [136, 24, 136] };
export const BOUNCE_SCALE = 1.5,
  DIRECT_SCALE = 3;
const WARM = vec3(0.74, 0.46, 0.25);

export async function loadLight(url) {
  const [nx, ny, nz] = GRID.cells,
    count = nx * ny * nz * 4;
  const file = await download(url).catch(() => null),
    baked = file?.byteLength === count;
  if (!baked) console.warn('inn: no baked light, run node tools/inn/bake-light.mjs');
  const data = baked ? new Uint8Array(file) : new Uint8Array(count).map((_, i) => (i % 2 ? 0 : 255));
  const map = new THREE.Data3DTexture(data, nx, ny, nz);
  Object.assign(map, {
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    unpackAlignment: 1,
    needsUpdate: true,
  });

  const min = vec3(...GRID.min),
    size = vec3(...GRID.max.map((v, i) => v - GRID.min[i]));
  const inside = (q) => {
    const edge = clamp(q.min(q.oneMinus()).mul(vec3(18, 25, 18)), 0, 1);
    return edge.x.mul(edge.y).mul(edge.z);
  };
  const read = (point) => {
    const q = point.sub(min).div(size);
    return mix(vec4(1, 0, 1, 0), texture3D(map, q, 0), inside(q));
  };
  const at = (point = positionWorld) => vec4(read(point).rgb, 1);
  const bounce = (value) => WARM.mul(value.g).mul(BOUNCE_SCALE);
  /** Bounced light on a surface: brighter on the side that faces the brighter air. */
  const lean =
    (channel, scale, reach) =>
    (normal, point = positionWorld) => {
      const front = channel(read(point.add(normal.mul(0.8)))),
        back = channel(read(point.sub(normal.mul(0.5))));
      const side = front.sub(back).div(front.add(back).add(0.01)).mul(1.5).add(normal.y.mul(0.2)).clamp(-0.65, 0.9);
      return WARM.mul(scale)
        .mul(front.max(back.mul(reach)))
        .mul(side.add(1));
    };
  return { at, bounce, bounceOn: lean((v) => v.g, BOUNCE_SCALE, 0.6), directOn: lean((v) => v.a, DIRECT_SCALE, 0.25) };
}
