import { LAYOUT } from './layout.js';
import { WORDS } from './words.js';
import { aboard } from './world/ferry/hold.js';
import { CREW, SPEAKERS } from './world/landing/people.js';
import { height, isNorth, reedEdge, waterNear } from './world/plan.js';

const { ferry, ford, landing, caravan } = LAYOUT;
const onDeck = (x, z) => aboard(x, z, ferry.ramp) && height(x, z) < 0.05;

/** The Syr Darya at sunrise, in autumn when the water is low: reed beds, shallows, the ferry and the ford. */
export default {
  id: 'river',
  layout: LAYOUT,
  words: WORDS,
  time: 'dawn',
  scene: 'world',
  modules: {
    world: () => import('./world/index.js'),
    finds: () => import('./finds.js'),
  },
  // late October: the sun comes up south of east, over the river
  sky: {
    dawn: {
      sun: { azimuth: 112, elevation: 6.5 },
      sunColor: [1.0, 0.68, 0.4],
      sunIntensity: 6.6,
      zenith: [0.07, 0.2, 0.47],
      horizon: [0.43, 0.435, 0.39],
      glow: [1.0, 0.58, 0.24],
      glowPower: 1.7,
      cloud: [1.0, 0.91, 0.78],
      cloudAmount: 0.5,
      fog: [0.43, 0.4, 0.36],
      fogDensity: 0.0014,
      skyIntensity: 0.6,
      exposure: 0.88,
    },
  },

  nameAt(x, z) {
    if (!isNorth(x, z)) return 'farBank';
    if (Math.abs(z - ferry.z) < 4 && x < -172) return 'ferry';
    if (Math.abs(z - ford.z) < 12 && x < -128) return 'ford';
    if (Math.hypot(x - landing.x, z - landing.z) < 34) return 'landing';
    return x > reedEdge(z) - 2 ? 'reeds' : 'shallows';
  },

  sound: {
    enclosed: () => 0,
    hard: onDeck,
    wet: (x, z) => height(x, z) < -0.04 && !onDeck(x, z),
    water: waterNear,
    birds: 1,
  },

  caravan: {
    // laden camels waiting for the ferry
    resting: [
      { x: -143.6, z: -76.8, heading: -2.3, size: 1.0, coat: 'rust', gear: ['halter', 'cloth', 'bales'] },
      { x: -149.4, z: -75.8, heading: 2.6, size: 0.95, coat: 'pale', gear: ['halter', 'cloth'] },
      { x: -155.6, z: -75.6, heading: -2.6, size: 1.04, coat: 'dark', gear: ['halter', 'cloth', 'bales'] },
    ],
    around: { x: -149.5, z: -76, r: 9 },
    travel: { road: caravan },
  },

  people: { walkers: 9, spots: [...CREW, ...SPEAKERS] },
};
