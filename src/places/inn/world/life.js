import { COURT, GATE, ROOF } from '../layout.js';
import { FORECOURT, GARDEN, HALT, MERCHANTS, ROADSIDE_WELL, TENTS, WALLSIDE, WOOL } from './camps.js';
import { BAYS, CARPETS, CHESS, KITCHEN, MUSIC, OVEN, RUGS, STORY, SUFA, WELL } from './plan.js';

const EDGE = 0.55; // how far in from the edge of a platform people sit
const toward = (x, z, goal) => Math.atan2(goal.x - x, goal.z - z);
const inFrame = ({ x: ox, z: oz, turn }, x, z) => {
  const s = Math.sin(turn),
    c = Math.cos(turn);
  return [ox + x * c + z * s, oz - x * s + z * c];
};

/** Around the fires outside. */
function campers(put) {
  put('sit', 7.1, -14.8, toward(7.1, -14.8, HALT.hearth), { y: 0.02 });

  const { hearth, yurt, fold } = TENTS;
  put('sit', -20.2, -65.2, toward(-20.2, -65.2, hearth), { y: 0.02, outfit: 'chapan' });
  put('sit', -23.1, -65.4, toward(-23.1, -65.4, hearth), { y: 0.02, clip: 'sit_talk', outfit: 'woman' });
  put('worker', -22.2, -62.6, toward(-22.2, -62.6, hearth), { y: 0.02, clip: 'sit_knead', outfit: 'woman' });
  put('talk', -24.9, -70.0, 2.6, { outfit: 'woman', clip: 'stand_clasped' });
  put('talk', -19.3, -62.9, -2.2, { outfit: 'child' });
  put('talk', -18.5, -63.9, -1.4, { outfit: 'child' });
  put('talk', yurt.x - 7.0, -58.9, toward(yurt.x - 7, -58.9, fold), { clip: 'lean_staff', outfit: 'chapan' });

  const { hearth: fire, canopy } = MERCHANTS;
  for (const [x, z, clip] of [
    [8.4, -109, 'sit_talk'],
    [11.2, -108.2],
    [9.9, -105.9],
  ])
    put('sit', x, z, toward(x, z, fire), { y: 0.02, clip });
  const [bookX, bookZ] = inFrame(canopy, 0, -0.75),
    [guestX, guestZ] = inFrame(canopy, -1.0, 0.1);
  put('sit', bookX, bookZ, canopy.turn, { y: 0.04, clip: 'sit_read', outfit: 'merchant' });
  put('sit', guestX, guestZ, canopy.turn + 1.4, { y: 0.04, clip: 'sit_talk', outfit: 'merchant' });
  put('guard', 6.5, -113.5, -1.3, { clip: 'lean_staff' });
  put('worker', 19.4, -106.4, 1.0, { clip: 'heave' });

  const pour = { x: ROADSIDE_WELL.x + 1.4, z: ROADSIDE_WELL.z + 0.9 };
  put('worker', pour.x, pour.z, toward(pour.x, pour.z, ROADSIDE_WELL), { clip: 'pour' });
}

/** The camps nearest to the wall, and the gardener who opens the ditch at night. */
function latecomers(put) {
  const { hearth } = WALLSIDE,
    { hearth: fire } = WOOL;
  put('sit', 33.0, -156.2, toward(33, -156.2, hearth), { y: 0.02, clip: 'sit_talk' });
  put('sit', 35.4, -157.0, toward(35.4, -157, hearth), { y: 0.02 });
  put('sit', 36.2, -154.8, toward(36.2, -154.8, hearth), { y: 0.02, outfit: 'chapan' });
  put('worker', 38.6, -148.6, -2.4, { clip: 'heave' });
  put('talk', 40.4, -146.0, 0.9, { clip: 'lean_staff', outfit: 'chapan' });
  put('sit', -40.0, -106.9, toward(-40, -106.9, fire), { y: 0.02, clip: 'sit_talk' });
  put('sit', -39.0, -104.6, toward(-39, -104.6, fire), { y: 0.02 });
  put('worker', -43.4, -111.2, 2.9, { clip: 'heave' });
  put('talk', GARDEN.ditch + 1.3, GARDEN.gate - 2.4, -1.9, { clip: 'lean_staff', outfit: 'worker' });
}

