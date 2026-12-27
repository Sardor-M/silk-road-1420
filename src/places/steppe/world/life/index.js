import * as THREE from 'three/webgpu';
import { LAYOUT } from '../../layout.js';
import { YARD } from '../camp/yard.js';
import { createEagle } from './eagle.js';
import { createFarCaravan } from './farCaravan.js';
import { createFarFlocks } from './farFlocks.js';
import { createSaiga } from './saiga.js';
import { createTortoises } from './tortoises.js';

const { camp, cistern, cairn } = LAYOUT;
/** A point of the camp, whose door looks along -X. */
const inCamp = (x, z) => ({ x: camp.x - z, z: camp.z + x });
/** Where the family's dog lies. */
const DOG = inCamp(1.55, 4.0);
const KID = inCamp(YARD.pen[0] + 0.55, YARD.pen[2] - 0.3);

/** The nomads' animals, birds, and what lives on the open land. */
export async function createLife(ctx, { nature, heightAt, front, air, drift, storm, visitor }) {
  const clearOfCamp = (x, z) => Math.hypot(x - camp.x, z - camp.z) > 6.5;
  const pen = inCamp(YARD.pen[0] + 0.5, YARD.pen[2]);
  const tame = await nature.animals({
    heightAt,
    beasts: [
      { kind: 'sheep', x: camp.x + 6, z: camp.z - 13, r: 8, count: 9, doing: 'roam', free: clearOfCamp },
      { kind: 'goat', x: camp.x - 4, z: camp.z + 14, r: 6, count: 3, doing: 'roam', free: clearOfCamp },
      { kind: 'goat', ...KID, r: 0.1, count: 1, heading: -1.3, doing: 'stand', size: 0.62 },
      { kind: 'goat', x: pen.x, z: pen.z + 1.0, r: 0.3, count: 1, heading: -2.0, doing: 'lie', size: 0.58 },
      { kind: 'goat', x: pen.x + 0.2, z: pen.z - 1.3, r: 0.3, count: 1, heading: -1.0, doing: 'stand', size: 0.66 },
      { kind: 'dog', ...DOG, r: 0.1, count: 1, heading: -2.1, doing: 'lie', size: 1.15 },
      { kind: 'donkey', x: cistern.x - 8, z: cistern.z + 15.5, r: 0.2, count: 1, heading: 2.4, doing: 'stand' },
    ],
    flocks: [
      { kind: 'hoopoe', x: cairn.x - 2.5, z: cairn.z + 4.5, r: 2.5, count: 1 },
      { kind: 'hoopoe', x: camp.x - 9, z: camp.z + 9, r: 3, count: 1 },
      { kind: 'sparrow', x: 4, z: -52, r: 9, count: 6 },
      { kind: 'sparrow', x: cistern.x - 14, z: cistern.z + 7, r: 3, count: 7 },
      { kind: 'pigeon', x: cistern.x - 17, z: cistern.z - 4, r: 3, count: 6 },
    ],
    lizards: [
      { x: cairn.x, z: cairn.z + 1.4, r: 1.6, count: 2 },
      { x: cistern.x - 11, z: cistern.z - 5, r: 2, count: 3 },
      { x: 2, z: -128, r: 3, count: 3 },
    ],
    flies: [{ x: pen.x, y: heightAt(pen.x, pen.z) + 0.8, z: pen.z, r: 0.9, count: 12 }],
  });
  const wild = [
      createFarCaravan(heightAt, front, storm),
      createFarFlocks(heightAt, front, storm),
      createSaiga(ctx, { heightAt, front, air, drift, storm, visitor }),
      createEagle(ctx, front, storm),
    ],
    tortoises = createTortoises(ctx, heightAt, front),
    object = new THREE.Group();
  object.add(tame.object, tortoises.group, ...wild.flatMap((w) => w.meshes));
  return {
    object,
    tortoise: tortoises.held,
    beasts: tame.beasts,
    update(dt, t) {
      for (const w of wild) w.update(dt, t);
      tortoises.update(dt, t);
    },
  };
}
