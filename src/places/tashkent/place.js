import { LAYOUT, LANE, MARKET, SQUARE, GATE, toLine } from './layout.js';
import { WORDS } from './words.js';
import { WAITING } from './world/loads.js';
import { FAREWELLS } from './world/life.js';
import { CAST_SPOTS } from './people.js';

const { x0, x1, yard } = MARKET;

/** The start: mud-brick lanes and the covered market where the caravan is loading, then out through the city gate. */
export default {
  id: 'tashkent',
  layout: LAYOUT,
  words: WORDS,
  time: 'day',
  scene: 'world',
  modules: {
    world: () => import('./world/index.js'),
    finds: () => import('./finds.js'),
  },
  /** About ten in the morning in September: high enough to clear the roofs, low enough for long slanting beams. */
  sky: {
    day: {
      sun: { azimuth: 140, elevation: 41 },
      sunColor: [1, 0.84, 0.6],
      sunIntensity: 12,
      exposure: 0.62,
      skyIntensity: 0.72,
      zenith: [0.06, 0.24, 0.8],
      horizon: [0.56, 0.74, 0.98],
      cloudAmount: 0.3,
      fog: [0.56, 0.62, 0.68],
      fogDensity: 0.0005,
    },
  },

  nameAt(x, z) {
    if (x < GATE.x - GATE.deep) return 'road';
    if (x < GATE.x + 3 && Math.abs(z - GATE.z) < 5) return 'gate';
    if (x < x0) return 'square';
    if (x < x1 && Math.abs(z) < 13) return 'market';
    return toLine(x, z, LANE.points) < 30 && x < 196 ? 'lane' : 'tashkent';
  },

  sound: {
    /** 1 under the reed roof, a little in the lane, 0 in the open. */
    enclosed(x, z) {
      const out = Math.hypot(Math.max(0, x0 - x, x - x1), Math.max(0, Math.abs(z) - 5));
      return Math.max(
        0,
        1 - out / 18,
        x > x1 ? 0.3 : 0,
        Math.abs(x - GATE.x + GATE.deep / 2) < GATE.deep / 2 && Math.abs(z - GATE.z) < 3 ? 0.8 : 0,
      );
    },
    crowd: (x) => (x > SQUARE.x0 && x < x1 + 6 ? 1 : x < SQUARE.x0 - 12 ? 0.08 : 0.3),
    hard: () => false,
  },

  caravan: {
    resting: [
      { x: yard.x1 - 4.6, z: -8.1, heading: 2.5, size: 1.0, coat: 'sand', gear: ['halter', 'cloth', 'bales'] },
      { x: yard.x0 + 4.0, z: -7.2, heading: 0.7, size: 1.04, coat: 'dark', gear: ['halter', 'cloth'] },
      { x: 36.5, z: 20.5, heading: -2.2, size: 0.95, coat: 'pale', gear: ['halter', 'cloth', 'bales'] },
      ...WAITING,
    ],
    around: { x: 55, z: 0, r: 58 }, // one sphere round all of them, or they vanish when the yard is out of view
    travel: { road: LAYOUT.caravan },
  },
  people: { walkers: 22, keepClear: [], spots: [...CAST_SPOTS, ...FAREWELLS] },
};
