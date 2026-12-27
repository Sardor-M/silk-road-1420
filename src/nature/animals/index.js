import { random as seeded } from '../../world/landscape/noise.js';
import { createBeasts } from './beasts.js';
import { createFliers, createFlock } from './birds.js';
import { createDragonflies, createFlies, createLizards } from './small.js';
import { createZoo } from './zoo.js';

/**
 * All animals of a place. plan: { heightAt, flocks, fliers, beasts, lizards, dragonflies, flies }, each a list;
 * what an entry may say stands with each maker. Animals live only near the visitor; the rest wait.
 */
export async function createAnimals(plan, options) {
  const { heightAt = () => 0, seed = 7 } = plan,
    random = seeded(seed),
    zoo = await createZoo(options),
    groups = [];
  const add = (list = [], range, make) => {
    for (const p of list) groups.push({ x: p.x, z: p.z, range: range + (p.r ?? 2), ...make(p) });
  };
  add(plan.flocks, 75, (p) => createFlock(zoo, p, heightAt, random, options.onBurst));
  add(plan.fliers, 400, (p) => createFliers(zoo, p, random));
  add(plan.beasts, 120, (p) => createBeasts(zoo, p, heightAt, random));
  add(plan.lizards, 12, (p) => createLizards(zoo, p, heightAt, random));
  add(plan.dragonflies, 18, (p) => createDragonflies(zoo, p, heightAt, random));
  if (plan.flies?.length) zoo.object.add(createFlies(plan.flies, random));
  let begun = false;
  return {
    object: zoo.object,
    animals: zoo.animals,
    beasts: groups.flatMap((group) => group.beasts ?? []),
    update(camera, dt, visitor) {
      const eye = camera.position;
      // everybody moves once at the start, so that nobody stands in the pose of the model
      for (const g of groups) if (!begun || Math.hypot(g.x - eye.x, g.z - eye.z) < g.range) g.update(dt, eye, !!visitor?.flying);
      begun = true;
      zoo.draw(camera);
    },
  };
}
