import { page } from '../core/params.js';
import { calm, h } from '../ui/dom.js';
import { HOUR_OF } from './hours.js';

const OFF = 'atlas-off';

export const file = (name) => new URL(`atlas/${name}`, document.baseURI).href;
export const cloudsOf = (place) => `url(${file(`veil-${HOUR_OF[place]}.webp`)})`;

/** Remembers for this visit that the map cannot be drawn here; the painted one is shown instead. */
export function withoutAtlas() {
  try {
    sessionStorage.setItem(OFF, '1');
  } catch {
    /* storage is closed in some private windows */
  }
}
/** Whether to fly between places. Those who ask for less motion get the painted map. */
export function atlasWorks() {
  try {
    return !calm.matches && !sessionStorage.getItem(OFF);
  } catch {
    return !calm.matches;
  }
}

/** Closes the view with clouds before the page changes; the next page opens with the same ones. */
export function coverWithClouds(place) {
  const cover = h('div.atlas-cover', { ariaHidden: 'true' });
  cover.style.backgroundImage = cloudsOf(place);
  document.getElementById('ui').append(cover);
  try {
    sessionStorage.setItem('clouds', cloudsOf(place));
  } catch {
    /* then the next page begins without them */
  }
  return new Promise((resolve) => setTimeout(resolve, calm.matches ? 200 : 850));
}

/** Every place is a page of its own. `also` sets further parts of the address, or removes those that are null. */
export function changePage(also) {
  const query = new URLSearchParams(location.search);
  for (const key of ['place', 'at', 'time', 'from', 'map', 'inside', 'tour']) query.delete(key);
  for (const [key, value] of Object.entries(also)) value === null ? query.delete(key) : query.set(key, value);
  // not a new step in the history: the browser would keep every place that was left in memory
  page.location.replace(`?${query}`);
}
