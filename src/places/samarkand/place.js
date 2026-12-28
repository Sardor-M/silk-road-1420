import { LAYOUT } from '../../world/layout.js';
import { makeCrowd } from '../../world/bazaar/life/crowd.js';
import { CAST } from './cast.js';

const { street, khanaqah, caravanserai, madrasa } = LAYOUT;
const inside = (v, middle, size, more = 0) => Math.abs(v - middle) < size / 2 + more;

/** Students and teachers in front of the madrasa: x, z, heading. */
const STUDENTS = [
  [-6.2, 9.6, 0.7],
  [-5, 10.2, -2],
  [-6.4, 10.9, 2.2],
  [7.4, 10, -0.9],
  [6.4, 10.9, 2.3],
  [-15.5, 10.2, 0.3],
  [16.8, 11.4, -0.5],
  [3.2, 12.8, 0.2],
];

/** Journey's end: from the bazaar street onto the Registan, 1420. */
export default {
  id: 'samarkand',
  layout: LAYOUT,
  time: 'day',
  sky: {
    // the madrasa faces east, so only the morning sun brings out its blue
    day: {
      sun: { azimuth: 143, elevation: 38 },
      sunColor: [1, 0.88, 0.7],
      sunIntensity: 7,
      zenith: [0.07, 0.23, 0.66],
      horizon: [0.56, 0.68, 0.8],
      cloudAmount: 0.44,
      skyIntensity: 0.85,
      exposure: 0.62,
      fog: [0.56, 0.6, 0.63],
      fogDensity: 0.0004,
    },
  },
  scene: 'bazaar',
  modules: {
    tiles: () => import('../../world/tiles/index.js'),
    landscape: () => import('./landscape.js'),
    madrasa: () => import('../../world/madrasa/index.js'),
    bazaar: () => import('../../world/bazaar/index.js'),
    ropewalk: () => import('./ropewalk.js'),
    ending: () => import('./ending.js'),
    finds: () => import('./finds.js'),
  },

  nameAt(x, z) {
    if (z > street.endZ && Math.abs(x - street.x) < street.width) return 'street';
    if (z < 13 && Math.abs(x) < madrasa.portal.width) return 'madrasa';
    if (z > khanaqah.z - khanaqah.depth / 2 - 12 && inside(x, khanaqah.x, khanaqah.width)) return 'khanaqah';
    if (x > caravanserai.x - caravanserai.width / 2 - 13 && inside(z, caravanserai.z, caravanserai.depth)) return 'caravanserai';
    return 'registan';
  },

  /** On foot you may go into the madrasa too. */
  foot: { playable: { ...LAYOUT.playable, minZ: -62 } },

  sound: {
    /** 1 inside the street, fading to 0 over the square. */
    enclosed(x, z) {
      const side = Math.max(0, Math.abs(x - street.x) - street.width / 2),
        along = Math.max(0, street.endZ - z);
      return Math.max(0, 1 - Math.hypot(side, along) / 26);
    },
    crowd: () => 1,
    /** Brick paving in front of the madrasa. */
    hard: (x, z) => z < 1.4 && Math.abs(x) < madrasa.width / 2 + 2,
  },

  caravan: {
    // unloading near the caravanserai
    resting: [
      { x: 47.5, z: 75.5, heading: 2.3, size: 1.0, coat: 'rust', gear: ['halter', 'cloth', 'bales'] },
      { x: 54.0, z: 78.5, heading: -2.5, size: 0.94, coat: 'pale', gear: ['halter', 'cloth'] },
      { x: 46.5, z: 83.0, heading: 0.9, size: 1.04, coat: 'dark', gear: ['halter'] },
      { x: 53.5, z: 86.5, heading: -1.3, size: 0.9, coat: 'sand', gear: ['halter', 'cloth', 'bales'] },
    ],
    around: { x: 50, z: 81, r: 9 },
    loop: { x: 50, z: 47, rx: 5.5, rz: 17 },
  },

  people: {
    spots: [
      ...Object.entries(CAST).map(([id, spot]) => ({ id, ...spot })),
      ...STUDENTS.map(([x, z, heading]) => ({ kind: 'scholar', x, z, heading })),
      ...makeCrowd(),
    ],
    walkers: 42,
    // lantern stands: the madrasa's on the square, and the four at the corners of the bridge
    keepClear: [
      ...[-30, -22, -14, 14, 22, 30].map((x) => ({ x, z: 7 })),
      ...[50.15, 55.85].flatMap((z) => [
        { x: 58, z },
        { x: 61.9, z },
      ]),
    ],
  },
};
