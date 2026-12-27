import { LAYOUT, INN, COURT, GATE, RAMP, BACK } from './layout.js';
import { floorAt, WELL } from './world/plan.js';
import { WORDS } from './words.js';
import { CAST } from './world/cast.js';
import { MOON } from './world/sky/heavens.js';

const within = (x, z, more = 0) => x > INN.south - more && x < INN.north + more && z < GATE.front + more && z > INN.west - more;

/** A caravan inn under the stars: the gate, the courtyard, the roof. */
export default {
  id: 'inn',
  layout: LAYOUT,
  words: WORDS,
  time: 'night',
  scene: 'world',
  sky: {
    // the "sun" of the night is the half moon. The inn's own dome hides the shared one, so zenith and horizon
    // only say how much light falls from the rest of the sky
    night: {
      sun: MOON,
      sunColor: [0.36, 0.64, 1.0],
      sunIntensity: 1.0,
      zenith: [0.009, 0.0135, 0.025],
      horizon: [0.0095, 0.0135, 0.022],
      glow: [0.012, 0.018, 0.03],
      glowPower: 0.1,
      ground: [0.0045, 0.0062, 0.0095],
      cloudAmount: 0,
      fog: [0.0105, 0.0152, 0.0235],
      fogDensity: 0.00055,
    },
  },
  modules: {
    world: () => import('./world/index.js'),
    finds: () => import('./finds.js'),
  },
  nameAt(x, z) {
    if (!within(x, z, 14)) return 'steppe';
    if (z > COURT.east) return 'gate';
    if (z < COURT.west || (x > RAMP.x0 - 1 && z < RAMP.from)) return x < -10 ? 'court' : 'roof';
    return 'court';
  },

  sound: {
    /** 1 in the vaults of the gates, less in the open court, nothing on the steppe and the roof. */
    enclosed(x, z) {
      if (floorAt(x, z) > 2) return 0.1;
      const out = Math.hypot(Math.max(0, Math.abs(x) - INN.north), Math.max(0, z - INN.east, INN.west - z)),
        gate = z > COURT.east ? Math.abs(x) : z < COURT.west ? Math.abs(x - BACK.x) : 99;
      return Math.max(0, 1 - out / 12) * (gate < 4 ? 1 : 0.55);
    },
    crowd: (x, z) => (within(x, z) ? 0.5 : 0),
    hard: (x, z) => floorAt(x, z) !== null || (within(x, z) && (z > COURT.east || z < COURT.west)),
  },

  caravan: {
    resting: [
      { x: -14.8, z: -197.4, heading: 0.5, size: 1.02, coat: 'rust', gear: ['halter', 'cloth'] },
      { x: -18.6, z: -200.6, heading: 1.5, size: 0.96, coat: 'sand', gear: ['halter'] },
      { x: -15.4, z: -202.6, heading: 2.4, size: 1.0, coat: 'dark', gear: ['halter', 'cloth', 'bales'] },
      { x: -18.8, z: -205.6, heading: 1.2, size: 0.92, coat: 'pale', gear: ['halter', 'cloth'] },
      { x: 12.4, z: -212.2, heading: -0.7, size: 1.0, coat: 'sand', gear: ['halter', 'cloth'] },
      { x: 17.2, z: -211.4, heading: -1.6, size: 0.97, coat: 'rust', gear: ['halter', 'cloth', 'bales'] },
      { x: 16.0, z: -216.2, heading: 0.4, size: 1.03, coat: 'pale', gear: ['halter'] },
      { x: 11.6, z: -217.0, heading: 1.1, size: 0.9, coat: 'dark', gear: ['halter', 'cloth'] },
    ],
    around: { x: 0, z: -207, r: 25 },
    // in through the gate, off the way to the ramp and to the back gate, and down beside the others
    travel: {
      road: [
        ...LAYOUT.road.slice(0, 3),
        [0.6, -150],
        [0.7, -172],
        [0.7, -186],
        [0.2, -195],
        [-2.4, -200.5],
        [-7.0, -204.8],
        [-12.6, -208.6],
      ],
    },
  },

  people: { spots: CAST, walkers: 10, keepClear: [WELL, { x: 0, z: -189 }] },
};
