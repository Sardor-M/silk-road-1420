import * as THREE from 'three/webgpu';
import { cameraPosition, dot, max, mix, mx_noise_float, positionWorld, pow, smoothstep, uniform, vec3, vec4 } from 'three/tsl';
import { createMaterials, loadLayers } from '../../../../world/bazaar/materials.js';

const LAYERS = [
  'planks',
  'log',
  'endgrain',
  'mat',
  'sack',
  'wicker',
  'cloth',
  'stripes',
  'clay',
  'hammered',
  'mud',
  'powder',
  'lumpy',
  'crust',
  'ground',
  'melon',
  'ikat',
  'carpetA',
  'porcelain',
];
/** No street around the things here, so no light comes back from walls and lamps. */
const OPEN_AIR = { at: () => vec4(1, 0, 1, 1), bounce: () => vec3(0), bounceOn: () => vec3(0) };
const STILL = new THREE.Vector3();

/**
 * Wood, reed, rope and clay from the shared surfaces, wet and dark near the water line.
 * A thing that floats about sets `userData.adrift` on its meshes, the way it has come, so that its stains come along.
 */
export async function createRiverMaterials(ctx) {
  const u = ctx.sky.uniforms,
    sunDirection = uniform(new THREE.Vector3(0, 1, 0)),
    sunStrength = uniform(1);
  const adrift = uniform(new THREE.Vector3()).onObjectUpdate(({ object }, self) => self.value.copy(object.userData.adrift ?? STILL));
  const place = positionWorld.sub(adrift);
  const layers = await loadLayers({ detail: ctx.quality.detail, only: LAYERS });
  const { solid, cloth, wind } = createMaterials({ layers, light: OPEN_AIR, sunDirection, place });

  const wet = smoothstep(0.14, 0.03, positionWorld.y.add(mx_noise_float(place.mul(3)).mul(0.05)));
  for (const m of [solid, cloth]) {
    m.colorNode = m.colorNode.mul(mix(1, 0.42, wet));
    m.roughnessNode = mix(m.roughnessNode, 0.28, wet.mul(0.8));
  }
  // thatch, nets and sailcloth let the low sun through
  const toSun = max(dot(positionWorld.sub(cameraPosition).normalize(), u.sunDir), 0);
  const through = cloth.colorNode.mul(cloth.colorNode.add(0.2)).mul(u.sunColor).mul(sunStrength).mul(pow(toSun, 3).mul(0.3));
  cloth.emissiveNode = cloth.emissiveNode.add(through);

  return {
    solid,
    cloth,
    update() {
      sunDirection.value.copy(u.sunDir.value);
      sunStrength.value = ctx.sky.values.sunIntensity;
      wind.value = ctx.sky.weather.wind;
    },
  };
}
