import * as THREE from 'three/webgpu';

/** Sample walls, shown only with ?only=tiles. They face east (+Z) like the madrasa, in a row along X. */
const WALLS = [
  // name, x, width, height, height above ground
  ['girih_stars', -32, 16, 12, 1.2],
  ['bannai_lozenge', -21, 5, 13, 1.2],
  ['panel_maze', -16.5, 3, 7, 1.2],
  ['panel_star', -13, 3, 7, 1.2],
  ['panel_lozenge', -9.5, 3, 7, 1.2],
  ['strap_border', -7, 1, 10.8, 1.2],
  ['mosaic_border', -5.9, 0.5, 10, 1.2],
  ['spandrel_small', -2.5, 5, 3, 3],
  ['inscription_band', -1, 10.4, 1.3, 8],
  ['kufic_band', 0, 8.8, 2.2, 10],
  ['door', 2, 2.6, 4.2, 0],
  ['bannai_net', 9, 8.64, 8.64, 1.2],
  ['bannai_diagonal', 17, 6.72, 6.72, 1.2],
  ['brick_plain', 23, 4.3, 6, 0],
  ['marble', 0, 64, 1.2, 0, 0.35],
  ['wood_carved', 27, 2.4, 3, 0],
  ['lattice', 30, 2.4, 3, 0],
  ['plaster', 33, 2.4, 3, 0],
  ['muqarnas', 27, 2.4, 2.4, 4],
  ['turquoise_glaze', 30, 2.4, 2.4, 4],
  ['rope_brick', 33, 2.4, 2.4, 4],
];

export function createTestWall({ material, size }) {
  const group = new THREE.Group();
  const add = (geometry, name, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material(name));
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const metres = (geometry, w, h) => {
    const { array } = geometry.attributes.uv;
    for (let i = 0; i < array.length; i += 2) {
      array[i] *= w;
      array[i + 1] *= h;
    }
    return geometry;
  };
  for (const [name, x, w, h, up, out = 0] of WALLS) {
    const geometry = new THREE.PlaneGeometry(w, h),
      panel = /^(panel|spandrel|door)/.test(name);
    add(panel ? geometry : metres(geometry, w, h), name, x, up + h / 2, out);
  }
  const { w } = size('bannai_lozenge'),
    r = (4 * w) / (Math.PI * 2);
  add(metres(new THREE.CylinderGeometry(r, r, 14, 64, 1, true), 4 * w, 14), 'bannai_lozenge', 40, 7, 0);
  add(metres(new THREE.SphereGeometry(3, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2), 18, 4.8), 'turquoise_glaze', 40, 14, 0);
  add(metres(new THREE.PlaneGeometry(30, 6), 30, 6), 'paving', 0, 0.02, 4).rotation.x = -Math.PI / 2;
  add(metres(new THREE.PlaneGeometry(20, 6), 20, 6), 'brick_roof', 26, 0.02, 4).rotation.x = -Math.PI / 2;
  return group;
}
