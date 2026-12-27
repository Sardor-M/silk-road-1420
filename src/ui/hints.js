import { h, show, store } from './dom.js';
import { hintWord } from './words/hints.js';

const LONGEST = 14; // seconds a hint waits to be followed before it gives up, unless it says so itself
const PAUSE = 1.4; // seconds of peace between two hints
const CALM = 9; // seconds of peace before a hint that can wait
const GUIDE_FIRST = 4; // seconds in which the guide of the tour says the first words
const LATE = 0.7; // share of a flight after which no hint begins, because the next place follows
const FAR_CAMEL = 14; // metres

/**
 * What a newcomer has to know, in this order, one at a time. `done` ends a hint as soon as the visitor has done it, `when` holds it
 * back until it is useful, `calm` asks for some seconds of peace before it, `seconds` is how long it stays. `touch` is the line for fingers, null where a finger needs none. `keys: null`: the list of keys says it already.
 */
const LESSONS = {
  ride: [
    { id: 'ride', keys: null, touch: 'rideTouch', done: (now, start) => now.way - start.way > 5 },
    { id: 'steer', keys: null, touch: 'steerTouch', done: (now, start) => Math.abs(now.heading - start.heading) > 0.3 },
    { id: 'gallop', keys: null, touch: 'gallopTouch', when: (now) => now.game, done: (now) => now.speed > 4 },
    { id: 'thread', touch: 'thread', when: (now) => now.game?.thread, seconds: 7 },
    { id: 'bow', touch: 'bowTouch', when: (now) => now.game?.gourd, done: (now) => now.game?.pull },
    { id: 'greet', touch: null, when: (now) => now.game?.person && now.speed < 3, calm: CALM },
    { id: 'journal', touch: null, when: (now) => now.game?.worked, calm: 3 },
    { id: 'off', keys: null, touch: 'offTouch', calm: CALM },
    { id: 'fly', keys: null, touch: 'flyTouch', when: (now) => now.carpet, calm: CALM },
    { id: 'menu', touch: null, calm: CALM },
  ],
  foot: [
    { id: 'walk', keys: null, touch: 'walkTouch', done: (now, start) => now.way - start.way > 2 },
    { id: 'look', touch: 'lookTouch', done: (now, start) => now.locked || Math.abs(now.heading - start.heading) > 0.5 },
    { id: 'star', keys: null, touch: 'starTouch', when: (now) => now.focus },
    { id: 'notebook', touch: null, when: (now) => now.touched },
    { id: 'call', keys: null, touch: 'callTouch', when: (now) => now.camel > FAR_CAMEL },
    { id: 'fly', keys: null, touch: 'flyTouch', when: (now) => now.carpet },
  ],
  carpet: [
    { id: 'airSteer', keys: null, touch: 'airSteerTouch', seconds: 7 },
    { id: 'airHeight', keys: null, touch: 'airHeightTouch', seconds: 7 },
    { id: 'airRush', keys: null, touch: 'airRushTouch', seconds: 7 },
    { id: 'land', keys: null, touch: 'landTouch', seconds: 7 },
  ],
  tour: [{ id: 'tourLook', touch: 'tourLook', seconds: 6, when: (now) => now.flown < LATE }],
};
/** What can be done with a thing in the hand, a person or a seat. Shown every time, because it is the way out. */
const WAYS_OUT = { hold: ['hold', 'back'], talk: ['talk'], sit: ['sit'] };

/** Turns '[E] get off' into a key and a word. */
const drawn = (line) =>
  line
    .split(/(\[[^\]]+\])/)
    .filter((part) => part.trim())
    .map((part) => (part.startsWith('[') ? h('kbd', {}, part.slice(1, -1)) : h('span', {}, part.trim())));

export function createHints(ctx, { usesTouch }) {
  const element = h('div.hint'),
    learned = new Set(store.get('hints', []));
  let mode = 'ride',
    lesson = null,
    start = null,
    shown = 0,
    rest = PAUSE,
    still = 0,
    touched = false,
    active = false;

  const lineOf = ({ id, keys = id, touch }) => (usesTouch() ? touch : keys);
  const quiet = () => show(element, false);

  function paint() {
    if (WAYS_OUT[mode]) {
      const lines = usesTouch() ? WAYS_OUT[mode].filter((id) => id === 'hold') : WAYS_OUT[mode];
      element.classList.remove('is-lesson');
      element.replaceChildren(...lines.map((id) => h('p', {}, drawn(hintWord(id)))));
      show(element, lines.length > 0);
    } else if (lesson && lineOf(lesson)) {
      element.classList.add('is-lesson');
      element.replaceChildren(h('p', {}, drawn(hintWord(lineOf(lesson)))));
    }
  }

  function situation() {
    const { player, explore, input } = ctx,
      camel = ctx.rider.state.position;
    return {
      way: player.distance,
      heading: player.heading,
      speed: Math.abs(player.speed),
      game: ctx.game?.around,
      locked: input.locked(),
      focus: !!explore?.focus,
      touched,
      carpet: !!ctx.carpet,
      flown: ctx.carpet?.progress ?? 0,
      camel: Math.hypot(camel.x - player.position.x, camel.z - player.position.z),
    };
  }

  function finish() {
    if (!lesson) return;
    learned.add(lesson.id);
    store.set('hints', [...learned]);
    lesson = null;
    rest = PAUSE;
    still = 0;
    quiet();
  }

  function setMode(next) {
    if (next === mode) return;
    // who walks or flies already has learned how to begin, whether or not it was on screen
    if (active && next === 'foot') learned.add('off');
    if (active && next === 'carpet') learned.add('fly');
    mode = next;
    lesson = null;
    rest = next === 'tour' ? GUIDE_FIRST : PAUSE;
    quiet();
    if (active) paint();
  }

  ctx.events.on('hint', setMode);
  ctx.events.on('touched', () => {
    touched = true;
  });
  ctx.events.on('action', (action) => {
    if (lesson?.id === action) finish();
  });

  return {
    element,
    translate: paint,
    start() {
      active = true;
      paint();
    },
    /** `wait`: something else is being said, and the lesson comes again after it. */
    update(dt, wait) {
      if (!active || !LESSONS[mode]) return;
      if (wait) {
        if (lesson) quiet();
        lesson = null;
        rest = PAUSE;
        return;
      }
      if (!lesson) still += dt;
      if (!lesson && (rest -= dt) > 0) return;
      const now = situation();
      if (lesson) {
        shown += dt;
        if (lesson.done?.(now, start) || shown > (lesson.seconds ?? LONGEST)) finish();
        return;
      }
      rest = 0.3;
      lesson = LESSONS[mode].find((l) => !learned.has(l.id) && lineOf(l) && still >= (l.calm ?? 0) && (l.when?.(now) ?? true)) ?? null;
      if (!lesson) return;
      start = now;
      shown = 0;
      paint();
      show(element, true);
    },
  };
}
