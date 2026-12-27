import { BEAM, FOLD, PASTURE, TOLL } from '../sites.js';

/** Sheep in the basin, goats on the slope behind the toll, their dogs, and a donkey waiting for its load. */
export async function createHerds(nature, { heightAt, road, brookAt }, { sheep }) {
  const onSlope = (x, z) => road(x, z) > 9 && brookAt(x, z) > 1.2 && x < 25.5 && z > -58;
  const onMeadow = (x, z) => road(x, z) > 5 && brookAt(x, z) > 0.5 && Math.hypot(x - FOLD.x, z - FOLD.z) > FOLD.r + 1;
  const animals = await nature.animals({
    heightAt,
    beasts: [
      { kind: 'goat', x: PASTURE.x - 1.7, z: PASTURE.z + 0.9, r: 0.2, count: 1, heading: 1.1, doing: 'lie' },
      { kind: 'goat', x: PASTURE.x + 2.5, z: PASTURE.z + 3, r: 7, count: 7, free: onSlope },
      { kind: 'dog', x: PASTURE.x - 0.6, z: PASTURE.z - 1.6, r: 0.3, count: 1, heading: -1.7, doing: 'sit' },
      { kind: 'sheep', x: sheep.x, z: sheep.z, r: 6, count: 11, free: onMeadow },
      { kind: 'dog', x: FOLD.x - 6.6, z: FOLD.z - 0.2, r: 0.3, count: 1, heading: -2, doing: 'lie' },
      { kind: 'donkey', x: TOLL.x + 1.3, z: TOLL.z - 5.2, r: 0.2, count: 1, heading: 0.6, doing: 'stand' },
    ],
    flocks: [{ kind: 'sparrow', x: BEAM.x + 1.6, z: BEAM.z - 6.5, r: 1.6, count: 6 }],
    fliers: [{ kind: 'swallow', x: -14, y: 17, z: -250, r: 20, count: 7 }],
    lizards: [
      { x: -21.5, z: -249, r: 1.5, count: 2 },
      { x: -18.4, z: -404.5, r: 1, count: 2 },
    ],
  });
  return { object: animals.object, tame: animals.beasts[0].animal };
}
