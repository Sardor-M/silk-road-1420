import * as THREE from 'three/webgpu';
import {
  Fn,
  attribute,
  fract,
  instancedBufferAttribute,
  normalGeometry,
  positionGeometry,
  sin,
  smoothstep,
  time,
  transformNormalToView,
  vec3,
} from 'three/tsl';
import { CLOTHS, COLORS, Mason, PAINT } from './mason.js';

const PACE = 1.1;

function figure(count) {
  const b = new Mason();
  b.paint([1, 1, 1]).round(
    0,
    0,
    [
      [0.27, 0],
      [0.24, 0.7],
      [0.21, 1.25],
      [0.1, 1.45],
    ],
    6,
    PAINT,
  );
  b.paint([0.75, 0.5, 0.36]).round(
    0,
    0,
    [
      [0.1, 1.42],
      [0.11, 1.6],
    ],
    6,
    PAINT,
  );
  b.paint([1.5, 1.45, 1.3]).round(
    0,
    0,
    [
      [0.15, 1.58],
      [0.17, 1.68],
      [0.03, 1.78],
    ],
    6,
    PAINT,
  );
  const g = new THREE.InstancedBufferGeometry(),
    { index, attributes } = b.geometry();
  g.setIndex(index);
  for (const name of ['position', 'normal', 'color']) g.setAttribute(name, attributes[name]);
  g.instanceCount = count;
  return g;
}

/**
 * People in the lanes, as small as they look from the air. `lanes` are { a, b } with ends [x, y, z].
 * They come out of one house and go into another, where they shrink away unseen.
 */
export function createFolk(lanes, haze, r, count) {
  const starts = new Float32Array(count * 4),
    paths = new Float32Array(count * 4),
    colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const lane = r.pick(lanes),
      [a, b] = r() < 0.5 ? [lane.a, lane.b] : [lane.b, lane.a];
    const dx = b[0] - a[0],
      dz = b[2] - a[2],
      long = Math.hypot(dx, dz),
      side = r.range(-0.9, 0.9);
    starts.set([a[0] - (dz / long) * side, a[1], a[2] + (dx / long) * side, r()], i * 4);
    paths.set([dx, b[1] - a[1], dz, (PACE * r.range(0.7, 1.2)) / long], i * 4);
    colors.set(r.pick([...CLOTHS, COLORS.brush, COLORS.white]), i * 3);
  }
  const each = (array, size) => instancedBufferAttribute(new THREE.InstancedBufferAttribute(array, size));
  const start = each(starts, 4),
    path = each(paths, 4),
    ahead = path.xz.normalize();
  const turned = (v) => vec3(v.x.mul(ahead.y).add(v.z.mul(ahead.x)), v.y, v.z.mul(ahead.y).sub(v.x.mul(ahead.x)));
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.9 });
  material.colorNode = attribute('color', 'vec3').mul(each(colors, 3));
  material.normalNode = transformNormalToView(turned(normalGeometry)).toVarying();
  material.positionNode = Fn(() => {
    const way = fract(time.mul(path.w).add(start.w)),
      size = smoothstep(0, 0.02, way).mul(smoothstep(1, 0.98, way));
    const bob = sin(time.mul(9).add(start.w.mul(50)))
      .abs()
      .mul(0.05);
    return turned(positionGeometry)
      .mul(size)
      .add(start.xyz)
      .add(path.xyz.mul(way))
      .add(vec3(0, bob, 0));
  })();
  const mesh = new THREE.Mesh(figure(count), haze.apply(material));
  mesh.frustumCulled = false;
  return mesh;
}
