import { updateAir } from './air.js';
import { loadPlantTiles } from './tiles.js';
import { createPlantMaterial } from './plants/material.js';
import { createCover } from './plants/cover.js';
import { createVines } from './plants/vine.js';
import { createTrees } from './plants/trees.js';
import { createAnimals } from './animals/index.js';
import { trodden } from '../game/jobs/grounds.js';

/** How far detail reaches at each quality, in plant heights. */
const REACH = [1.2, 1.6, 2.3];

/**
 * Everything that grows and lives, for one place. See docs/NATURE.md.
 * options: tint(colour) changes every colour, light is a node for how much sky a point sees, haze as in src/world/landscape.
 */
export async function createNature(ctx, options = {}) {
  const { detail } = ctx.quality,
    tiles = await loadPlantTiles(detail),
    reach = REACH[detail],
    isTrodden = trodden(ctx.place?.id);
  const material = createPlantMaterial(tiles, { ...options, reach });
  const parts = [];
  const keep = (part) => {
    parts.push(part);
    return part;
  };

  return {
    material,
    reach,
    tiles,
    trees: (list) => keep(createTrees(list, { material, reach })),
    cover: (list) =>
      keep(
        createCover(
          list.filter(({ x, z }) => !isTrodden(x, z)),
          { material, far: [0.45, 0.75, 1][detail] },
        ),
      ),
    vines: (plans) => keep(createVines(plans, { material, reach })),
    animals: async (plan) =>
      keep(
        await createAnimals(plan, {
          tiles,
          detail,
          light: options.light,
          haze: options.haze,
          onBurst: (at) => ctx.events.emit('sound at', { name: 'flock', at, level: 1 }),
        }),
      ),
    /** Call once a frame, before anything is drawn. */
    update(dt) {
      updateAir(dt, ctx.sky, ctx.camera.position);
      for (const part of parts) part.update?.(ctx.camera, dt, ctx.player);
    },
  };
}
