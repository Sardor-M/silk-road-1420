import * as THREE from 'three/webgpu';
import { attribute } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Gives a whole shape one colour, linear rgb, so that differently coloured parts can be drawn as one. */
export function painted(geometry, rgb) {
  const n = geometry.attributes.position.count,
    colours = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) colours.set(rgb, i * 3);
  return geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
}
export const merged = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
export function plain(roughness, options = {}) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness, ...options });
  m.colorNode = attribute('color', 'vec3');
  return m;
}
/** A straight pole between two points. */
export function pole(from, to, thick, thin = thick, sides = 9) {
  const a = new THREE.Vector3(...from),
    b = new THREE.Vector3(...to),
    line = b.clone().sub(a),
    g = new THREE.CylinderGeometry(thin, thick, line.length(), sides);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), line.normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

/** Lays a flat shape, given in the world's x and z, on the uneven ground. */
export function drape(mesh, heightAt, { x, z, turn = 0, above = 0.02 }) {
  const p = mesh.geometry.attributes.position,
    sin = Math.sin(turn),
    cos = Math.cos(turn),
    rise = (mesh.geometry.userData.rise ??= Float32Array.from({ length: p.count }, (_, i) => p.getY(i)));
  mesh.position.set(x, 0, z);
  mesh.rotation.y = turn;
  for (let i = 0; i < p.count; i++)
    p.setY(i, heightAt(x + p.getX(i) * cos + p.getZ(i) * sin, z + p.getZ(i) * cos - p.getX(i) * sin) + rise[i] + above);
  p.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

/** A cord through points that change every frame. It never gets thinner than a line of the picture. */
export function createCord({ points, width, colour, material = null }) {
  const n = points,
    at = Array.from({ length: n }, () => new THREE.Vector3()),
    geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(n * 6),
    index = [];
  for (let i = 0; i < n - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute(
    'normal',
    new THREE.BufferAttribute(
      new Float32Array(n * 6).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(
    geometry,
    material ?? new THREE.MeshStandardNodeMaterial({ color: colour, roughness: 0.9, side: THREE.DoubleSide }),
  );
  mesh.frustumCulled = false;
  mesh.userData.moves = true;
  const along = new THREE.Vector3(),
    eye = new THREE.Vector3(),
    side = new THREE.Vector3();
  return {
    mesh,
    at,
    update(camera) {
      const thin = (Math.tan((camera.fov * Math.PI) / 360) * 2) / innerHeight;
      for (let i = 0; i < n; i++) {
        along.copy(at[Math.min(n - 1, i + 1)]).sub(at[Math.max(0, i - 1)]);
        eye.copy(camera.position).sub(at[i]);
        side
          .crossVectors(along, eye)
          .normalize()
          .multiplyScalar(Math.max(width, eye.length() * thin * 1.2) / 2);
        positions.set([at[i].x + side.x, at[i].y + side.y, at[i].z + side.z, at[i].x - side.x, at[i].y - side.y, at[i].z - side.z], i * 6);
      }
      geometry.attributes.position.needsUpdate = true;
    },
  };
}
