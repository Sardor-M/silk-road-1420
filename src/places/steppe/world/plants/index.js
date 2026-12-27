import * as THREE from 'three/webgpu';
import { Fn } from 'three/tsl';
import { air as leaves } from '../../../../nature/air.js';
import { createNature } from '../../../../nature/index.js';
import { createPlantMaterial } from '../../../../nature/plants/material.js';
import { createTrees } from '../../../../nature/plants/trees.js';
import { WIND } from '../air.js';
import { createField } from '../field.js';
import { createFar } from './far.js';
import { plantList, saxaulList } from './near.js';
import { dry } from './tint.js';

/** Saxaul has few and small sprays, so it keeps them much further than a tree of its height would. */
const SAXAUL_REACH = 4;

/** All that grows: real plants round the visitor, pictures of them further off. */
export async function createPlants(ctx, { tex, land, air, front }) {
  const look = { tint: dry, haze: { apply: front.swallow } },
    nature = await createNature(ctx, look),
    reach = nature.reach * SAXAUL_REACH,
    saxaul = createPlantMaterial(nature.tiles, { ...look, reach });
  for (const material of [nature.material, saxaul]) material.receivedShadowNode = Fn(([shadow]) => shadow.mul(air.sunlit()));
  leaves.heading.value.copy(WIND);

  const field = createField(tex.drift, land.mapAt),
    cover = nature.cover(plantList(field, land.heightAt)),
    trees = createTrees(saxaulList(land.heightAt), { material: saxaul, reach }),
    far = createFar(ctx, tex, land, air, front, nature.tiles),
    object = new THREE.Group();
  trees.fullness = 0.62;
  object.add(cover.object, trees.object, far.object);
  function update(dt) {
    far.update();
    nature.update(dt);
    trees.update(ctx.camera);
  }
  return { object, nature, colliders: trees.colliders, update };
}
