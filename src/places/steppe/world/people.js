import { LAYOUT } from '../layout.js';
import { YARD } from './camp/yard.js';

const { cistern: C, camp, windbreak: W } = LAYOUT;
/** A point of the camp, whose door looks along -X, and a heading there: 0 looks out of the door. */
const inCamp = (x, z, turn = 0) => ({ x: camp.x - z, z: camp.z + x, heading: camp.heading + turn });

/** The family, the keeper of the water, and a camel driver; those with an id can be talked to. */
export const PEOPLE = [
  {
    id: 'grandmother',
    kind: 'sit',
    clip: 'sit_knead',
    outfit: 'seated',
    face: 'woman_old',
    ...inCamp(YARD.loom[0] - 0.15, YARD.loom[2] - 1.75, 0.1),
  },
  { id: 'host', kind: 'sit', clip: 'sit_talk', outfit: 'seated', face: 'elder_turkic', y: 0.06, ...inCamp(0.72, -1.42, -0.25) },
  {
    kind: 'rest',
    clip: 'stand',
    outfit: 'child',
    face: 'girl',
    ...inCamp(YARD.pen[0] + 1.25, YARD.pen[2] - 0.5, -1.7),
  },
  {
    kind: 'rest',
    clip: 'lean_staff',
    outfit: 'chapan',
    face: 'steppe',
    x: camp.x + 3,
    z: camp.z - 8.5,
    heading: 2.9,
  },
  { kind: 'rest', clip: 'lean_staff', outfit: 'chapan', face: 'tajik', x: C.x - 16.6, z: C.z - 1.9, heading: -1.9 },
  { id: 'driver', kind: 'sit', clip: 'sit', outfit: 'seated', face: 'turkic', x: W.x + 0.9, z: W.z + 1.7, heading: 3.0 },
];

/** Travellers at the cistern, and those who sit out the storm behind their camels. */
export const SPOTS = [
  { kind: 'talk', x: C.x - 17.8, z: C.z + 4.4, heading: 0.4 },
  { kind: 'talk', x: C.x - 17.2, z: C.z + 5.6, heading: 3.5 },
  { kind: 'sit', x: C.x - 7.2, z: C.z + 5.0, heading: -1.2 },
  { kind: 'sit', x: C.x - 8.6, z: C.z + 5.9, heading: 2.6 },
  { kind: 'worker', pose: 'carry', x: C.x - 13.5, z: C.z + 9.4, heading: 0.2 },
  { kind: 'sit', x: W.x - 0.55, z: W.z + 1.5, heading: 2.8 },
];
