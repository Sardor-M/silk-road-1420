import * as THREE from 'three/webgpu';
import { normalWorld, positionWorld, smoothstep, uniform } from 'three/tsl';

const lamps = uniform(0),
  sky = uniform(new THREE.Color(0, 0, 0)),
  low = new THREE.Color();

/** Adds the lamp light that bounces off the bazaar's walls, and the sky seen from there. `light` comes from the bazaar module. */
export function addStreetLight(material, light) {
  const open = light.at(positionWorld).r;
  const above = sky
    .mul(open)
    .mul(smoothstep(0.55, 0.95, open).mul(0.86).oneMinus())
    .mul(normalWorld.y.mul(0.5).add(0.5));
  const fill = material.colorNode.rgb.mul(light.bounceOn(normalWorld).mul(lamps).add(above));
  material.emissiveNode = material.aoNode ? fill.mul(material.aoNode) : fill;
  material.needsUpdate = true;
}

/** The light at this hour, reckoned as src/world/bazaar/index.js does it, so that the camels match the walls. */
export function setStreetLight({ lamps: level, exposure, zenith, horizon, skyIntensity }) {
  lamps.value = level * Math.min(1, 1.45 / (level * exposure ** 2 + 0.01));
  sky.value
    .setRGB(...zenith)
    .multiplyScalar(0.6 + 4.4 * Math.min(1, level))
    .add(low.setRGB(...horizon).multiplyScalar(0.25))
    .multiplyScalar(skyIntensity);
}
