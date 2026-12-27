import { patiently } from '../core/download.js';

/** The road from Tashkent to Samarkand, in riding order. Each place is its own page load, so leaving one frees all of it. */
export const ROAD = ['tashkent', 'river', 'steppe', 'inn', 'pass', 'samarkand'];

const LOAD = {
  tashkent: () => import('./tashkent/place.js'),
  river: () => import('./river/place.js'),
  steppe: () => import('./steppe/place.js'),
  inn: () => import('./inn/place.js'),
  pass: () => import('./pass/place.js'),
  samarkand: () => import('./samarkand/place.js'),
};

/** Where the journey begins, and where an unknown address leads. */
const FIRST = ROAD[0];

export async function openPlace(id) {
  return (await patiently(LOAD[Object.hasOwn(LOAD, id ?? '') ? id : FIRST])).default;
}

export const nextPlace = (id) => ROAD[ROAD.indexOf(id) + 1] || null;
