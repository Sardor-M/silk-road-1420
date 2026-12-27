import * as THREE from 'three/webgpu';
import { attribute, normalWorld, normalWorldGeometry, smoothstep, texture, uniform, uv, vec3 } from 'three/tsl';
import { CATALOG } from '../../../world/tiles/catalog.js';
import { createTileMaterial } from '../../../world/tiles/material.js';
import { createMaterials, loadLayers } from '../../../world/bazaar/materials.js';
import { LAYER_INDEX } from '../../../world/bazaar/layers.js';
import { CARVED } from './surfaces/catalog.js';
import { loadCloseUps } from '../../../surfaces/textures.js';
import { starlight } from './surfaces/stars.js';

/** Brick and plaster from the shared tiles, without loading the glazed ones, and the inn's own carved brick. */
const SHARED = ['brick_plain', 'brick_roof', 'paving', 'door'];

function halved(texture) {
  const { width, height } = texture.image,
    canvas = document.createElement('canvas');
  canvas.width = width >> 1;
  canvas.height = height >> 1;
  canvas.getContext('2d').drawImage(texture.image, 0, 0, canvas.width, canvas.height);
  texture.image = canvas;
  texture.needsUpdate = true;
  return texture;
}

async function loadSurfaces(ctx) {
  const load = async (folder, file, kind) => {
    const t = await ctx.assets.texture(`${import.meta.env.BASE_URL}textures/${folder}/${file}.webp`, kind && { kind });
    return ctx.quality.detail === 0 ? halved(t) : t;
  };
  const { detail } = ctx.quality;
  const [slow, closeUps] = await Promise.all([load('tiles', 'macro', 'data'), detail > 0 ? loadCloseUps({ detail }) : null]);
  const one = async (folder, name, spec) => {
    const [color, normal, orm] = await Promise.all([
      load(folder, `${name}.color`),
      load(folder, `${name}.normal`, 'data'),
      load(folder, `${name}.orm`, 'data'),
    ]);
    return [name, createTileMaterial(name, spec, { color, normal, orm, slow, closeUps })];
  };
  return new Map(
    await Promise.all([
      ...SHARED.map((n) => one('tiles', n, CATALOG[n])),
      ...Object.entries(CARVED).map(([n, spec]) => one('inn', n, spec)),
    ]),
  );
}

export async function createInnMaterials(ctx, light, lanterns) {
  const [layers, surfaces] = await Promise.all([loadLayers({ detail: ctx.quality.detail ?? 2 }), loadSurfaces(ctx)]);
  const sunDirection = uniform(new THREE.Vector3(0, 1, 0)),
    shared = createMaterials({ layers, light, sunDirection });
  const stars = starlight(lanterns, normalWorld),
    few = !ctx.isWebGPU;

  /** Adds the lanterns' star pattern, and where only a few real lamps can be drawn, the baked lamp light. */
  function lamplit(material, albedo) {
    const extra = few ? stars.mul(9).add(light.directOn(normalWorldGeometry)) : stars.mul(9);
    material.emissiveNode = (material.emissiveNode ?? vec3(0)).add(albedo.mul(extra).mul(shared.lampLevel));
    return material;
  }
  const lit = (material) => lamplit(shared.inStreet(material), vec3(material.colorNode));
  lamplit(shared.solid, vec3(shared.solid.colorNode).mul(shared.solid.metalnessNode.oneMinus()));
  // a lit room behind a wooden lattice is far brighter than the wood
  const isLattice = attribute('props', 'vec4').x.mul(255).sub(LAYER_INDEX.lattice).abs().lessThan(0.5),
    hole = smoothstep(0.42, 0.1, texture(layers.colour, uv()).depth(layers.slots[LAYER_INDEX.lattice]).a);
  shared.solid.emissiveNode = shared.solid.emissiveNode.add(
    isLattice.select(vec3(1.0, 0.44, 0.13).mul(hole).mul(attribute('tint', 'vec4').a).mul(shared.lampLevel).mul(1.9), vec3(0)),
  );
  const tiles = new Map([...surfaces].map(([name, m]) => [name, lit(m)]));
  return {
    ...shared,
    sunDirection,
    lit,
    tile: (name) =>
      tiles.get(name) ??
      (() => {
        throw new Error(`inn: no surface ${name}`);
      })(),
  };
}
