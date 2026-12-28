import * as THREE from 'three/webgpu';
import { createZoo } from '../../nature/animals/zoo.js';
import { loadPlantTiles } from '../../nature/tiles.js';

const REACH = 90; // metres at which the animals of a game are drawn

const stages = new WeakMap();

/** The animals of all games of a place, drawn together. */
export function beastsOf(ctx) {
  if (!stages.has(ctx)) stages.set(ctx, make(ctx));
  return stages.get(ctx);
}
async function make(ctx) {
  const { detail } = ctx.quality,
    zoo = await createZoo({ tiles: await loadPlantTiles(detail), detail, most: 4 }),
    object = new THREE.Group(),
    worn = [];
  object.add(zoo.object);
  return {
    object,
    add: zoo.add,
    /** Something an animal wears, shaped in the resting model's own space. */
    wear(animal, bone, geometry, material) {
      const mesh = new THREE.Mesh(geometry, material);
      Object.assign(mesh, { matrixAutoUpdate: false, frustumCulled: false, castShadow: true, receiveShadow: true });
      mesh.userData.moves = true;
      object.add(mesh);
      worn.push({ animal, bone, mesh });
      return mesh;
    },
    draw() {
      const { position } = ctx.camera;
      object.visible = zoo.animals.some((a) => Math.hypot(a.x - position.x, a.z - position.z) < REACH);
      if (!object.visible) return;
      zoo.draw(ctx.camera);
      for (const { animal, bone, mesh } of worn) {
        mesh.visible = !!animal.drawn;
        if (!mesh.visible) continue;
        zoo.joint(animal, bone, mesh.matrix);
        mesh.matrixWorldNeedsUpdate = true;
      }
    },
  };
}
