import * as THREE from 'three/webgpu';
import { uniform, vec3, vec4 } from 'three/tsl';
import { LAYERS } from '../world/bazaar/layers.js';
import { createMaterials, loadLayers } from '../world/bazaar/materials.js';
import { rng } from '../world/bazaar/kit/random.js';
import { ball, box, lathe, mudBox, sheet, tube } from '../world/bazaar/kit/shapes.js';
import { Kit, Site } from '../world/bazaar/kit/site.js';
import { createDecals, MARKS } from './decals.js';
import { tetherRing } from './fittings.js';
import { STYLES } from './styles.js';

const ROW = 14,
  STEP = 1.6;
const POT = [
  [0, 0],
  [0.13, 0.01],
  [0.27, 0.18],
  [0.3, 0.36],
  [0.2, 0.55],
  [0.12, 0.62],
  [0.15, 0.7],
  [0.13, 0.7],
  [0, 0.5],
];
const LOOKS = {
  hammered: { tint: 0xd88a5c, metal: 1 },
  engraved: { tint: 0xd88a5c, metal: 1 },
  clay: { tint: 0xc9774a },
  porcelain: { rough: 1 },
  cloth: { tint: 0x9c3a34 },
  stripes: {},
  sack: {},
};
const HUNG = ['cloth', 'stripes', 'ikat', 'brocade', 'carpetA', 'carpetB', 'sack'],
  VESSELS = ['hammered', 'clay', 'porcelain'];

const openAir = { at: () => vec4(1, 0, 1, 1), bounce: () => vec3(0), bounceOn: () => vec3(0) };

function buildRow(k) {
  Object.keys(LAYERS).forEach((layer, i) => {
    const x = i * STEP,
      style = { layer, ...LOOKS[layer] };
    if (HUNG.includes(layer)) {
      const wave = (u) => Math.sin(u * 19) * 0.028 + Math.sin(u * 7 + 1) * 0.03;
      k.cloth(
        sheet((u, v) => [(u - 0.5) * 1.2, 1.8 - v * 1.6, 0.25 + wave(u) * v], 48, 12, 1.2, 1.6),
        style,
        x,
        0,
        0,
      );
    } else if (VESSELS.includes(layer)) {
      k.solid(box(1.2, 0.8, 0.5), { layer: 'planks' }, x, 0, 0);
      k.solid(lathe(POT, 40, layer === 'porcelain' ? { uv: 'unit' } : {}), style, x - 0.25, 0.8, 0);
      k.solid(ball(0.16, 0.12, 32, 16), style, x + 0.3, 0.92, 0.05);
    } else {
      const shape = LAYERS[layer].mud ? mudBox(1.2, 1.8, 0.5, 0.4) : box(1.2, 1.8, 0.5, { bevel: 0.01 });
      k.solid(shape, style, x, 0, 0);
    }
  });
}

function buildStyles(k, x) {
  Object.entries(STYLES).forEach(([name, style], i) => {
    const at = x - i * STEP;
    if (name === 'rope') {
      for (let y = 0.7; y < 1.8; y += 0.2)
        k.solid(
          tube(
            [
              [-0.6, y, 0.2],
              [0, y - 0.1, 0.24],
              [0.6, y, 0.2],
            ],
            0.022,
            9,
          ),
          style,
          at,
          0,
          0,
        );
    } else if (style.layer === 'mud') k.solid(mudBox(1.2, 1.8, 0.5, 0.4), style, at, 0, 0);
    else k.solid(box(1.2, 1.8, 0.5, { bevel: 0.02 }), style, at, 0, 0);
  });
}

function buildMarked(k, x) {
  k.solid(mudBox(10, 2.6, 0.5), { layer: 'mud', care: 0.5 }, x, 0, 0);
  for (const i of [-1, 1]) tetherRing(k, x + i * 4.7, 1.2, 0.25);
  return Object.keys(MARKS).map((kind, i) => ({ kind, x: x - 4.1 + i * 1.18, y: 1.3, z: ROW + 0.25, face: 0 }));
}

/** Every layer and style on a block, a pot or a hanging cloth, and every mark on one wall. Shown with ?place=samarkand&only=tiles. */
export async function createSamples(ctx) {
  const layers = await loadLayers({ detail: ctx.quality.detail ?? 2 }),
    sunDirection = uniform(new THREE.Vector3(0, 1, 0));
  const materials = createMaterials({ layers, light: openAir, sunDirection });
  sunDirection.value.copy(ctx.sky.uniforms.sunDir.value);

  const site = new Site(() => 0),
    chunk = site.chunk('samples'),
    k = new Kit(site, chunk, site.frame(0, ROW), rng(7));
  buildRow(k);
  buildStyles(k, -STEP);
  const marks = buildMarked(k, 45),
    group = new THREE.Group();
  const add = (batch, material) =>
    group.add(Object.assign(new THREE.Mesh(batch.geometry(), material), { castShadow: true, receiveShadow: true }));
  add(chunk.solid, materials.solid);
  add(chunk.cloth, materials.cloth);
  for (const goods of site.goods.values()) add(goods, materials.solid);
  group.add(await createDecals(marks));
  return group;
}
