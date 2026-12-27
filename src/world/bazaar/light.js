import * as THREE from 'three/webgpu';
import { clamp, mix, positionWorld, step, texture3D, vec3, vec4 } from 'three/tsl';
import { download } from '../../core/download.js';

/**
 * Soft light inside the street, worked out beforehand by tools/bazaar/bake-light.mjs:
 *   red    how much of the sky a point can see
 *   green  lamp light bouncing off walls and awnings
 *   blue   share of the direct lamp light that is not blocked (the lamps cast no shadows of their own)
 */
export const GRID = { min: [-51, -0.4, 98], max: [-33, 9.6, 242], cells: [45, 25, 360] };
const SCALE = 2; // green 1.0 in the file

const ROOM = vec4(0.1, 0.16, 1, 1);
const WARM = vec3(0.72, 0.47, 0.27);

/** `rooms` are closed spaces elsewhere, as { min, max }: little sky, and lamp light thrown back by whitewashed walls. */
export async function loadLight({ url = 'textures/bazaar/light.bin', rooms = [] } = {}) {
  const [nx, ny, nz] = GRID.cells;
  // without the file the street gets plain light
  let data = new Uint8Array(await download(url).catch(() => 0));
  if (data.length !== nx * ny * nz * 4) {
    data = new Uint8Array(nx * ny * nz * 4);
    for (let i = 0; i < data.length; i += 4) data[i] = data[i + 2] = 255;
  }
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
  /** vec4: sky share, bounced lamp light, lamp visibility. Outside the street: open sky, no bounce. */
  const at = (point = positionWorld) => {
    const q = point.sub(min).div(size),
      edge = clamp(q.min(q.oneMinus()).mul(vec3(18, 25, 60)), 0, 1),
      inside = edge.x.mul(edge.y).mul(edge.z);
    let light = mix(vec4(1, 0, 1, 1), texture3D(map, q, 0), inside);
    for (const { min: low, max: high } of rooms) {
      const off = point.sub(vec3(...low)).min(vec3(...high).sub(point));
      light = mix(light, ROOM, step(0, off.x.min(off.y).min(off.z)));
    }
    return light;
  };
  const bounce = (value) => WARM.mul(value.g).mul(SCALE);
  /** Bounced light on a surface: brighter on the side that faces the brighter air. */
  const bounceOn = (normal, point = positionWorld) => {
    const front = at(point.add(normal.mul(0.75))).g,
      back = at(point.sub(normal.mul(0.45))).g;
    const lean = front.sub(back).div(front.add(back).add(0.01)).mul(1.5).add(normal.y.mul(0.2)).clamp(-0.65, 0.9);
    return WARM.mul(SCALE)
      .mul(front.max(back.mul(0.6)))
      .mul(lean.add(1));
  };
  return { at, bounce, bounceOn };
}
export { SCALE as BOUNCE_SCALE };
