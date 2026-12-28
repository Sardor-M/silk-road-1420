import { loop, many, normal, svf } from '../dsp.js';
import { murmur } from '../speech.js';
import * as air from './air.js';
import * as animals from './animals.js';
import * as carpet from './carpet.js';
import { LUTE_NOTES, TONIC, drumBrush, drumLow, drumRim, pitch, pluck } from './instruments.js';
import * as steps from './steps.js';
import * as today from './today.js';
import * as touch from './touch.js';
import * as water from './water.js';
import * as work from './work.js';

/** A crowd at some distance; `dull` is where the walls and the air between swallow the voices. */
function crowd(seed, voices, dull) {
  const lp = svf(),
    hp = svf();
  return normal(loop(murmur(15, seed, voices).map((v) => hp.run(lp.run(v, dull, 0.6).low, 140, 0.7).high)), 0.6);
}

/** The five notes of the present: a major chord with a sixth over its fifth. The upper ones go first on the way back in time. */
const PAD = [73.4, 110, 185, 246.9, 329.6];
const GLASS = [293.7, 440, 587.3];

const shoes = Object.entries(steps.SHOES).map(([name, make], i) => [`step ${name}`, many(6, make, 1000 + 100 * i)]);

/** Every sound by name: a list of variations, each made on demand. */
export const RECIPES = {
  square: many(2, air.square, 1),
  lane: many(2, air.lane, 3),
  highWind: many(2, air.highWind, 5),
  clouds: many(2, air.clouds, 40),
  city: many(1, today.city, 9),
  pad: PAD.map((f, i) => () => today.pad(f, 70 + i)),
  glass: GLASS.map((f) => () => today.glass(f)),
  lute: LUTE_NOTES.map((f, i) => () => pluck(f, 900 + i)),
  drumLow: many(3, drumLow, 970),
  drumRim: many(3, drumRim, 980),
  drumBrush: many(3, drumBrush, 990),

  wind: many(2, air.wind, 3),
  storm: many(2, air.storm, 63),
  flap: many(2, air.flap, 1500),
  leaves: many(1, air.leaves, 1510),
  reeds: many(1, air.reeds, 1511),
  lamp: many(1, air.lamp, 12),
  oven: many(1, air.oven, 11),
  whistle: many(1, air.whistle, 77),
  murmur: [() => crowd(21, 15, 1500), () => crowd(47, 22, 850)],

  ...Object.fromEntries(shoes),
  padSoft: many(5, steps.padSoft, 300),
  padHard: many(4, steps.padHard, 400),
  wade: many(4, water.wade, 650),
  robe: many(5, steps.robe, 1700),
  breathIn: many(3, steps.breathIn, 1750),
  breathOut: many(3, steps.breathOut, 1770),

  pottery: many(3, touch.pottery, 1100),
  metal: many(3, touch.metal, 1120),
  cloth: many(4, touch.cloth, 1140),
  paper: many(3, touch.paper, 1160),
  wood: many(4, touch.wood, 1180),
  grain: many(2, touch.grain, 1200),
  water: many(3, (seed) => water.splash(seed, 0), 1340),
  // a finger on one open string
  strings: [0, 4, 7].map((step, i) => () => pluck(pitch(step), 930 + i)),
  knock: many(2, touch.knock, 1220),
  page: many(3, touch.page, 1240),
  scratch: many(2, touch.scratch, 1260),
  chew: many(3, touch.chew, 1280),
  coins: many(3, touch.coins, 1300),
  clink: many(3, touch.clink, 1320),
  drink: many(2, water.drink, 1380),
  pour: many(2, water.pour, 1400),

  stream: many(1, water.stream, 61),
  river: many(1, water.river, 62),
  simmer: many(1, water.simmer, 1522),
  splash: many(4, (seed) => water.splash(seed), 1360),
  drip: many(5, water.drip, 1420),
  oar: many(3, water.oar, 1440),

  bell: many(3, work.bell, 200),
  smallbell: many(4, work.smallBell, 1600),
  hammer: many(4, work.hammer, 100),
  creak: many(4, work.creak, 500),
  rope: many(3, work.rope, 1580),
  door: many(2, work.door, 1590),
  loom: many(3, work.loom, 1530),
  saw: many(2, work.saw, 1540),
  chop: many(3, work.chop, 1550),
  sweep: many(4, work.sweep, 1560),
  knead: many(3, work.knead, 1570),
  mill: many(1, work.mill, 1523),

  pigeon: many(3, animals.pigeon, 600),
  swallow: many(4, animals.swallow, 700),
  sparrow: many(4, animals.sparrow, 720),
  lark: many(3, animals.lark, 740),
  wings: many(2, animals.wings, 1610),
  dog: many(2, animals.dog, 800),
  crickets: many(2, animals.crickets, 31),
  flies: many(1, animals.flies, 1520),
  bees: many(1, animals.bees, 1521),
  cluck: many(3, animals.cluck, 1620),
  crow: many(2, animals.crow, 1625),
  bleat: many(4, animals.bleat, 1630),
  snort: many(3, animals.snort, 1640),
  hoof: many(4, animals.hoof, 1650),
  camelBreath: many(3, animals.camelBreath, 1800),

  rushing: many(2, carpet.rushing, 1900),
  flutter: many(1, carpet.flutter, 1905),
  rush: many(3, carpet.rush, 1910),
  snap: many(3, carpet.snap, 1920),
  flock: many(2, carpet.flock, 1930),
  drone: [TONIC / 2, pitch(-3)].map((f, i) => () => carpet.drone(f, 1940 + i)),
};

/** What is made beforehand, most needed first. Everything else is made when it is first asked for. */
export const FLIGHT = ['highWind', 'glass', 'pad', 'square', 'lane', 'city', 'lute', 'clouds', 'bell'];
/** Made as soon as somebody takes the carpet. */
export const CARPET = ['rushing', 'flutter', 'highWind', 'snap', 'rush', 'drone', 'flock'];
export const PLACE = [
  'square',
  'lane',
  'wind',
  'murmur',
  'padSoft',
  'padHard',
  'bell',
  'creak',
  ...shoes.map(([name]) => name),
  'robe',
  'cloth',
  'pottery',
  'metal',
  'wood',
  'paper',
  'pigeon',
  'swallow',
  'sparrow',
  'hammer',
  'breathIn',
  'breathOut',
  'camelBreath',
  'lute',
  'drumLow',
  'drumRim',
  'drumBrush',
  'dog',
  'grain',
  'water',
  'strings',
  'wade',
];
