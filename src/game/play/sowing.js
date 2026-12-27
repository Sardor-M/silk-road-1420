/**
 * The rules of nine pebbles (toʻqqiz qumaloq, togyzqumalaq). Pits 0-8 belong to player 0 and 9-17 to player 1, in the order of
 * sowing. home: pebbles won. house: the pit on the other side that each player has made their own (tuzdik), or -1.
 */
export const PITS = 9,
  EACH = 9;

export const fresh = () => ({ pits: Array(PITS * 2).fill(EACH), home: [0, 0], house: [-1, -1], turn: 0 });
export const copy = ({ pits, home, house, turn }) => ({ pits: pits.slice(), home: home.slice(), house: house.slice(), turn });
export const sideOf = (pit) => (pit < PITS ? 0 : 1);

export function moves({ pits, house, turn }) {
  const out = [];
  for (let pit = turn * PITS; pit < (turn + 1) * PITS; pit++) if (pits[pit] && house[1 - turn] !== pit) out.push(pit);
  return out;
}

/** Where the pebbles of a pit fall, one after the other. The first stays in its pit unless it is alone. */
export function path({ pits }, pit) {
  const n = pits[pit];
  return Array.from({ length: n }, (_, i) => (n === 1 ? pit + 1 : pit + i) % (PITS * 2));
}

/** Plays a pit and tells what happened: { last, takes, made }. */
export function play(state, pit) {
  const { pits, home, house, turn } = state,
    way = path(state, pit),
    last = way.at(-1);
  pits[pit] = 0;
  for (const to of way) {
    const owner = house.indexOf(to);
    if (owner >= 0) home[owner]++;
    else pits[to]++;
  }
  let takes = 0,
    made = false;
  if (sideOf(last) !== turn && !house.includes(last)) {
    const n = pits[last],
      place = last % PITS;
    if (n % 2 === 0) takes = n;
    // one tuzdik each, never the ninth pit, and never opposite number to the other's
    else if (n === 3 && house[turn] < 0 && place !== PITS - 1 && (house[1 - turn] < 0 || house[1 - turn] % PITS !== place)) {
      house[turn] = last;
      takes = 3;
      made = true;
    }
    if (takes) {
      home[turn] += takes;
      pits[last] = 0;
    }
  }
  state.turn = 1 - turn;
  return { last, takes, made };
}

/** Whoever cannot move leaves the rest to the other. Returns true when the game is over. */
export function settled(state, goal) {
  const { pits, home, turn } = state;
  if (home[0] >= goal || home[1] >= goal) return true;
  if (moves(state).length) return false;
  pits.forEach((n, i) => {
    home[1 - turn] += n;
    pits[i] = 0;
  });
  return true;
}

const worth = ({ home, house }, me) => home[me] - home[1 - me] + (house[me] >= 0 ? 7 : 0) - (house[1 - me] >= 0 ? 7 : 0);

function search(state, me, depth, low, high) {
  const list = moves(state);
  if (!depth || !list.length) return worth(state, me);
  const mine = state.turn === me;
  let best = mine ? -Infinity : Infinity;
  for (const pit of list) {
    const next = copy(state);
    play(next, pit);
    const value = search(next, me, depth - 1, low, high);
    if (mine) {
      best = Math.max(best, value);
      low = Math.max(low, value);
    } else {
      best = Math.min(best, value);
      high = Math.min(high, value);
    }
    if (low >= high) break;
  }
  return best;
}

/** The pit an opponent chooses. careless: how many pebbles a move may be worse than the best and still be played. */
export function choose(state, { depth = 3, careless = 0 } = {}, random = Math.random) {
  const rated = moves(state).map((pit) => {
    const next = copy(state);
    play(next, pit);
    return { pit, value: search(next, state.turn, depth - 1, -Infinity, Infinity) + random() * careless };
  });
  return rated.reduce((best, it) => (it.value > best.value ? it : best)).pit;
}
