import { LAYOUT } from './layout.js';
import { WORDS } from './words.js';
import { shelteredAt } from './world/build/shelter.js';
import { depthAt } from './world/cistern/plan.js';
import { PEOPLE } from './world/people.js';
import { roadPoint, ROAD_LENGTH } from './world/plan.js';

const { cistern, salt, storm, camp, cairn, windbreak, playable } = LAYOUT;
/** The road as the caravan walks it, on past the exit. */
const ROAD = Array.from({ length: Math.ceil((ROAD_LENGTH + 60) / 4) }, (_, i) => {
  const p = roadPoint(i * 4);
  return [p.x, p.z];
});
const near = (x, z, place, r) => Math.hypot(x - place.x, z - place.z) < r;

/** The Hungry Steppe: open grass and salt flats, a domed cistern, and a wall of dust. */
export default {
  id: 'steppe',
  layout: LAYOUT,
  words: WORDS,
  time: 'day',
  // the sun stands to the left of the road, so that it models the wall of dust from the side; the far plain stays clear
  sky: {
    day: {
      sun: { azimuth: 176, elevation: 33 },
      sunColor: [1.0, 0.86, 0.66],
      sunIntensity: 6.8,
      glowPower: 0.7,
      fogDensity: 0.00026,
    },
  },
  scene: 'world',
  modules: {
    world: () => import('./world/index.js'),
    finds: () => import('./finds.js'),
  },
  nameAt(x, z) {
    if (near(x, z, cistern, 27)) return 'sardoba';
    if (near(x, z, camp, 16)) return 'camp';
    if (near(x, z, cairn, 7)) return 'cairn';
    if (Math.abs(z - salt.z) < salt.rz * 0.85) return 'salt';
    return z < -(storm.gone - 20) ? 'road' : 'steppe';
  },
  sound: {
    enclosed: (x, z) => shelteredAt({ x, y: 0, z }) * (near(x, z, camp, 4) ? 0.35 : 1),
    hard: () => false,
    ground: (x, z) => (depthAt(x, z) !== null ? 'brick' : near(x, z, camp, camp.radius) ? 'carpet' : null),
  },
  people: { walkers: 0, spots: PEOPLE },
  foot: { playable: { ...playable, maxZ: 20 } },
  caravan: {
    resting: [
      { x: 8.5, z: -329.5, heading: 2.5, size: 1.0, coat: 'rust', gear: ['halter', 'cloth'] },
      { x: 14.5, z: -326.0, heading: -2.2, size: 0.95, coat: 'pale', gear: ['halter', 'cloth', 'bales'] },
      { x: 19.0, z: -331.0, heading: 1.2, size: 1.03, coat: 'dark', gear: ['halter'] },
      // in a row across the wind, for those who sit out the storm behind them
      { x: windbreak.x - 3.4, z: windbreak.z - 0.9, heading: 1.45, size: 1.02, coat: 'dark', gear: ['halter', 'cloth'] },
      { x: windbreak.x + 0.1, z: windbreak.z - 1.0, heading: 1.6, size: 0.98, coat: 'sand', gear: ['halter', 'cloth'] },
      { x: windbreak.x + 3.7, z: windbreak.z - 0.8, heading: 1.7, size: 0.95, coat: 'rust', gear: ['halter'] },
    ],
    around: { x: 20, z: -391, r: 72 },
    travel: { road: ROAD },
  },
};
