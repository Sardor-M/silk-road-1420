import { attribute, mix, step, varying, vec3 } from 'three/tsl';
import { PLANT } from '../../../../nature/tiles.js';

/** Factors on the shared pictures: everything here is bleached by the sun and powdered with dust. */
const DRY = {
  wormwood: [1.75, 1.6, 1.42],
  thorn: [1.65, 1.35, 1.2],
  saxaul: [2.3, 1.85, 1.75],
  saxaulBark: [1.7, 1.55, 1.4],
  herbs: [1.5, 1.05, 0.9],
  blades: [1.12, 1.0, 0.98],
  stone: [2.3, 1.9, 1.45],
  dung: [1.9, 1.7, 1.45],
};
const SILVER = vec3(0.6, 0.455, 0.27);

/** Changes the colour of a plant by the picture it is made of. The plume of the reed serves as the awn of feather grass. */
export function dry(colour) {
  const tile = varying(attribute('traits', 'vec4').x);
  const is = (name) => step(tile.sub(PLANT[name]).abs(), 0.5);
  let factor = vec3(1);
  for (const [name, by] of Object.entries(DRY))
    factor = factor.mul(
      vec3(...by)
        .sub(1)
        .mul(is(name))
        .add(1),
    );
  const pale = colour.dot(vec3(4.2, 4.8, 3.6)).clamp(0.45, 1);
  return mix(colour.mul(factor), SILVER.mul(pale), is('plume'));
}
