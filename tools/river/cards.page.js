/** The part of cards.mjs that runs in the page: photographs each plant from the side, without light, into one picture. */
import * as THREE from 'three/webgpu';
import { attribute, vec4 } from 'three/tsl';
import { KINDS, COLUMNS, ROWS } from '/src/places/river/world/plants/kinds.js';

function sceneOf(plant, material) {
  const geometry = new THREE.BufferGeometry(),
    scene = new THREE.Scene();
  for (const name of ['position', 'normal', 'color']) geometry.setAttribute(name, new THREE.Float32BufferAttribute(plant[name], 3));
  geometry.setIndex(plant.index);
  scene.add(new THREE.Mesh(geometry, material));
  return scene;
}

function toText(data) {
  const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
    STEP = 32768;
  let text = '';
  for (let i = 0; i < bytes.length; i += STEP) text += String.fromCharCode(...bytes.subarray(i, i + STEP));
  return btoa(text);
}

/** cell: width of one field of the picture in pixels. The page is of no use for riding afterwards. */
export async function draw(renderer, cell) {
  const w = COLUMNS * cell,
    h = ROWS * cell,
    counts = {};
  const target = new THREE.RenderTarget(w, h, { samples: 4, colorSpace: THREE.NoColorSpace });
  const material = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false });
  material.outputNode = vec4(attribute('color', 'vec3').pow(1 / 2.2), 1);
  renderer.setClearColor(0x000000, 0);
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.autoClear = false;
  for (const [name, kind] of Object.entries(KINDS)) {
    const plant = (kind.far || kind.near)(),
      [x, y, wide, high] = kind.cell;
    const camera = new THREE.OrthographicCamera(-kind.width / 2, kind.width / 2, kind.height, 0, 0.1, 40);
    camera.position.set(0, 0, 20);
    target.viewport.set(x * cell, y * cell, wide * cell, high * cell);
    target.scissor.copy(target.viewport);
    target.scissorTest = true;
    renderer.render(sceneOf(plant, material), camera);
    counts[name] = plant.index.length / 3;
  }
  return { w, h, counts, data: toText(await renderer.readRenderTargetPixelsAsync(target, 0, 0, w, h)) };
}
