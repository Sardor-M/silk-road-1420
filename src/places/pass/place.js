import { LAYOUT } from './layout.js';
import { CAST } from './people.js';
import { WORDS } from './words.js';
import { nearby } from './world/nearby.js';

const { gate, spring } = LAYOUT;

/** The gorge near Jizzakh: a brook, cliffs, and the first far view of the green valley. */
export default {
  id: 'pass',
  layout: LAYOUT,
  words: WORDS,
  time: 'dawn',
  scene: 'world',
  modules: {
    world: () => import('./world/index.js'),
    finds: () => import('./finds.js'),
  },
  // the sun stands in line with the gate: see tools/pass/plan.py
  sky: { dawn: { sun: { azimuth: 65, elevation: 9 } } },

  nameAt(x, z) {
    if (z > -100) return 'foothills';
    if (z < -372) return 'valley';
    if (Math.hypot(x - gate.x, z - gate.z) < 24) return 'gate';
    if (Math.hypot(x - spring.x, z - spring.z) < 26) return 'spring';
    return 'pass';
  },

  sound: {
    water: (x, z) => nearby.water(x, z),
    wet: (x, z) => nearby.wet(x, z),
    hard: (x, z) => nearby.hard(x, z),
    enclosed: (x, z) => nearby.enclosed(x, z),
    birds: 0.55,
  },

  caravan: {
    // another caravan rests at the spring
    resting: [
      { x: 63.6, z: -249.6, heading: -0.7, size: 1.0, coat: 'dark', gear: ['halter', 'cloth', 'bales'] },
      { x: 61.4, z: -255.0, heading: -2.3, size: 0.95, coat: 'pale', gear: ['halter', 'cloth'] },
      { x: 65.4, z: -254.4, heading: 2.6, size: 1.03, coat: 'rust', gear: ['halter'] },
    ],
    around: { x: 63.5, z: -253, r: 7 },
    travel: { road: LAYOUT.road },
  },

  people: { walkers: 5, spots: CAST },
};
