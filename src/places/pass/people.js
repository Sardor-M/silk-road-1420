import { CARVING, FOLD, HEARTH, LOOKOUT, PASTURE, REST, TOLL } from './sites.js';

const { sin, cos } = Math,
  before = (d, aside) => ({
    x: CARVING.x + sin(CARVING.heading) * d + cos(CARVING.heading) * aside,
    z: CARVING.z + cos(CARVING.heading) * d - sin(CARVING.heading) * aside,
  });

/** People to talk to; things.js knows them by their id. */
export const CAST = [
  { kind: 'guard', id: 'guard', x: TOLL.x + 2.5, z: TOLL.z + 1.5, heading: 0.9, clip: 'guard', face: 'steppe' },
  {
    kind: 'worker',
    id: 'carver',
    ...before(0.52, -0.4),
    y: 0.41,
    heading: CARVING.heading + Math.PI,
    clip: 'hammer',
    outfit: 'worker',
    face: 'tajik',
  },
  {
    kind: 'talk',
    id: 'shepherd',
    x: PASTURE.x,
    z: PASTURE.z,
    heading: -1.9,
    clip: 'lean_staff',
    outfit: 'chapan',
    face: 'elder',
  },
  { kind: 'sit', id: 'trader', x: REST.x + 0.25, z: REST.z - 1.35, heading: -0.1, clip: 'sit_talk', face: 'persian' },
  {
    kind: 'scholar',
    id: 'student',
    x: LOOKOUT.x - 1.1,
    z: LOOKOUT.z - 0.95,
    heading: 2.9,
    clip: 'stand_clasped',
    outfit: 'scholar',
    face: 'tajik',
  },
];

/** Others at work, and travellers who rest at the spring. */
export const SPOTS = [
  { kind: 'scholar', x: TOLL.x + 0.1, z: TOLL.z - 1.45, heading: 0.5, clip: 'stand_clasped', face: 'elder_turkic' },
  { kind: 'sit', x: FOLD.x - 5.4, z: FOLD.z - 1.2, heading: -2.2, clip: 'sit', outfit: 'chapan', face: 'turkic' },
  { kind: 'sit', x: REST.x + 1.15, z: REST.z + 1.1, heading: -2.3, clip: 'sit', face: 'indian' },
  { kind: 'sit', x: HEARTH.x + 0.95, z: HEARTH.z + 0.5, heading: -2.1, clip: 'sit_talk', face: 'tajik' },
  { kind: 'sit', x: HEARTH.x - 0.7, z: HEARTH.z + 1, heading: 2.5, clip: 'sit', outfit: 'worker', face: 'turkic' },
  { kind: 'stand', x: 55.2, z: -251.6, heading: 0.9, clip: 'lean_staff', outfit: 'chapan', face: 'persian' },
  { kind: 'talk', x: 63.6, z: -243.4, heading: 0.7 },
  { kind: 'talk', x: 64.5, z: -242.4, heading: -2.4 },
  { kind: 'stand', x: 60.6, z: -260.4, heading: -1.6 },
];

const LINES = [
  [
    [66, -246],
    [61.5, -243],
    [58.5, -238],
    [58, -250],
    [57, -266],
    [51, -292],
    [38.5, -323],
    [26, -353],
    [12, -383],
    [5, -412],
  ],
  [
    [64, -238],
    [59, -232],
    [52, -223.5],
    [44, -217],
    [30, -214],
  ],
];
export const PATHS = LINES.map((line) => line.map(([x, z]) => ({ x, z })));
