import latin from '@fontsource/amiri/files/amiri-latin-400-normal.woff2?url';
import latinExt from '@fontsource/amiri/files/amiri-latin-ext-400-normal.woff2?url';
import './atlas.css';
import { params } from '../core/params.js';
import { ROAD } from '../places/index.js';
import { calm, h } from '../ui/dom.js';
import { STOPS } from '../ui/route/stops.js';
import { getLanguage, LANGUAGES, onLanguage, setLanguage, text } from '../ui/text.js';
import { cloudsOf, file, withoutAtlas } from './cover.js';
import { setAtlas } from './current.js';
import { startEngine } from './engine.js';
import { createHand } from './hand.js';
import { byCarpet, takeCarpet } from './landing.js';
import { preparePlace } from './prepare.js';
import { createStage } from './stage.js';
import { currentTour } from './tour.js';
import './words.js';

const touch = matchMedia('(pointer: coarse)');
/** Milliseconds without a sign of life after which the map is given up: while files arrive, and while shaders are built. */
const PATIENCE = 12000,
  PATIENCE_BUILDING = 30000;
/** Milliseconds a place has to be pointed at before its files are fetched. */
const DWELL = 250;
/** Milliseconds in which the mouse may leave a place before its scene goes. */
const REACH = 400;
/** Milliseconds in which the eye glides back from the choice. */
const HOMING = 850;
/** Milliseconds on another star after which its place is opened instead. */
const REST = 350;
/** Milliseconds in which the stage shows what has been chosen, while the flight begins. */
const TAKEN = 480;
/** How much of the height the map makes room for the lead. */
const LEAD = 0.04;
/** On a narrow screen the map lies lower instead, for the scenes find room only above it. */
const NARROW = 700,
  LOWER = -0.05;

/**
 * Today's Uzbekistan from the sky, and the flight down into 1420.
 *   { kind: 'map' }               from high above; reveal() starts the first look
 *   { kind: 'back', from }        up out of a place
 *   { kind: 'road', from, to }    over the land from one place to the next
 * onChoose(id, { by, tour }) is called once, when a place has been chosen and the flight has begun; onLoading(share) while
 * files arrive.
 */
