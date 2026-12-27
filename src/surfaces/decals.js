import * as THREE from 'three/webgpu';
import { attribute, float, smoothstep, texture, uv, vec4 } from 'three/tsl';
import { keepStill } from '../core/copies.js';
import { patiently } from '../core/download.js';
import { noise3 } from '../world/bazaar/kit/random.js';

/** In the order of the cells in marks.webp. `size` is the width in metres, `tint` the colour, `strength` its cover. */
export const MARKS = {
  soot: { size: 0.9, tint: 0x15110d, strength: 0.85 },
  stain: { size: 0.7, tint: 0x3c2a1a, strength: 0.5 },
  moss: { size: 0.8, tint: 0x4c5a2c, strength: 0.75 },
  scrape: { size: 1.1, tint: 0xe2c9a4, strength: 0.9 },
  hand: { size: 0.22, tint: 0xeee2cc, strength: 0.85 },
  tally: { size: 0.3, tint: 0xf6f2e8, strength: 1 },
  star: { size: 0.6, tint: 0xf6f2e8, strength: 1 },
  crack: { size: 1.2, tint: 0x1d150e, strength: 0.75 },
};
const KINDS = Object.keys(MARKS),
  ACROSS = 4,
  DOWN = Math.ceil(KINDS.length / ACROSS);
const LIFT = 0.006,
  PIECES = 6;

/**
 * Draws all marks of a place as one mesh.
 *   { kind, x, y, z, face, size?, turn?, tint?, strength?, warp? }
 * x, y, z is the middle of the mark. `face` is the heading the wall looks to, or 'up' for floors. `warp` must be
 * the warp of the wall below, so that the mark follows its bends.
 * `lit` may wrap the material the way the place lights its walls, as materials.inStreet does.
 */
export async function createDecals(marks, { lit = (material) => material } = {}) {
  const row = PIECES + 1,
    count = marks.length * row * row,
    colour = new THREE.Color();
  const position = new Float32Array(count * 3),
    normal = new Float32Array(count * 3),
    at = new Float32Array(count * 2);
  const paint = new Float32Array(count * 4),
    index = [];
  const right = new THREE.Vector3(),
    up = new THREE.Vector3(),
    out = new THREE.Vector3(),
    point = new THREE.Vector3();

  marks.forEach(({ kind, x, y, z, face, turn = 0, warp = 0, ...own }, n) => {
    const cell = KINDS.indexOf(kind),
      { size, tint, strength } = { ...MARKS[kind], ...own },
      first = n * row * row;
    if (cell < 0) throw new Error(`decals: no mark called "${kind}"`);
    if (face === 'up') {
      right.set(1, 0, 0);
      up.set(0, 0, -1);
      out.set(0, 1, 0);
    } else {
      right.set(Math.cos(face), 0, -Math.sin(face));
      up.set(0, 1, 0);
      out.set(Math.sin(face), 0, Math.cos(face));
    }
    right.applyAxisAngle(out, turn);
    up.applyAxisAngle(out, turn);
    colour.set(tint);
    for (let j = 0; j < row; j++)
      for (let i = 0; i < row; i++) {
        const u = i / PIECES,
          v = j / PIECES,
          o = first + j * row + i;
        point
          .set(x, y, z)
          .addScaledVector(right, (u - 0.5) * size)
          .addScaledVector(up, (v - 0.5) * size);
        if (warp) {
          const [a, b, c] = [point.x * 0.8, point.y * 0.8, point.z * 0.8];
          point.x += noise3(a, b, c) * warp;
          point.y += noise3(a + 31, b, c) * warp * 0.7;
          point.z += noise3(a, b + 57, c) * warp;
        }
        point.addScaledVector(out, LIFT).toArray(position, o * 3);
        out.toArray(normal, o * 3);
        at.set([((cell % ACROSS) + u) / ACROSS, 1 - (Math.floor(cell / ACROSS) + 1 - v) / DOWN], o * 2);
        paint.set([colour.r, colour.g, colour.b, strength], o * 4);
        if (i < PIECES && j < PIECES) index.push(o, o + 1, o + row + 1, o, o + row + 1, o + row);
      }
  });
  const geometry = new THREE.BufferGeometry().setIndex(index);
  for (const [name, data, n] of [
    ['position', position, 3],
    ['normal', normal, 3],
    ['uv', at, 2],
    ['paint', paint, 4],
  ]) {
    geometry.setAttribute(name, new THREE.BufferAttribute(data, n));
  }

  const file = `${import.meta.env.BASE_URL}textures/surfaces/marks.webp`;
  const shapes = keepStill(await patiently(() => new THREE.TextureLoader().loadAsync(file)));
  shapes.anisotropy = 8;
  const material = new THREE.MeshStandardNodeMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const look = attribute('paint', 'vec4');
  material.colorNode = vec4(look.rgb, 1);
  material.opacityNode = smoothstep(0.02, 0.7, texture(shapes, uv()).r).mul(look.a);
  material.roughnessNode = float(0.95);

  const mesh = new THREE.Mesh(geometry, lit(material));
  Object.assign(mesh, { name: 'marks', receiveShadow: true });
  return mesh;
}
