import * as THREE from 'three/webgpu';
import { uniform, vec3 } from 'three/tsl';
import { createCaravan } from '../../../actors/camel/caravan.js';
import { loadTextures } from '../../../actors/camel/materials.js';
import { FLAME } from './build/lamps.js';

/** The track from the hills down to the camp beside the wall, where the late ones will rest. */
const TRACK = [
  [150, -44],
  [112, -62],
  [84, -92],
  [66, -116],
  [52, -134],
  [43, -143],
];
const PACE = 0.95,
  FIRST = 34;

/** Camels lying in the camps outside. Those in the court belong to place.js. */
const RESTING = [
  { x: 14.6, z: -18.6, heading: -2.5, size: 1.0, coat: 'rust', gear: ['halter', 'cloth'] },
  { x: 10.8, z: -20.6, heading: 0.5, size: 0.95, coat: 'sand', gear: ['halter'] },
  { x: 20.6, z: -110.2, heading: -1.9, size: 1.02, coat: 'dark', gear: ['halter', 'cloth'] },
  { x: 24.6, z: -113.4, heading: -1.2, size: 0.96, coat: 'sand', gear: ['halter', 'cloth'] },
  { x: 19.6, z: -116.8, heading: -0.8, size: 0.98, coat: 'pale', gear: ['halter', 'cloth', 'bales'] },
  { x: 25.0, z: -105.6, heading: -2.3, size: 1.0, coat: 'rust', gear: ['halter'] },
  { x: 44.6, z: -155.8, heading: -1.7, size: 1.0, coat: 'dark', gear: ['halter', 'cloth'] },
  { x: 27.6, z: -152.4, heading: 0.9, size: 0.98, coat: 'pale', gear: ['halter', 'cloth'] },
  { x: 31.4, z: -147.6, heading: 2.6, size: 1.02, coat: 'sand', gear: ['halter'] },
  { x: -38.8, z: -111.8, heading: 0.7, size: 1.0, coat: 'rust', gear: ['halter', 'cloth'] },
  { x: -35.4, z: -109.4, heading: -0.9, size: 0.95, coat: 'sand', gear: ['halter', 'cloth'] },
];

/** Which camel carries a lamp, on which side, and how high: from the first to the last of the string, 0..1. */
const LAMPS = [
  { along: 0, side: 0.62, y: 1.25 },
  { along: 0.5, side: -0.68, y: 1.4 },
  { along: 1, side: 0.66, y: 1.3 },
];

/** Whoever is still on the road at this hour: three camels and their driver, coming down to the camp by lamplight. */
export async function createLateCaravan(ctx, heightAt, lampLevel) {
  const way = new THREE.CatmullRomCurve3(
      TRACK.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      false,
      'centripetal',
    ),
    long = way.getLength();
  // a caravan waits when nobody comes behind it; this one is followed by somebody who is never seen
  const follower = { position: way.getPointAt(0).clone(), speed: PACE };
  let walked = 0;
  const caravan = await createCaravan(
    {
      ...ctx,
      heightAt,
      player: follower,
      place: { caravan: { resting: RESTING, around: { x: 2, z: -88, r: 92 }, travel: { road: TRACK, start: FIRST } } },
    },
    await loadTextures(ctx.assets),
  );

  const shine = uniform(1),
    material = new THREE.MeshBasicNodeMaterial();
  material.colorNode = vec3(1, 0.56, 0.2).mul(shine).mul(3.5);
  const flames = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 12, 8).scale(1, 1.35, 1), material, LAMPS.length);
  flames.name = 'inn-late-lamps';
  flames.userData.moves = true;
  flames.frustumCulled = false;
  const lights = LAMPS.map(({ y }) => ({
    lamp: ctx.lamps.add(new THREE.Vector3(0, y, 0), { color: FLAME, intensity: 13, range: 13, flicker: 0.16 }),
    full: 13,
  }));

  const place = new THREE.Matrix4();
  function carryLamps(t) {
    const { first, last } = caravan.where(),
      dx = first.x - last.x,
      dz = first.z - last.z,
      l = Math.hypot(dx, dz) || 1;
    LAMPS.forEach(({ along, side, y }, i) => {
      const swing = 0.05 * Math.sin(t * 2.6 + i * 2),
        { position } = lights[i].lamp;
      const x = first.x - dx * along + (dz / l) * (side + swing),
        z = first.z - dz * along - (dx / l) * (side + swing);
      position.set(x, heightAt(x, z) + y, z);
      flames.setMatrixAt(i, place.setPosition(position));
    });
    flames.instanceMatrix.needsUpdate = true;
  }

  function update(dt, t) {
    walked = THREE.MathUtils.clamp(walked + PACE * dt, 0, long);
    way.getPointAt(walked / long, follower.position);
    caravan.update(dt);
    carryLamps(t);
    shine.value = lampLevel.value;
  }
  carryLamps(0);
  caravan.object.traverse((o) => {
    o.userData.moves = true;
  });
  return { objects: [caravan.object, flames], colliders: caravan.colliders, lights, update };
}
