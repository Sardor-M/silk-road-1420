import { LAYOUT } from '../../layout.js';

const { ferry: F, farLanding: far } = LAYOUT,
  PI = Math.PI;
/** Two men hauling a net through the second side channel. */
export const FISHERS = [
  [-88.5, -116.2],
  [-84.4, -120.6],
];

/** The ferry's own men: two haul on the rope, one stands at the stern. life/crew.js moves them. */
export const CREW = [
  { x: F.north + 2.4, id: 'hauler 1' },
  { x: F.north - 1.2, id: 'hauler 2' },
  { x: F.north + 4.75, id: 'ferryman', face: 'elder_turkic' },
].map((man) => ({ kind: 'worker', pose: 'haul', outfit: 'worker', y: F.deck, z: F.z + 1.95, heading: PI / 2, ...man }));

/** Those a visitor can talk to. */
export const SPEAKERS = [
  { id: 'cutter', kind: 'worker', clip: 'stand_clasped', outfit: 'worker', face: 'turkic', x: 0.3, z: -16.6, heading: 1.0 },
  { id: 'fisher', kind: 'worker', pose: 'haul', outfit: 'worker', face: 'elder', x: -140.6, z: -98.2, heading: PI },
  { id: 'trader', kind: 'wait', clip: 'stand_clasped', outfit: 'merchant', face: 'persian', x: -161.4, z: -78.3, heading: -1.6 },
];

const at = (kind, x, z, heading, more = {}) => ({ kind, x, z, heading, ...more });
const HAUL = { pose: 'haul' };

/** Who else is here. Everybody by the water has a reason to be: waiting, mending, fishing. */
export const SPOTS = [
  // bread from the ovens
  at('worker', -125.0, -96.3, PI, HAUL),
  at('buyer', -126.7, -95.9, 2.9),
  at('buyer', -123.7, -95.8, -2.6),
  at('worker', -136.3, -85.9, 0, HAUL),
  at('buyer', -134.7, -86.5, -0.3),
  // in talk
  at('talk', -154.0, -91.6, 0.9),
  at('talk', -153.0, -90.8, -2.2),
  at('talk', -154.2, -90.2, 2.2),
  at('talk', -128.6, -87.0, 1.2),
  at('talk', -127.5, -86.7, -1.9),
  at('talk', -165.6, -84.6, 0.3),
  at('talk', -165.2, -83.5, -2.9),
  // on the mats
  at('sit', -120.7, -98.9, 0.2),
  at('sit', -119.9, -99.0, -0.2),
  at('sit', -148.3, -83.7, 2.9),
  at('sit', -147.4, -83.4, -2.8),
  at('sit', -134.6, -98.6, 0.1),
  at('sit', -151.6, -95.6, 0.6),
  // beside their loads
  at('wait', -148.2, -94.6, 0.5),
  at('wait', -144.8, -79.6, 2.2),
  at('wait', -115.6, -99.4, 0.4),
  at('worker', -158.5, -80.2, -1.6, { pose: 'carry' }),
  // at a net, and at the upturned boat
  at('worker', -111.8, -87.8, 0.3, HAUL),
  at('worker', -143.0, -86.1, 0.4, { clip: 'hammer' }),
  ...FISHERS.map(([x, z], i) => at('worker', x, z, [0.5, 1.1][i], HAUL)),
  // the landing place of the far bank, looking out for a boat
  at('wait', far.x + 3.6, far.z + 1.4, 1.5),
  at('talk', far.x - 0.4, far.z - 1.2, 0.5),
  at('talk', far.x + 0.4, far.z - 0.2, -2.6),
  at('sit', far.x - 5.6, far.z - 3.6, 1.2),
  at('worker', far.x + 1.8, far.z + 3.6, 0.3, HAUL),
  // where the ferry lands
  at('wait', -254.8, -86.6, 1.4),
  at('talk', -259.2, -90.4, 0.4),
  at('talk', -258.6, -89.2, -2.6),
  at('sit', -260.0, -107.8, 0.9),
];

export const PATHS = [
  [
    [-105, -93.0],
    [-112, -90.5],
    [-136, -89.0],
    [-156, -83.0],
    [-168, -77.4],
  ],
  [
    [-262, -87],
    [-289, -106.5],
    [-307, -139],
    [-311, -164],
    [-308, -214],
  ],
  [
    [-157, -93.5],
    [-146, -91.5],
    [-134, -94.6],
    [-118, -96.0],
    [-107, -97.5],
  ],
].map((line) => line.map(([x, z]) => ({ x, z })));
