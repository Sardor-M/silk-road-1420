import { ROAD } from '../places/index.js';
import { t } from './words.js';

const SHARE = 0.8; // what a trader pays, as a share of what the same trader asks
const SWAY = 0.12,
  FULL = 0.05; // how far prices move from trip to trip, and by how much each piece you sell lowers them
const BAGS = { first: 8, more: 2 }; // loads the camel carries, and how many more for every title
/** What haggling does to the prices, from the middle of the scale outward. */
export const HAGGLE = [
  { within: 0.12, better: 0.1, says: 'dealGood' },
  { within: 0.38, better: 0.05, says: 'dealFair' },
  { within: 1, better: -0.05, says: 'dealBad' },
];

/** Prices in tanga, in the order of the road from Tashkent to Samarkand. They are guesses; only their order means something. */
export const GOODS = [
  { id: 'silk', name: t('Silk', 'Ipak'), colour: '#a2456b', price: [40, 45, 50, 55, 60, 66] },
  { id: 'porcelain', name: t('Chinese porcelain', 'Xitoy chinnisi'), colour: '#7f9fc9', price: [56, 62, 68, 72, 80, 90] },
  { id: 'paper', name: t('Samarkand paper', 'Samarqand qogʻozi'), colour: '#e0d2ab', price: [50, 45, 40, 34, 28, 22] },
  { id: 'lapis', name: t('Lapis lazuli', 'Lojuvard'), colour: '#2b4aa8', price: [98, 92, 86, 80, 70, 64] },
  { id: 'felt', name: t('Felt', 'Namat'), colour: '#8d8371', price: [30, 24, 15, 22, 27, 34] },
  { id: 'salt', name: t('Salt', 'Tuz'), colour: '#f4f1e8', price: [17, 13, 7, 12, 16, 19] },
  { id: 'fish', name: t('Dried fish', 'Quritilgan baliq'), colour: '#b58a55', price: [18, 9, 16, 22, 24, 26] },
  { id: 'melon', name: t('Dried melon', 'Qovun qoqi'), colour: '#d99a35', price: [9, 13, 17, 20, 21, 18] },
];

/** Where a thing is cheap and where it is dear. */
export const ends = ({ price }) => ({ cheap: ROAD[price.indexOf(Math.min(...price))], dear: ROAD[price.indexOf(Math.max(...price))] });

/** A number from 0 to 1 that stays the same for the same words. */
function lot(words) {
  let n = 2166136261;
  for (const c of words) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  n = Math.imul(n ^ (n >>> 15), 2246822507);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}

/** Buying where a thing is made and selling it further along the road. */
export function createTrade(save, place) {
  const { state } = save,
    here = ROAD.indexOf(place);
  if (state.at !== place) {
    state.at = place;
    state.trip++;
    state.haggled = null;
    for (const key of Object.keys(state.sold)) if ((state.sold[key] = Math.floor(state.sold[key] / 2)) === 0) delete state.sold[key];
    save.keep();
  }
  const held = (id) => state.cargo[id] ?? 0;
  const total = () => Object.values(state.cargo).reduce((sum, n) => sum + n, 0);
  const soldHere = (id) => `${place}.${id}`;
  const worth = ({ id, price }) =>
    price[here] * (1 + (lot(`${id} ${place} ${state.trip}`) * 2 - 1) * SWAY) * Math.max(0.5, 1 - FULL * (state.sold[soldHere(id)] ?? 0));
  const deal = () => state.haggled ?? 0;

  const api = {
    held,
    total,
    get room() {
      return BAGS.first + BAGS.more * (save.rank.level - 1);
    },
    get haggled() {
      return state.haggled;
    },
    asks: (good) => Math.max(1, Math.round(worth(good) * (1 - deal()))),
    pays: (good) => Math.max(1, Math.floor(worth(good) * SHARE * (1 + deal()))),
    buy(good) {
      const price = api.asks(good);
      if (state.money < price || total() >= api.room) return false;
      state.cargo[good.id] = held(good.id) + 1;
      save.earn(-price);
      return true;
    },
    sell(good) {
      if (!held(good.id)) return false;
      const price = api.pays(good);
      state.cargo[good.id]--;
      state.sold[soldHere(good.id)] = (state.sold[soldHere(good.id)] ?? 0) + 1;
      save.earn(price, Math.max(1, Math.round(price * 0.05)));
      return true;
    },
    /** off: how far from the middle the needle stopped, 0 to 1. Once on every visit. */
    haggle(off) {
      const result = HAGGLE.find(({ within }) => off <= within);
      state.haggled = result.better;
      save.keep();
      return result;
    },
  };
  return api;
}
