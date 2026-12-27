import { BAKERY, MARKET, SILK, inYard } from './layout.js';
import { COOKPOT } from './world/cook.js';
import { CRAFTS } from './world/crafts.js';
import { shops } from './world/shops.js';
import { BASIN } from './world/reeling.js';
import { HALL } from './world/silkhall.js';
import { STALLS } from './world/stalls.js';

/** The shop whose owner talks to visitors. */
export const SILK_SHOP = shops.find((b) => b.trade === 'silk' && b.side < 0);

const at = (frame, right, out, turn = 0) => ({ ...inYard(frame, right, out), heading: frame.heading + turn });

/** Everybody with a part of their own. */
export const CAST = {
  baker: { kind: 'sit', ...at(BAKERY, -1.75, -5.45, 0.45), y: 0.04, clip: 'sit_knead', outfit: 'woman', face: 'woman_old' },
  silkSeller: {
    kind: 'sit',
    ...at(SILK_SHOP, 0.6, -0.35),
    y: MARKET.floor,
    trade: 'silk',
    clip: 'sit_sell',
    outfit: 'seated',
    face: 'persian',
  },
  master: { kind: 'talk', x: 17.4, z: -6.5, heading: 0.35, clip: 'lean_staff', outfit: 'chapan', face: 'elder_turkic' },
  reeler: {
    kind: 'sit',
    ...at(SILK, BASIN.x, BASIN.z - 0.92),
    y: HALL.floor + 0.09,
    clip: 'sit_talk',
    outfit: 'woman',
    face: 'woman_turkic',
  },
  melonSeller: { kind: 'seller', ...at(STALLS.melons, -2.75, 0.7), clip: 'talk_both', outfit: 'merchant', face: 'turkic' },
  smith: { kind: 'worker', ...at(CRAFTS.smith, 0.4, -0.72), clip: 'hammer', outfit: 'worker', face: 'steppe', props: ['mallet'] },
  cook: { kind: 'seller', ...at(CRAFTS.cook, COOKPOT.right + 0.45, -1.2), clip: 'offer', outfit: 'worker', face: 'tajik' },
  wheelwright: {
    kind: 'worker',
    ...at(CRAFTS.wheelwright, -0.2, -1.2),
    clip: 'hammer',
    outfit: 'worker',
    face: 'elder',
    props: ['mallet'],
  },
};
export const CAST_SPOTS = Object.entries(CAST).map(([id, spot]) => ({ ...spot, id }));
