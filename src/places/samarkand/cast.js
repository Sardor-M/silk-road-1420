import { CELL, COURT, FLOOR, LOOKOUT, PORTAL } from '../../world/madrasa/plan.js';
import { at, bays, ROPE, STORY } from '../../world/bazaar/plan.js';

const fruitShop = bays.find((bay) => bay.id === 'n2');

/** Everybody in Samarkand who has a name or a part to play. y is the floor under them. */
export const CAST = {
  fruitSeller: {
    kind: 'sit',
    trade: 'fruit',
    ...at(fruitShop, -0.75, -0.55),
    y: 0.62,
    heading: fruitShop.heading,
    clip: 'sit_sell',
    face: 'elder',
  },
  ropeDancer: {
    kind: 'dancer',
    x: ROPE.from,
    y: ROPE.high,
    z: ROPE.z,
    heading: Math.PI / 2,
    outfit: 'worker',
    clip: 'walk_hold',
    props: [],
  },
  drummer: {
    kind: 'sit',
    x: (ROPE.from + ROPE.to) / 2 - 0.82,
    z: ROPE.z - 2.5,
    y: 0.05,
    heading: 0,
    outfit: 'seated',
    clip: 'sit_knead',
    props: [],
    face: 'girl',
  },
  piper: { kind: 'sit', x: (ROPE.from + ROPE.to) / 2 + 0.95, z: ROPE.z - 2.6, y: 0.05, heading: -0.2, clip: 'sit_lute' },
  storyteller: { kind: 'teller', ...at(STORY, 0), y: 0.05, heading: STORY.heading, outfit: 'dervish', clip: 'story', face: 'elder_turkic' },
  luteplayer: { kind: 'sit', x: -7.2, z: -1.9, y: FLOOR, heading: 0.75, clip: 'sit_lute', face: 'elder' },
  student: {
    kind: 'sit',
    x: COURT.halfX + CELL.porch + CELL.wall + 2.46,
    z: CELL.z - 0.1,
    y: FLOOR + 0.05,
    heading: -Math.PI / 2,
    clip: 'sit_read',
    face: 'persian',
  },
  stargazer: {
    kind: 'scholar',
    x: LOOKOUT.x - 0.4,
    z: LOOKOUT.z + 2,
    y: PORTAL.top,
    heading: 0.35,
    outfit: 'scholar',
    clip: 'stand_behind',
    face: 'elder',
  },
};
