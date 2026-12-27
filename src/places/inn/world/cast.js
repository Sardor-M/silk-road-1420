import { COURT } from '../layout.js';
import { FORECOURT, TENTS } from './camps.js';
import { BAYS, KITCHEN, STAR_BED, SUFA } from './plan.js';

const inYurt = (x, z) => {
  const { x: ox, z: oz, turn } = TENTS.yurt,
    s = Math.sin(turn),
    c = Math.cos(turn);
  return { x: ox + x * c + z * s, z: oz - x * s + z * c };
};
const gemRoom = BAYS.east.find((b) => b.what === 'merchant').at;

/** Those who have a part to play. They stay when the crowd is thinned on weak machines. */
export const CAST = [
  {
    id: 'inn-driver',
    kind: 'sit',
    x: 9.6,
    z: -14.2,
    heading: -1.05,
    y: 0.02,
    clip: 'sit_talk',
    outfit: 'chapan',
    face: 'turkic',
  },
  {
    id: 'inn-grandmother',
    kind: 'sit',
    ...inYurt(-1.45, 0.3),
    heading: TENTS.yurt.turn + 1.35,
    y: 0.06,
    clip: 'sit',
    outfit: 'woman',
    face: 'woman_old',
  },
  {
    id: 'inn-seller',
    kind: 'seller',
    x: FORECOURT.seller.x,
    z: FORECOURT.seller.z,
    heading: 0,
    y: 0.02,
    clip: 'sit_sell',
    trade: 'fruit',
    outfit: 'worker',
    face: 'tajik',
  },
  {
    id: 'inn-cook',
    kind: 'worker',
    x: KITCHEN.x - 0.5,
    z: KITCHEN.z - 1.25,
    heading: 0.35,
    clip: 'offer',
    outfit: 'worker',
    face: 'persian',
  },
  {
    id: 'inn-gems',
    kind: 'seller',
    x: gemRoom - 0.15,
    z: COURT.east + 5.05,
    heading: Math.PI,
    y: SUFA + 0.09,
    clip: 'sit_sell',
    outfit: 'merchant',
    face: 'indian',
  },
  {
    id: 'inn-stars',
    kind: 'scholar',
    x: STAR_BED.x - 2.9,
    z: STAR_BED.z + 0.1,
    heading: 1.5,
    clip: 'stand_behind',
    outfit: 'scholar',
    face: 'persian',
  },
  {
    id: 'inn-boy',
    kind: 'talk',
    x: KITCHEN.x + 4.1,
    z: KITCHEN.z + 0.4,
    heading: -1.9,
    clip: 'stand_clasped',
    outfit: 'child',
    face: 'child',
  },
];
export const castAt = (id) => CAST.find((one) => one.id === id);
