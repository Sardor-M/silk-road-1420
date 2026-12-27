import * as THREE from 'three/webgpu';

/** The face of somebody from the crowd, wherever they stand; `at` until they have arrived. */
export function faceOf(ctx, id, at) {
  const face = new THREE.Vector3();
  return () => {
    const crowd = ctx.modules.people,
      person = crowd?.find?.(id);
    return person ? crowd.headOf(person, face) : at;
  };
}