/** The daughter's family at home in the felt tent; the grandmother herself is in cast.js. */
function atHome(put) {
  const { yurt } = TENTS;
  for (const [x, z, more] of [
    [1.5, 0.75, { outfit: 'woman', clip: 'sit_talk' }],
    [0.95, -1.05, { outfit: 'child' }],
  ]) {
    const [px, pz] = inFrame(yurt, x, z);
    put('sit', px, pz, toward(px, pz, yurt), { y: 0.05, ...more });
  }
}

function beforeTheGate(put) {
  const { hearth, fold } = FORECOURT;
  put('guard', 4.7, GATE.front + 1.3, 0.25);
  put('guard', -4.9, GATE.front + 1.1, -0.3, { clip: 'lean_staff' });
  put('sit', -11.0, -172.6, toward(-11, -172.6, hearth), { y: 0.02, clip: 'sit_talk' });
  put('sit', -9.6, -173.7, toward(-9.6, -173.7, hearth), { y: 0.02 });
  put('talk', (fold.x0 + fold.x1) / 2 + 1, fold.z1 + 1.0, Math.PI, { clip: 'lean_staff', outfit: 'chapan' });
  put('talk', 7.0, -172.2, 0.4);
  put('talk', 7.9, -171.2, 0.4 + Math.PI);
}

/** The storyteller on the platform of the great arch, listeners on the ground in front. */
function story(put) {
  put('scholar', STORY.x, STORY.z, 0, { y: 0.47, clip: 'story' });
  STORY.listeners.forEach(([dx, dz], i) => {
    put('sit', STORY.x + dx, STORY.z + dz, Math.atan2(-dx, -dz) + 0.1 * ((i % 3) - 1), {
      y: 0.02,
      outfit: i % 4 === 2 ? 'child' : undefined,
    });
  });
  put('talk', STORY.x - 4.7, STORY.z + 4.4, 2.35, { clip: 'listen' });
  put('talk', STORY.x + 4.9, STORY.z + 5.6, 3.9, { clip: 'stand_clasped' });
}

function yard(put) {
  for (const { x, z, turn, seats } of RUGS) {
    for (const a of seats) put('sit', x + Math.sin(a + turn) * 1.15, z + Math.cos(a + turn) * 1.3, a + turn + Math.PI, { y: 0.02 });
  }
  MUSIC.seats.forEach((a, i) => {
    put('sit', MUSIC.x + Math.sin(a) * 1.15, MUSIC.z + Math.cos(a) * 1.25, a + Math.PI, {
      y: 0.02,
      clip: i === 0 ? 'sit_lute' : undefined,
    });
  });
  put('talk', MUSIC.x + 2.6, MUSIC.z - 1.3, toward(MUSIC.x + 2.6, MUSIC.z - 1.3, MUSIC), { clip: 'listen' });

  for (const side of [-1, 1]) {
    const [x, z] = inFrame(CHESS, side * 0.78, 0);
    put('sit', x, z, CHESS.turn - (side * Math.PI) / 2, { y: 0.465, clip: 'sit' });
  }
  const [kibitzX, kibitzZ] = inFrame(CHESS, 0.2, -1.25);
  put('talk', kibitzX, kibitzZ, CHESS.turn, { clip: 'stand_behind' });

  // supper is given out, and a price is argued about
  for (const [x, z] of [
    [KITCHEN.x - 2.1, KITCHEN.z + 0.3],
    [KITCHEN.x - 2.7, KITCHEN.z + 1.1],
    [KITCHEN.x - 2.3, KITCHEN.z - 1.0],
  ]) {
    put('buyer', x, z, toward(x, z, KITCHEN), { clip: 'stand' });
  }
  put('talk', CARPETS.x + 2.3, CARPETS.z + 0.6, -0.3, { clip: 'talk_both' });
  put('talk', CARPETS.x + 1.9, CARPETS.z + 1.8, -0.3 + Math.PI, { clip: 'talk_both' });
  put('worker', OVEN.at - 0.2, COURT.east - 0.75, Math.PI, { trade: 'bread', clip: 'talk' });
  put('buyer', WELL.x - 1.6, WELL.z - 0.5, 1.2);
  put('worker', WELL.x + 0.2, WELL.z + 1.75, Math.PI, { clip: 'pour' });
  put('talk', -2.0, -202.6, 0.9);
  put('talk', -1.1, -202.0, 0.9 + Math.PI);
  put('worker', -12.6, -200.9, -1.2, { clip: 'offer' });
  put('worker', 17.0, -206.0, 1.7, { clip: 'heave' });
  put('worker', -4.7, -210.7, -1.9, { clip: 'heave' });
  put('talk', -7.4, -213.1, 0.5, { clip: 'stand_clasped' });
  put('worker', 13.6, -198.6, -1.9, { clip: 'sweep' });
}

