import * as THREE from 'three/webgpu';
import { positionWorld, uniform, vec4 } from 'three/tsl';
import { createMaterials, loadLayers } from '../../../../world/bazaar/materials.js';
import { rng } from '../../../../world/bazaar/kit/random.js';
import { Kit, Site } from '../../../../world/bazaar/kit/site.js';

const LAYERS = [
  'planks',
  'log',
  'endgrain',
  'mat',
  'cloth',
  'stripes',
  'brocade',
  'carpetA',
  'carpetB',
  'powder',
  'lumpy',
  'crust',
  'porcelain',
  'hammered',
  'sack',
  'wicker',
  'clay',
  'ground',
  'mud',
];

/** Everything of one place in a single pair of meshes: nothing here has to be swapped for a plainer version. */
class Camp extends Site {
  goodsAt() {
    return this.chunk('all').solid;
  }
}

function shade(mesh) {
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Wood, cloth, clay and iron from the shared surfaces, in the light of the gorge. */
export async function createWorkshop(ctx, { heightAt, light }) {
  const sunDirection = uniform(new THREE.Vector3(0, 1, 0)),
    layers = await loadLayers({ detail: ctx.quality.detail, only: LAYERS });
  const bounce = () => light.bounceAt(positionWorld),
    at = (p = positionWorld) => vec4(light.skyAt(p), 0, 1, 1);
  const { solid, cloth, skyFill, wind } = createMaterials({ layers, light: { at, bounce, bounceOn: bounce }, sunDirection });
  const horizon = new THREE.Color();

  function build(spot, seed, make) {
    const site = new Camp(heightAt),
      frame = site.frame(spot.x, spot.z, spot.heading ?? 0);
    if (spot.y !== undefined) frame.matrix.elements[13] = spot.y;
    make(new Kit(site, site.chunk('all'), frame, rng(seed)));
    return site;
  }
  return {
    solid,
    /** A place on the ground: make(k) builds it with +z as its front. Returns its meshes and what stands in the way. */
    place(spot, seed, make) {
      const site = build(spot, seed, make),
        all = site.chunk('all');
      const meshes = [
        [all.solid, solid],
        [all.cloth, cloth],
      ]
        .filter(([batch]) => batch.v > 0)
        .map(([batch, material]) => shade(new THREE.Mesh(batch.geometry(), material)));
      return { meshes, colliders: site.colliders };
    },
    /** One thing that can be moved, standing on its own origin. */
    piece(name, make) {
      const mesh = shade(new THREE.Mesh(build({ x: 0, y: 0, z: 0 }, 5, make).chunk('all').solid.geometry(), solid));
      mesh.name = name;
      return mesh;
    },
    update() {
      const { values, uniforms, weather } = ctx.sky;
      sunDirection.value.copy(uniforms.sunDir.value);
      skyFill.value
        .setRGB(...values.zenith)
        .multiplyScalar(0.6)
        .add(horizon.setRGB(...values.horizon).multiplyScalar(0.4));
      skyFill.value.multiplyScalar(values.skyIntensity * 2.4);
      wind.value = 0.4 + weather.wind * 1.4;
    },
  };
}
