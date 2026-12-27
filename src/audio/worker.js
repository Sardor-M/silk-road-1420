import { ney } from './recipes/instruments.js';
import { RECIPES } from './recipes/index.js';
import { speak } from './speech.js';

/**
 * Makes sound away from the page's thread.
 *   { make: [names], first }             samples, one after the other; first: before those still waiting. Posts { name, index, data }
 *   { ask, what: 'speak' | 'ney', with } one line of speech or of the flute at once. Posts { ask, data }
 */
const waiting = [],
  begun = new Set();
const ANSWERS = { speak: ([line]) => speak(line), ney: ([notes, seed]) => ney(notes, seed) };
let working = false;

/** One sample at a time, so that questions are heard in between. */
function work() {
  const next = waiting.shift();
  working = !!next;
  if (!next) return;
  const { name, index, recipe } = next,
    data = recipe();
  postMessage({ name, index, data }, [data.buffer]);
  setTimeout(work);
}

onmessage = ({ data: { make, first, ask, what, with: given } }) => {
  if (ask) {
    const data = ANSWERS[what](given);
    postMessage({ ask, data }, [data.buffer]);
    return;
  }
  const wanted = make.filter((name) => RECIPES[name] && !begun.has(name));
  wanted.forEach((name) => begun.add(name));
  const list = wanted.flatMap((name) => RECIPES[name].map((recipe, index) => ({ name, index, recipe })));
  if (first) waiting.unshift(...list);
  else waiting.push(...list);
  if (!working) work();
};
