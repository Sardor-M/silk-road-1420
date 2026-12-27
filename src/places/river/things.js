import * as THREE from 'three/webgpu';
import { ferryThings } from './things/ferry.js';
import { landingThings } from './things/landing.js';
import { reedThings } from './things/reeds.js';

/** Everything that can be touched between the first reeds and the far bank. */
export default function things(ctx, world) {
  const props = new THREE.Group();
  props.name = 'river props';
  ctx.scene.add(props);
  /** Puts a thing that can be lifted where it lies. */
  const lay = (object, x, y, z, turn = [0, 0, 0]) => {
    object.position.set(x, y, z);
    object.rotation.set(...turn);
    props.add(object);
    return object;
  };
  return [...reedThings(ctx, world, lay), ...landingThings(ctx, world, lay), ...ferryThings(ctx, world)];
}
