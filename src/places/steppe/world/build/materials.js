import * as THREE from 'three/webgpu';
import { Fn, uniform } from 'three/tsl';
import { createMaterials, loadLayers } from '../../../../world/bazaar/materials.js';
import { createShelter } from './shelter.js';

const LAYERS = [
  ...['planks', 'carved', 'mat', 'cloth', 'stripes', 'ikat', 'carpetA', 'carpetB', 'powder', 'lumpy', 'crust'],
  ...['hammered', 'sack', 'wicker', 'clay', 'ground', 'log', 'engraved', 'endgrain'],
];

/** The shared surfaces, lit for a tent and a well in open land. */
export async function createSurfaces(ctx, { air, front }) {
  const sunDirection = uniform(new THREE.Vector3(0, 1, 0)),
    layers = await loadLayers({ detail: ctx.quality.detail, only: LAYERS });
  const materials = createMaterials({ layers, light: createShelter(), sunDirection });
  for (const m of [materials.solid, materials.cloth]) {
    front.swallow(m);
    m.receivedShadowNode = Fn(([shadow]) => shadow.mul(air.sunlit()));
  }
  const zenith = new THREE.Color(),
    horizon = new THREE.Color();

  function update() {
    const { values, uniforms, weather, sun } = ctx.sky;
    sunDirection.value.copy(uniforms.sunDir.value);
    zenith.setRGB(...values.zenith);
    horizon.setRGB(...values.horizon);
    materials.skyFill.value.copy(zenith).multiplyScalar(0.6).add(horizon.multiplyScalar(0.4)).multiplyScalar(values.skyIntensity);
    const height = Math.max(0, sunDirection.value.y);
    materials.sunFill.value.copy(sun.color).multiplyScalar(sun.intensity * Math.min(0.045, 0.012 + 0.05 * height));
    materials.wind.value = 0.5 + weather.wind * 1.8;
    materials.lampLevel.value = 1;
  }
  return { ...materials, update };
}
