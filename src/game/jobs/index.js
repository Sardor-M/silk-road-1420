import inn from './inn.js';
import pass from './pass.js';
import river from './river.js';
import samarkand from './samarkand.js';
import steppe from './steppe.js';
import tashkent from './tashkent.js';

/**
 * The work in every place: { people, jobs, purses }. Metres on the map of the place.
 *   people   id: { name, x, z, heading, outfit?, want?, clip? }, see src/actors/people/looks.js
 *   jobs     { id, kind, giver, title, offer, thanks, pay, seconds?, fragile?, steps }
 *   steps    { do: go | meet | race | sky | gather | shoot | chase | escort, text, line?, … }, see src/game/runner.js
 *   purses   [x, z] of the lost purses
 * tools/game/check.mjs tells whether everything can be reached.
 */
export const JOBS = { tashkent, river, steppe, inn, pass, samarkand };
