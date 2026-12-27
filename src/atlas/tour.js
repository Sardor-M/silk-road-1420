import { endsOf } from '../carpet/film.js';
import { params } from '../core/params.js';
import { ROAD } from '../places/index.js';
import { h } from '../ui/dom.js';
import { showFailed } from '../ui/failed.js';
import { STOPS } from '../ui/route/stops.js';
import { setLanguage, text } from '../ui/text.js';
import { changePage, cloudsOf, coverWithClouds, file } from './cover.js';
import { currentAtlas } from './current.js';
import { byCarpet, takeCarpet } from './landing.js';
import { createLine } from './line.js';
import { fetchPlace } from './prepare.js';

/** Milliseconds into a flight after which the files of the next place are fetched. */
const NEXT_AFTER = 1500;
/** Seconds before the end of a flight at which the map begins to show through. */
const LEAD = 1.3;
const LOOK = 60;
/** Milliseconds before the page of a place that did not arrive is asked for again. */
const AGAIN = [700, 2000];

let current = null;
/** The tour of the whole road, while one is under way. */
export const currentTour = () => current;

/** A direction on the compass from the one of a carpet, which counts from +Z, the east of every place, toward +X, its north. */
const compass = (yaw) => 90 - (yaw * 180) / Math.PI;

/**
 * The whole road in three minutes. This page stays from the first place to the last: it holds the line of the tour and the
 * map. The carpet flies through one place after the other, each in a frame of its own (see guest.js). While the map lies over
 * it, a frame is taken away with all its memory and the next one is built.
 */
