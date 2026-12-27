import { ROAD } from '../places/index.js';
import { TIME_ORDER } from '../sky/times.js';
import { QUALITY } from './quality.js';

const number = (value) => (value?.trim() ? Number(value) : NaN);
const flag = (value) => value !== null && value !== '0';
const list = (value) =>
  (value ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

/**
 * Everything the page reads from its address, in one place. A value that makes no sense counts as not given.
 *   ?place=steppe           tashkent, river, steppe, inn, pass or samarkand; an unknown one leads to the first
 *   ?map=steppe             opens on the map of today, rising out of this place
 *   ?from=river             the place the rider comes from: opens with the flight along the road
 *   ?by=carpet              carpet or camel: how the visitor moves on arrival
 *   ?tour=1                 the guided flight through all places, one after the other
 *   ?lang=uz                en or uz
 *   ?time=dawn              dawn, day, dusk or night; each place has its own hour
 *   ?at=x,z,heading         where to begin in the place, as in a shared link
 *   ?quality=low            low, medium, high or film
 *   ?webgl                  WebGL 2 even where WebGPU works
 *   ?inside=1               set by the tour for the place in its frame, ignored anywhere else (`framed`)
 * For development:
 *   ?only=madrasa,tiles     load just these modules (core and sky always load)
 *   ?cam=x,y,z,tx,ty,tz     fixed camera looking at a target; ?fov=50 its angle in degrees
 *   ?hud=0                  no opening, no interface, no sound
 *   ?game                   the game also for ?bot
 *   ?bot                    straight in, for scripts that ride by themselves
 *   ?freeze=2.5             stops the clock at 2.5 s
 *   ?storm=0.7              holds the storm of the steppe at this moment, 0 to 3
 *   ?people=faces           a line-up of people, see src/actors/people/stage.js
 */
export function readParams(search, { framed = false } = {}) {
  const q = new URLSearchParams(search);
  const one = (name, known) => (known.includes(q.get(name)) ? q.get(name) : null);
  const within = (name, least, most) => {
    const value = number(q.get(name));
    return value >= least && value <= most ? value : null;
  };
  const point = (name, ...lengths) => {
    const values = (q.get(name) ?? '').split(',').map(number);
    return lengths.includes(values.length) && values.every(Number.isFinite) ? values : null;
  };
  const place = q.get('place') ? (one('place', ROAD) ?? ROAD[0]) : null,
    only = list(q.get('only'));
  return {
    place,
    map: q.has('map') ? (one('map', ROAD) ?? '') : null,
    from: one('from', ROAD),
    by: one('by', ['carpet', 'camel']),
    tour: flag(q.get('tour')),
    lang: one('lang', ['en', 'uz']),
    time: one('time', TIME_ORDER),
    // without a place the map opens, and the spot would then be used in whichever place is chosen there
    at: place && !q.has('map') ? point('at', 2, 3) : null,
    quality: one('quality', Object.keys(QUALITY)),
    webgl: flag(q.get('webgl')),
    inside: framed && flag(q.get('inside')),
    only: only.length ? only : null,
    cam: point('cam', 6),
    fov: within('fov', 5, 150) ?? 58,
    hud: q.get('hud') !== '0',
    bot: flag(q.get('bot')),
    game: flag(q.get('game')),
    freeze: within('freeze', 0, Infinity),
    storm: within('storm', 0, 3),
    people: q.get('people') || null,
  };
}

/** Whether this page sits in a frame of our own site. Another site that shows us in a frame cannot be reached from here. */
function isFramed() {
  try {
    return !!globalThis.parent && globalThis.parent !== globalThis && globalThis.parent.location.origin === location.origin;
  } catch {
    return false;
  }
}

export const params = readParams(globalThis.location?.search ?? '', { framed: isFramed() });
/** The page whose address the visitor sees: this one, or on the tour the one around it. */
export const page = params.inside ? globalThis.parent : globalThis;