/** Guests on the platforms, wherever a lit window gives them light, and one awake among the sleepers. */
function guests(put) {
  const sit = (x, z, heading, i) => put('sit', x, z, heading, { y: SUFA, clip: i % 3 === 1 ? 'sit_read' : undefined });
  const lit = (row) => row.map((bay, i) => [bay.at, i, bay.what]).filter(([, , what]) => what === 'window');
  for (const [at, i] of lit(BAYS.south)) {
    sit(COURT.south - EDGE, at - 0.6, Math.PI / 2 - 0.5, i);
    sit(COURT.south - EDGE - 0.2, at + 0.7, Math.PI / 2 + 0.6, i + 1);
  }
  for (const [at, i] of lit(BAYS.east)) {
    sit(at - 0.7, COURT.east + EDGE, Math.PI - 0.5, i);
    if (i % 2) sit(at + 0.6, COURT.east + EDGE + 0.3, Math.PI + 0.5, i + 1);
  }
  for (const [at, i] of lit(BAYS.west)) sit(at + 0.5, COURT.west - EDGE, -0.3, i);
  const dormitory = BAYS.south.find((bay) => bay.what === 'dormitory').at;
  put('sit', COURT.south - 4.85, dormitory + 1.42, 2.3, { y: SUFA + 0.08, clip: 'sit_read' });
  // those who came up to look at the stars
  put('sit', -5.4, ROOF.west + 0.95, 0.15, { y: 0.02 });
  put('talk', 14.6, ROOF.west + 0.75, 0.3, { clip: 'stand_behind' });
}

/** Where people stand and sit. y is the height above the ground at that point. */
export function makeSpots() {
  const spots = [];
  const put = (kind, x, z, heading, more = {}) => {
    const spot = { kind, x, z, heading, y: 0, ...more };
    for (const key of ['clip', 'outfit']) if (!spot[key]) delete spot[key];
    spots.push(spot);
  };
  for (const group of [campers, latecomers, atHome, beforeTheGate, story, yard, guests]) group(put);
  return spots;
}

/** Lines walkers can follow without crossing a camel, a rug or a fire. */
export function makePaths() {
  const lines = [
    [
      [-2.2, -199],
      [-2.6, -210],
      [-5.6, -219.6],
      [-13.4, -226.6],
    ],
    [
      [3.2, -197.8],
      [10, -199.4],
      [18.5, -199.6],
    ],
    [
      [4.6, -200],
      [3.2, -209],
      [0.4, -218],
      [-4.6, -225],
    ],
    [
      [-3.6, -196.6],
      [-3.9, -200.6],
      [-8.6, -204.4],
      [-17.8, -207.4],
    ],
    [
      [-17.8, -69.4],
      [-18.6, -58.6],
      [-29.4, -60.6],
    ],
    [
      [12.8, -104.2],
      [7.0, -111.4],
      [7.4, -118.6],
    ],
    [
      [29.4, -156.4],
      [24, -163.4],
      [16.4, -164.6],
      [8.6, -168.2],
    ],
    [
      [3.6, -164],
      [4.6, -174],
      [13, -171.6],
    ],
  ];
  return lines.map((line) => line.map(([x, z]) => ({ x, z })));
}
