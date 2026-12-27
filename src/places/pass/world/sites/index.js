import * as THREE from 'three/webgpu';
import { BEAM, CARVING, LOOKOUT, REST, TOLL } from '../../sites.js';
import { buildCarversPlace, carvedWall } from './carving.js';
import { buildLookout } from './lookout.js';
import { createWorkshop } from './making.js';
import { buildRest } from './rest.js';
import { foldColliders } from './stones.js';
import { buildBeam, buildPosts, buildToll } from './toll.js';

const SEEN = 90;

/** Everything people have built and brought along the road, except the masonry, which lies with the blocks. */
export async function createSites(ctx, { heightAt, light, materials }) {
  const object = new THREE.Group(),
    workshop = await createWorkshop(ctx, { heightAt, light }),
    colliders = foldColliders(),
    groups = [];
  object.name = 'sites';
  const stand = (spot, seed, make) => {
    const { meshes, colliders: solid } = workshop.place(spot, seed, make);
    object.add(...meshes);
    colliders.push(...solid);
    groups.push({ ...spot, meshes });
  };
  const { x, z, heading } = CARVING,
    floor = { x: x + Math.sin(heading) * 0.1, z: z + Math.cos(heading) * 0.1 };
  stand(TOLL, 3, buildToll);
  stand({ ...BEAM, heading: Math.PI / 2 }, 4, buildPosts);
  stand({ ...floor, heading, y: heightAt(floor.x + 1, floor.z) }, 5, buildCarversPlace);
  stand(REST, 6, buildRest);
  stand(LOOKOUT, 7, buildLookout);

  const beam = workshop.piece('beam', buildBeam);
  beam.position.set(BEAM.x, heightAt(BEAM.x, BEAM.z) + 1.13, BEAM.z);
  beam.rotation.set(-BEAM.open, Math.PI / 2, 0, 'YXZ');
  const wall = carvedWall(materials.dressed);
  object.add(beam, wall);
  groups.push({ ...CARVING, meshes: [wall] });
  return {
    object,
    colliders,
    workshop,
    beam,
    update(camera) {
      workshop.update();
      for (const g of groups) {
        const seen = Math.hypot(g.x - camera.position.x, g.z - camera.position.z) < SEEN;
        for (const mesh of g.meshes) mesh.visible = seen;
      }
    },
  };
}
