import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { downloadZipped } from '../core/download.js';
import { attribute, texture, uv, positionLocal, mx_noise_float, step, smoothstep, float } from 'three/tsl';

/** One material for everything: tint (rgb, roughness) from the corners, pictures from a shared atlas, fine grain from noise. */
function createMaterial(atlas) {
  const m = new THREE.MeshStandardNodeMaterial();
  const tint = attribute('tint', 'vec4'),
    rough = tint.a;
  const soft = smoothstep(0.4, 0.8, rough); // polished things have no grain
  const grain = mx_noise_float(positionLocal.mul(46))
    .mul(0.13)
    .add(mx_noise_float(positionLocal.mul(210)).mul(0.1))
    .mul(soft)
    .add(1);
  m.colorNode = texture(atlas, uv()).rgb.mul(tint.rgb).mul(grain);
  m.roughnessNode = rough.add(mx_noise_float(positionLocal.mul(70)).mul(0.05)).clamp(0.05, 1);
  // tools/finds writes metal as a roughness between 0.21 and 0.26
  m.metalnessNode = step(0.206, rough).mul(step(rough, 0.264)).mul(float(0.95));
  return m;
}

/** A gzipped GLB. */
async function loadFile(url) {
  return new GLTFLoader().parseAsync(await downloadZipped(url), '');
}

/** The file stores small integers. Turn them into plain floats, baking in the scale, so every backend can draw them. */
function unpack(mesh) {
  const from = mesh.geometry.attributes,
    n = from.position.count,
    k = mesh.scale.x;
  const position = new Float32Array(n * 3),
    normal = new Float32Array(n * 3),
    tint = new Float32Array(n * 4),
    map = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    position.set([from.position.getX(i) * k, from.position.getY(i) * k, from.position.getZ(i) * k], i * 3);
    const x = from.normal.getX(i),
      y = from.normal.getY(i),
      z = from.normal.getZ(i),
      l = Math.hypot(x, y, z) || 1;
    normal.set([x / l, y / l, z / l], i * 3);
    // colours are kept in sRGB so that eight bits are enough in the dark
    tint.set([from.color.getX(i) ** 2.2, from.color.getY(i) ** 2.2, from.color.getZ(i) ** 2.2, from.color.getW(i)], i * 4);
    map.set([from.uv.getX(i), from.uv.getY(i)], i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('tint', new THREE.BufferAttribute(tint, 4));
  g.setAttribute('uv', new THREE.BufferAttribute(map, 2));
  g.setIndex(mesh.geometry.index);
  return g;
}

/**
 * Loads the scenes of one place, and the sparrow of all of them. Returns { id: { group, parts: { static, head, ... } } }.
 * "bird-head" hangs on "bird".
 */
export async function loadScenes(assets, place) {
  const [atlas, ...files] = await Promise.all([
    assets.texture('models/finds-atlas.webp', { repeat: false }),
    ...[place, 'visitor'].map((name) => loadFile(`models/finds-${name}.glbz`)),
  ]);
  const material = createMaterial(atlas),
    scenes = {};
  const meshes = [];
  for (const file of files)
    file.scene.traverse((o) => {
      if (o.isMesh) meshes.push(o);
    });
  for (const mesh of meshes.sort((a, b) => a.name.length - b.name.length)) {
    const [id, part] = mesh.name.split('__');
    const scene = (scenes[id] ??= { group: new THREE.Group(), parts: {}, pivots: {} });
    scene.group.name = `find-${id}`;
    const m = new THREE.Mesh(unpack(mesh), material);
    m.name = part;
    m.castShadow = m.receiveShadow = true;
    const parent = part.includes('-') ? part.slice(0, part.lastIndexOf('-')) : null,
      pivot = mesh.position;
    m.position.copy(pivot);
    if (parent) m.position.sub(scene.pivots[parent]);
    scene.pivots[part] = pivot.clone();
    scene.parts[part] = m;
    m.userData.home = m.position.clone();
    (parent ? scene.parts[parent] : scene.group).add(m);
  }
  return scenes;
}
