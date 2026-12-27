/**
 * The only script the page itself asks for. It is small, so something is on screen at once;
 * the engine and the place, a hundred times larger, are fetched behind it.
 *
 *   /                          the caravan by night, then today's Uzbekistan from the sky
 *   /?map=pass                 the same map, rising out of that place
 *   /?place=steppe             the caravan by night, then the steppe itself
 *   /?place=steppe&from=river  a flight along the road between the two
 *   /?by=carpet                how the visitor goes on from there
 *   /?place=steppe&tour=1      the map, then the tour of the whole road from that place on
 *   &inside=1                  a place of the tour, in a frame of its page
 */
import '@fontsource/amiri/latin-400.css';
import '@fontsource/amiri/latin-ext-400.css';
import { patiently } from './core/download.js';
import { params } from './core/params.js';
import { ROAD } from './places/index.js';
import { addWords, getLanguage, ROAD_TITLE } from './ui/text.js';
import { calm } from './ui/dom.js';
import { showFailed } from './ui/failed.js';
import { beginOpening } from './ui/opening/index.js';
import { holdPageSize } from './ui/zoom.js';

document.documentElement.lang = getLanguage();
holdPageSize();
const enter = () => patiently(() => import('./main.js'));

/** Whatever still fails after several tries is a file that did not arrive. The page says so instead of waiting for ever. */
function giveUp(error) {
  console.error(error);
  showFailed({ lost: true });
}

/** Fixed cameras, parts on their own and test rides go straight in. */
const plain = !params.hud || params.cam || params.bot || (params.only && !params.map);
const known = (id) => (ROAD.includes(id) ? id : null),
  wantsTour = !plain && params.tour && !!known(params.place);
const wantsMap = !plain && (params.map !== null || !params.place || wantsTour);

/** The caravan's few pictures go first, or on a slow line they would wait behind the engine. */
async function showCaravan() {
  if (params.place !== 'samarkand') addWords(ROAD_TITLE);
  const opening = beginOpening();
  await Promise.race([opening.pictured, new Promise((r) => setTimeout(r, 2500))]);
  return opening;
}

const startTour = async (id) => (await patiently(() => import('./atlas/tour.js'))).beginTour(id);

async function enterPlace(id, { by = null, tour = false } = {}) {
  if (tour) {
    await startTour(id);
    return;
  }
  const q = new URLSearchParams(location.search);
  for (const key of ['map', 'from', 'at', 'time']) q.delete(key);
  q.set('place', id);
  if (by) q.set('by', by);
  history.replaceState(null, '', `?${q}`);
  Object.assign(params, { place: id, map: null, from: null, time: null, by });
  await enter();
}

/** The code of the map, or an error if it does not arrive. */
const loadAtlas = () =>
  Promise.race([
    patiently(() => import('./atlas/index.js')),
    new Promise((_, reject) => setTimeout(() => reject(new Error('the map does not arrive')), 20000)),
  ]);

/** Where the map from the sky cannot be shown, the painted one leads to the places. */
async function showPaintedMap(opening) {
  const { createRoute } = await patiently(() => import('./ui/route/index.js'));
  opening?.remove();
  const leave = (id, how) => {
    route.remove();
    (how?.tour ? startTour(id) : showCaravan().then(() => enterPlace(id, how))).catch(giveUp);
  };
  const route = createRoute({ onChoose: leave, onTour: () => leave(ROAD[0], { tour: true }) });
  document.getElementById('ui').append(route.element);
  route.begin();
}

async function showMap() {
  const from = known(params.map),
    opening = from ? null : await showCaravan();
  const paintInstead = () => (wantsTour ? skipMap() : showPaintedMap(opening)).catch(giveUp);
  async function skipMap() {
    opening?.remove();
    await startTour(params.place);
  }
  let atlas = null,
    share = 0;
  try {
    const { beginAtlas } = await loadAtlas();
    atlas = beginAtlas(from ? { kind: 'back', from } : { kind: 'map' }, {
      onChoose: (id, how) => enterPlace(id, how).catch(giveUp),
      onFailed: paintInstead,
      onLoading: (part) => {
        share = Math.max(share, part);
        opening?.setProgress(0.1 + 0.8 * share);
      },
    });
  } catch (error) {
    console.warn(error);
    await paintInstead();
    return;
  }
  opening?.attach({
    straightOn: true,
    onRide() {
      atlas.reveal();
      if (wantsTour) atlas.choose(params.place, { tour: true });
    },
  });
  if (!(await atlas.ready)) return;
  opening?.setReady();
  import('three/webgpu').catch(() => {}); // the place will need the engine on this thread too
}

/** Straight into a place: on the painted map if the visitor comes from another one, else with the caravan. */
async function arrive() {
  if (!known(params.from)) await showCaravan();
  await enter();
}

async function followRoad() {
  const [{ beginAtlas }, { atlasWorks }] = await patiently(() => Promise.all([import('./atlas/index.js'), import('./atlas/cover.js')]));
  if (atlasWorks()) beginAtlas({ kind: 'road', from: params.from, to: params.place });
  await enter();
}

async function joinTour() {
  window.frameElement.host.begun();
  (await import('./atlas/guest.js')).beginGuest();
  await enter();
}

function begin() {
  if (params.inside) return joinTour();
  if (wantsMap) return showMap();
  if (plain) return enter();
  return known(params.from) && known(params.place) && !calm.matches ? followRoad() : arrive();
}
begin().catch(giveUp);