export function beginAtlas(start, { onChoose, onFailed, onLoading } = {}) {
  // a place is first shown, then settled on, then chosen
  let shown = null,
    settled = false,
    chosen = start.to ?? null,
    spots = {};
  let along = start.kind === 'road',
    revealed = start.kind !== 'map',
    placeReady = false,
    covered = false,
    opened = false,
    skipped = false,
    removed = false,
    dead = false,
    alive = false;
  let far = false,
    introducing = false,
    on = null,
    dwelling = 0,
    waiting = 0,
    patient = PATIENCE,
    closing = 0,
    turning = 0,
    pointer = [0, 0],
    byFinger = false,
    homing = 0,
    sound = null,
    onOver = null,
    tellReady;
  const ready = new Promise((resolve) => {
    tellReady = resolve;
  });
  const words = () => text('atlas'),
    names = () => text('stops'),
    resting = () => settled || !!homing || !!chosen || !revealed;

  const canvas = h('canvas.sky', { ariaHidden: 'true' }),
    lead = h('p'),
    status = h('p.status', { role: 'status' });
  const stage = createStage({
    texts: () => [head, foot, tools],
    onOpen: () => !settled && !hand.dragged && settle(shown),
    onGo: (by) => choose(shown, { by }),
    onHold: (inside) => (inside ? clearTimeout(closing) : closeSoon()),
  });
  const byMouse = (act) => (e) => e.pointerType === 'mouse' && act();
  const buttons = Object.fromEntries(
    ROAD.map((id) => [
      id,
      h('button.place', {
        type: 'button',
        hidden: true,
        onpointerenter: byMouse(() => introducing || approach(id)),
        onpointerleave: byMouse(closeSoon),
        // a finger also gives focus, and would then fly at the first tap
        onfocus: (e) => e.target.matches(':focus-visible') && point(id),
        onblur: (e) => !settled && !stage.contains(e.relatedTarget) && point(null),
        onclick: (e) => picked(id, e),
      }),
    ]),
  );

  const round = (sign, act) => h('button.round', { type: 'button', onclick: act }, sign);
  const back = h('button.slim.back', { type: 'button', onclick: () => unsettle() }, '←');
  const nearer = round('+', () => engine.call('hand', 'nudge', { zoom: 0.7 }));
  const farther = round('−', () => engine.call('hand', 'nudge', { zoom: 1.43 }));
  const whole = round('', () => engine.call('look', far ? 'road' : 'country'));
  const languages = Object.entries(LANGUAGES).map(([code, label]) =>
    h('button.link', { type: 'button', lang: code, onclick: () => setLanguage(code) }, label),
  );
  const data = h('a.link', { href: 'credits.html' });
  const tour = h('button.slim.whole-road', { type: 'button', onclick: () => choose(ROAD[0], { tour: true }) }, h('span.play'), h('span'));
  const foot = h('div.foot', {}, h('span.languages', {}, languages), data);
  const tools = h('div.tools', {}, nearer, farther, whole),
    places = h('div.places', {}, Object.values(buttons));
  const head = h('div.lead', {}, lead, tour);
  const free = h('div.free', {}, head, tools, foot, places, stage.element, back);
  const skip = h('button.link.skip', { type: 'button', hidden: true, onclick: leap });
  const element = h(
    'section.atlas',
    { tabIndex: -1, onclick: clicked, onpointerdown: track, onpointermove: track },
    canvas,
    free,
    status,
    skip,
  );
  if (start.from) element.style.backgroundImage = cloudsOf(start.from);
  element.classList.toggle('waiting', !revealed);

  const heard = {
    loading({ arrived, files }) {
      expectLife(arrived < files ? PATIENCE : PATIENCE_BUILDING);
      onLoading?.(arrived / files);
    },
    ready() {
      clearTimeout(waiting);
      alive = true;
      element.classList.add('ready');
      free.classList.toggle('shown', revealed && !chosen);
      tellReady(true);
      bringSound();
      prepareStages();
    },
    air: (news) => sound?.air(currentTour() ? { ...news, tour: true } : news),
    spots(next) {
      spots = next;
      layOut();
    },
    looks(next) {
      far = next.far;
      // while the camera glides, places pass under a resting pointer; the one it rests on in the end opens
      const under = introducing && !next.introducing && ROAD.find((id) => buttons[id].matches(':hover'));
      introducing = next.introducing;
      if (under) point(under);
      element.classList.toggle('introducing', introducing);
      if (!chosen) skip.hidden = !introducing;
      showWhole();
    },
    over: passed,
    covered() {
      covered = true;
      if (placeReady) on.wake();
      tellStatus();
    },
    opened() {
      opened = covered = true;
      tellStatus();
      sound?.opened();
      element.style.backgroundImage = '';
      document.body.style.background = '';
      land();
    },
    gone: () => (currentTour() ? rest() : freeMemory()),
    failed(reason) {
      console.warn('[atlas]', reason);
      tellReady(false);
      // a map that has flown can be drawn here, and only lost its graphics chip
      if (!alive) withoutAtlas();
      if (!chosen) {
        remove();
        onFailed?.();
        return;
      }
      freeMemory();
      heard.opened();
      passed();
    },
  };
  const engine = startEngine(
    canvas,
    {
      folder: file(''),
      fonts: [latin, latinExt].map((url) => new URL(url, document.baseURI).href),
      size: [innerWidth, innerHeight, devicePixelRatio],
      light: touch.matches || params.quality === 'low',
      webgl: params.webgl,
      calm: calm.matches,
      language: getLanguage(),
      names: names(),
      start: { ...start, days: start.to ? STOPS[start.to].day - STOPS[start.from].day : 0 },
    },
    (name, news) => !removed && heard[name]?.(news),
  );

  /** Gives up when the map has shown no sign of life for so long. */
  function expectLife(patience) {
    clearTimeout(waiting);
    patient = patience;
    // a page in the background may not draw, so there it cannot show that it lives
    if (!alive && !document.hidden) waiting = setTimeout(() => heard.failed('nothing arrives any more'), patience);
  }
  const looked = () => expectLife(patient);
  expectLife(PATIENCE);
  document.addEventListener('visibilitychange', looked);
  liftMap();

  const hand = createHand(element, {
    resting,
    send: (kind, move) => engine.call('hand', kind, move),
    onDrag: (byFinger) => byFinger && shown && !settled && point(null),
  });
  function resized() {
    engine.call('resize', innerWidth, innerHeight, devicePixelRatio);
    if (settled) engine.call('lift', innerHeight / 2 - stage.settle());
    else liftMap();
  }
  function escaped(e) {
    if (e.code !== 'Escape') return;
    if (settled) unsettle();
    else if (shown && !homing) point(null);
    else if (!skip.hidden) leap();
  }
  const leaned = (e) => shown && !resting() && stage.lean((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  addEventListener('resize', resized);
  addEventListener('keydown', escaped);
  addEventListener('pointermove', leaned, { passive: true });

  /** The map never waits for its sound, and flies without it if it does not arrive. */
  function bringSound() {
    import('../audio/flight.js')
      .then(({ createFlightSound }) => {
        if (!removed) sound = createFlightSound({ foot });
      })
      .catch((error) => console.warn('[atlas] no sound:', error));
  }

  /** The scenes are painted while nothing else happens, so that the first one rises at once. */
  function prepareStages() {
    const idle = globalThis.requestIdleCallback ?? ((work) => setTimeout(work, 200)),
      left = [...ROAD];
    const paint = () => {
      if (removed || chosen || !left.length) return;
      stage.prepare(left.shift());
      idle(paint);
    };
    if (!chosen) idle(paint);
  }
  /** Opens a place: its sign rises and its painted scene unfolds beside it. */
  function point(id) {
    clearTimeout(closing);
    const next = chosen || !revealed ? null : id;
    if (settled || homing || next === shown) return;
    shown = next;
    clearTimeout(dwelling);
    if (shown) dwelling = setTimeout(() => preparePlace(id, file('files.json')), DWELL);
    engine.call('hover', shown);
    if (shown) {
      stage.write(shown, words());
      stage.point(shown, spots);
    } else stage.close();
  }
  /** Brings the eye nearer to the place that is shown, and offers the two ways to travel. */
  function settle(id) {
    point(id);
    if (!shown) return;
    settled = true;
    element.classList.add('settled');
    engine.call('settle', id);
    engine.call('lift', innerHeight / 2 - stage.settle());
  }
  function unsettle() {
    const button = buttons[shown];
    settled = false;
    element.classList.remove('settled');
    stage.unsettle();
    engine.call('settle', null);
    liftMap();
    button.hidden = false;
    button.focus({ preventScroll: true });
    clearTimeout(homing);
    homing = setTimeout(cameBack, calm.matches ? 50 : HOMING);
  }
  /** While the eye glided back no place could open or close, so what the pointer is on counts from here. */
  function cameBack() {
    homing = 0;
    stage.arrive();
    const under = ROAD.find((id) => buttons[id].matches(':hover'));
    if (under) point(under);
    else if (!buttons[shown]?.matches(':focus-visible')) closeSoon();
  }
  /** Beside the scene and the two ways the map leads back. */
  function clicked(e) {
    if (hand.dragged || homing || e.detail > 1 || e.target.closest('.offer, .group, .place')) return;
    if (settled) unsettle();
    else if (byFinger) point(null);
  }
  /** Moves the map up from under the lead. */
  function liftMap() {
    engine.call('lift', chosen ? 0 : innerHeight * (innerWidth < NARROW ? LOWER : LEAD));
  }
  function track(e) {
    pointer = [e.clientX, e.clientY];
    byFinger = e.pointerType === 'touch';
  }
  function closeSoon() {
    clearTimeout(closing);
    closing = setTimeout(() => (stage.near(pointer) ? closeSoon() : point(null)), REACH);
  }
  /** A star on the way from the shown one to its scene opens only when the pointer rests on it. */
  function approach(id) {
    clearTimeout(closing);
    clearTimeout(turning);
    if (shown && shown !== id && stage.near(pointer)) turning = setTimeout(() => buttons[id].matches(':hover') && point(id), REST);
    else point(id);
  }
  /** Keeps the invisible buttons over the stars and names that the engine draws. */
  function layOut() {
    for (const [id, button] of Object.entries(buttons)) {
      button.hidden = !spots[id];
      if (!spots[id]) continue;
      const [x, y, drop, side, wide, size] = spots[id],
        half = Math.round(size * 0.55 + 13);
      button.style.width = `${wide + half * 2}px`;
      button.style.height = `${Math.max(half * 2, drop + half + 14)}px`;
      button.style.transform = `translate(${side > 0 ? x - half : x - half - wide}px, ${y - half}px)`;
    }
    if (shown) stage.follow(spots);
  }
  /** The place whose star or name lies nearest to the pointer: on a small screen their buttons overlap. */
  function nearest() {
    const distance = (id) => {
      const [x, y, , side, wide] = spots[id],
        dx = (pointer[0] - x) * side;
      return Math.hypot(Math.max(-dx, dx - wide, 0), pointer[1] - y);
    };
    return ROAD.filter((id) => spots[id]).sort((a, b) => distance(a) - distance(b))[0];
  }
  function picked(id, e) {
    if (hand.dragged && e.detail > 0) return;
    if (resting()) return;
    if (!byFinger || !e.detail) {
      settle(id);
      return;
    }
    // a finger cannot point, so its first tap shows the place and its second one settles there
    const meant = nearest();
    if (shown === meant) settle(meant);
    else point(meant);
  }
  function choose(id, how) {
    if (chosen || !revealed) return;
    if (settled) stage.take(how.by);
    settled = false;
    shown = null;
    chosen = id;
    engine.call('hover', null);
    setTimeout(stage.close, TAKEN);
    free.classList.remove('shown');
    free.inert = true;
    engine.call('choose', id);
    liftMap();
    beginFlight();
    onChoose?.(id, how);
  }
  function beginFlight() {
    element.classList.add('flying');
    tellStatus();
    skip.hidden = true;
    setTimeout(() => {
      skip.hidden = skipped || opened || calm.matches;
    }, 900);
  }
  function leap() {
    engine.call('skip');
    skip.hidden = true;
    if (!chosen) return;
    skipped = true;
    if (on && !byCarpet(on.ctx)) on.ctx.arrival?.skip();
  }
  function tellStatus() {
    if (!chosen) return;
    const { was, line, note = '' } = words().places[chosen],
      { day, km } = STOPS[chosen];
    // on the tour the clouds pass too quickly for so many words
    if (covered && !currentTour()) status.textContent = `${was}. ${line} ${note}`;
    else status.textContent = along ? words().along(day, km) : words().flying;
  }

  /** The clouds part, once both the map and the place are ready. The camera sinks to the rider, or the carpet flies on. */
  function land() {
    if (!opened || !on || !placeReady) return;
    const { ctx } = on,
      { arrival } = ctx;
    on.wake();
    element.classList.add('open');
    if (byCarpet(ctx) && takeCarpet(ctx, currentTour())) {
      landed();
      return;
    }
    skip.hidden = skipped || calm.matches;
    arrival.begin().then(landed);
    if (skipped || calm.matches) arrival.skip();
  }
  function landed() {
    skip.hidden = true;
    on.onRide();
    element.classList.add('landed');
    if (!canvas.isConnected) remove();
  }
  /** The map waits unseen while the tour goes through a place. */
  function rest() {
    element.classList.add('resting');
    sound?.rest();
  }
  function passed() {
    onOver?.();
    onOver = null;
  }
  /** On the tour: out of one place and along the road to the next. onOver: nothing is seen of the last place any more. */
  function travel(plan, whenOver) {
    onOver = whenOver;
    chosen = plan.to;
    along = true;
    on = null;
    placeReady = covered = opened = skipped = false;
    element.classList.remove('open', 'landed', 'resting');
    engine.call('travel', { ...plan, days: STOPS[plan.to].day - STOPS[plan.from].day });
    beginFlight();
  }
  /** Gives back all memory of the map. The words stay until the visitor has landed. */
  function freeMemory() {
    dead = true;
    engine.stop();
    canvas.remove();
    if (element.classList.contains('landed')) remove();
  }
  function remove() {
    if (removed) return;
    removed = true;
    clearTimeout(waiting);
    clearTimeout(dwelling);
    setAtlas(null);
    sound?.end();
    engine.stop();
    hand.remove();
    stopListening();
    document.removeEventListener('visibilitychange', looked);
    removeEventListener('resize', resized);
    removeEventListener('keydown', escaped);
    removeEventListener('pointermove', leaned);
    clearTimeout(closing);
    clearTimeout(homing);
    element.remove();
  }

  function showWhole() {
    whole.textContent = far ? '◇' : '⤢';
    whole.ariaLabel = whole.title = far ? words().whole : words().country;
  }
  function translate() {
    const w = words();
    element.setAttribute('aria-label', w.map);
    lead.textContent = w.lead;
    skip.textContent = w.skip;
    data.textContent = w.data;
    nearer.ariaLabel = w.nearer;
    farther.ariaLabel = w.farther;
    showWhole();
    for (const [id, button] of Object.entries(buttons)) {
      const { was, now, line, note = '' } = w.places[id];
      button.ariaLabel = `${was}. ${w.today}: ${now}. ${line} ${note}`;
    }
    for (const button of languages) button.ariaPressed = String(button.lang === getLanguage());
    tour.lastChild.textContent = w.tour.start;
    back.ariaLabel = back.title = w.back;
    if (shown) stage.write(shown, w);
    tellStatus();
  }
  const stopListening = onLanguage(() => {
    translate();
    engine.call('write', getLanguage(), names());
  });

  translate();
  if (chosen) beginFlight();
  document.getElementById('ui').prepend(element);

  const atlas = {
    ready,
    translate,
    remove,
    reveal() {
      revealed = true;
      element.classList.remove('waiting');
      free.classList.add('shown');
      engine.call('reveal');
    },
    /** on: { ctx, wake(), onRide() } */
    attach(handlers) {
      on = handlers;
      land();
    },
    choose,
    travel,
    /** False once the map has given up its memory. */
    get flies() {
      return !dead && !removed && !calm.matches;
    },
    setProgress() {},
    setReady() {
      placeReady = true;
      if (covered) on?.wake();
      engine.call('open');
      land();
    },
  };
  setAtlas(atlas);
  return atlas;
}
