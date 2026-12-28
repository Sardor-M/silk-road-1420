import { store } from '../ui/dom.js';

const FRESH = {
  money: 0,
  xp: 0,
  done: {},
  cargo: {},
  sold: {},
  haggled: null,
  trip: 0,
  at: null,
  purses: [],
  owned: ['robe.traveller', 'cloth.madder', 'carpet.madder'],
  robe: 'traveller',
  cloth: 'madder',
  carpet: 'madder',
  breath: 0,
  met: false,
  read: false,
  games: {},
};
const EMPTY = { haggled: 'number', at: 'string' }; // what stands where nothing is at first

/** From which experience on you carry a title. */
export const RANKS = [
  { from: 0, name: { en: 'Traveller', uz: 'Yoʻlovchi' } },
  { from: 120, name: { en: 'Courier', uz: 'Chopar' } },
  { from: 320, name: { en: 'Guide', uz: 'Yoʻlboshchi' } },
  { from: 640, name: { en: 'Caravan leader', uz: 'Karvonboshi' } },
  { from: 1100, name: { en: 'Friend of the Registan', uz: 'Registon doʻsti' } },
];

/** What was kept, without anything damaged: a value that is missing or of another kind stays as fresh. */
export function repaired(kept) {
  const kind = (v) => (Array.isArray(v) ? 'list' : typeof v),
    counts = (all, most = Infinity) =>
      Object.fromEntries(Object.entries(all).filter(([, n]) => Number.isInteger(n) && n >= 0 && n <= most)),
    state = structuredClone(FRESH);
  for (const [key, fresh] of Object.entries(FRESH)) {
    const value = kept?.[key] ?? null;
    if (value === null || kind(value) !== (EMPTY[key] ?? kind(fresh))) continue;
    if (typeof value === 'number' && !(Number.isFinite(value) && (value >= 0 || key === 'haggled'))) continue;
    state[key] = value;
  }
  return Object.assign(state, { games: counts(state.games, 3), cargo: counts(state.cargo), sold: counts(state.sold) });
}

/** What the visitor has earned, bought and finished, on all pages of this browser. */
export function createSave() {
  const state = repaired(store.get('game', {}));
  const keep = () => {
    store.set('game', state);
  };
  return {
    state,
    keep,
    earn(money, xp = 0) {
      state.money = Math.max(0, state.money + money);
      state.xp += xp;
      keep();
    },
    finish(id, best = null) {
      const old = state.done[id],
        times = (old?.times ?? 0) + 1;
      state.done[id] = { times, best: best === null ? (old?.best ?? null) : Math.min(best, old?.best ?? Infinity) };
      keep();
    },
    get rank() {
      const i = RANKS.findLastIndex(({ from }) => state.xp >= from),
        next = RANKS[i + 1];
      return { ...RANKS[i], level: i + 1, share: next ? (state.xp - RANKS[i].from) / (next.from - RANKS[i].from) : 1 };
    },
    forget() {
      Object.assign(state, structuredClone(FRESH));
      keep();
    },
  };
}