export function beginTour(first) {
  const ui = document.getElementById('ui');
  let here = first,
    stage = 'between',
    held = false,
    occupied = false,
    frame = null,
    on = null,
    cover = null;
  /** True from the moment a flight is left until the next one has begun. */
  let leaving = true;
  /** True while the map flies high over the road, so that it may turn to another place. */
  let aloft = false;
  /** Whether another place can be chosen. */
  let free = false;
  const map = () => (currentAtlas()?.flies ? currentAtlas() : null),
    nextOf = (id) => ROAD[ROAD.indexOf(id) + 1] ?? null;
  const line = createLine({ onStop: jump, onHold: hold, onResume: () => fly(on.ctx), onStay: stay, onBack: toMap });

  function show(next) {
    stage = next;
    free = aloft || (!!on && !leaving);
    line.show({ here, stage, held, occupied, free });
  }
  /** The address leads back to this place if the page is loaded again. */
  function remember(more) {
    const query = new URLSearchParams(location.search);
    for (const key of ['map', 'from', 'at', 'time', 'by', 'tour']) query.delete(key);
    query.set('place', here);
    for (const [key, value] of Object.entries(more)) query.set(key, value);
    history.replaceState(null, '', `?${query}`);
    return query;
  }

  function build(tries = 0) {
    const query = remember({ tour: 1 });
    query.set('inside', '1');
    frame = h('iframe.place', { src: `?${query}`, title: text('stops')[here], allow: 'autoplay; fullscreen; clipboard-write' });
    let begun = false;
    const mine = frame;
    frame.host = {
      begun: () => (begun = true),
      arrive,
      lost,
      speak: setLanguage,
      quiet: (yes) => ui.classList.toggle('quiet', yes),
    };
    // a page that did not arrive says nothing itself; the browser may even have put its own in its place
    frame.addEventListener('load', () => {
      if (begun || frame !== mine) return;
      takeDown();
      if (tries < AGAIN.length) setTimeout(() => current && !frame && build(tries + 1), AGAIN[tries]);
      else {
        lost();
        showFailed({ lost: true });
      }
    });
    ui.before(frame);
  }
  function takeDown() {
    on = null;
    frame?.remove();
    frame = null;
  }
  /** The place can be seen. The map calls `fly` when it lets it through. */
  function arrive(place) {
    on = place;
    // without a carpet the camel takes over, and there is no tour
    if (!on.ctx.carpet) end();
    if (map()) {
      map().attach(on);
      map().setReady();
      return;
    }
    // a map that has lost its graphics chip would stay in front of the place
    currentAtlas()?.remove();
    on.wake();
    if (byCarpet(on.ctx) && takeCarpet(on.ctx, current)) on.onRide();
    else on.ctx.arrival.begin().then(on.onRide);
    cover?.animate({ opacity: 0 }, { duration: 600, fill: 'forwards' }).finished.then((it) => it.effect.target.remove());
    cover = null;
  }
  /** The page of the place cannot go on, and says so itself. */
  function lost() {
    currentAtlas()?.remove();
    cover?.remove();
    on = null;
    end();
  }

  function fly(ctx) {
    held = leaving = aloft = false;
    const next = nextOf(here);
    ctx.carpet.tour(here, { onward: !!next, onEnd: () => (next ? void go(next) : show('over')) });
    if (next) setTimeout(() => current && fetchPlace(next, file('files.json')), NEXT_AFTER);
    show('flying');
    frame.contentWindow.focus();
  }
  function watch() {
    if (frame?.contentDocument?.body?.dataset.failed) lost();
    if (free !== (aloft || (!!on && !leaving))) show(stage);
    if (!on || leaving || stage === 'over') return;
    const {
        ctx: {
          carpet: { state, progress, seconds },
          explore,
        },
      } = on,
      now = state === 'touring' ? 'flying' : 'steered';
    // a scene on the ground has to end before the flight can go on
    const busy = explore?.mode === 'busy';
    if (stage !== now || occupied !== busy) {
      occupied = busy;
      show(now);
    }
    line.advance(progress);
    if (now === 'flying' && nextOf(here) && (1 - progress) * seconds < LEAD) void go(nextOf(here));
  }
  function hold() {
    held = !held;
    on.ctx.carpet.hold(held);
    show(stage);
    frame.contentWindow.focus();
  }

  function direction({ camera, THREE }) {
    const { x, z } = camera.getWorldDirection(new THREE.Vector3());
    return compass(Math.atan2(x, z));
  }
  async function go(id) {
    if (leaving && !aloft) return;
    const from = here,
      turning = aloft,
      leavingTo = turning ? null : direction(on.ctx);
    leaving = true;
    aloft = false;
    if (!turning) on.hush();
    here = id;
    held = false;
    show('between');
    if (!map()) {
      await coverPlace();
      takeDown();
      build();
      return;
    }
    // without the film of the next place its page will say what is missing
    const { begin } = await endsOf(id).catch(() => ({ begin: { yaw: 0 } }));
    const flight = { from, to: id, leaving: leavingTo, arriving: compass(begin.yaw) };
    map().travel(flight, () => {
      aloft = true;
      takeDown();
      build();
    });
  }
  /** Without the map the clouds of the next place close softly and stay until it is ready. */
  function coverPlace() {
    cover = h('div.atlas-cover', { ariaHidden: 'true' });
    cover.style.backgroundImage = cloudsOf(here);
    const { day, km } = STOPS[here];
    cover.append(h('p', { role: 'status' }, text('atlas').along(day, km)));
    ui.prepend(cover);
    return new Promise((resolve) => setTimeout(resolve, 850));
  }
  function jump(id) {
    if (id !== here) void go(id);
    else frame?.contentWindow.focus();
  }
  function toMap() {
    if (leaving) return;
    leaving = true;
    on.hush();
    void coverWithClouds(here).then(() => changePage({ map: here, tour: null, by: null }));
  }
  /** Ends the tour and leaves the visitor in this place, on the carpet. */
  function stay() {
    const { params: how, carpet } = on.ctx,
      by = carpet.state === 'none' ? null : 'carpet';
    how.by = by;
    if (held) carpet.hold(false);
    if (carpet.state === 'touring') carpet.board();
    remember(by ? { by } : {});
    currentAtlas()?.remove();
    frame.contentWindow.focus();
    end();
  }
  function end() {
    if (on) on.ctx.params.tour = false;
    clearInterval(watching);
    line.remove();
    current = null;
  }

  // a page that comes back from the browser's memory has lost its graphics
  addEventListener('pageshow', (e) => e.persisted && location.reload());
  if (matchMedia('(pointer: coarse)').matches) ui.classList.add('uses-touch');
  ui.append(line.element);
  current = { fly, remove: end };
  Object.assign(params, { place: here, tour: true });
  const watching = setInterval(watch, LOOK);
  show('between');
  if (map()) build();
  else {
    void coverPlace().then(() => {
      currentAtlas()?.remove();
      build();
    });
  }
  return current;
}
