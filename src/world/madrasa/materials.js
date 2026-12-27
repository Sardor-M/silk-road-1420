import * as THREE from 'three/webgpu';
import { attribute, mx_noise_float, positionWorld, sin, time, uniform, vec3 } from 'three/tsl';
import { AROUND } from '../landscape/around.js';
import { createMirror, createStillWater } from '../landscape/mirror.js';
import { createFittingMaterial, createGlass } from './lights/fittings.js';

/**
 * The tiles module's surfaces, each darkened where the building shuts out the sky
 * (the `shade` value baked into every vertex), plus the few that belong to this building alone.
 */
export function createMaterials({ tiles }, sky) {
  const lampLevel = uniform(1),
    made = new Map();
  const shade = attribute('shade', 'float');

  const own = {
    water: () => createStillWater(createMirror(sky, AROUND)),
    // lamplit room behind a pierced window
    glow: () => {
      const m = new THREE.MeshStandardNodeMaterial({ color: 0x120c08, roughness: 1 });
      const n = mx_noise_float(vec3(positionWorld.mul(0.9)))
          .mul(0.5)
          .add(0.6),
        pulse = sin(time.mul(2.3).add(positionWorld.x.mul(3)))
          .mul(0.06)
          .add(1);
      m.emissiveNode = vec3(1.0, 0.42, 0.12).mul(n).mul(pulse).mul(lampLevel).mul(1.5);
      return m;
    },
    fittings: () => createFittingMaterial(lampLevel),
    glass: () => createGlass(lampLevel),
  };

  function material(name) {
    if (made.has(name)) return made.get(name);
    let m;
    if (own[name]) m = own[name]();
    else {
      m = tiles.material(name).clone();
      m.name = name;
      m.aoNode = m.aoNode ? m.aoNode.mul(shade) : shade;
    }
    made.set(name, m);
    return m;
  }

  // draws nothing itself: it only feeds the shadow maps
  const shadowOnly = new THREE.MeshBasicNodeMaterial({ colorWrite: false, depthWrite: false });
  shadowOnly.shadowSide = THREE.BackSide;
  return { material, shadowOnly, lampLevel };
}
