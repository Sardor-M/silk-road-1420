import { h, show, store } from './dom.js';
import { wayWord } from './words/ways.js';

const UNFOLDED = 16; // seconds the keys stay open after you changed the way you travel
const LESSONS = 3; // times they open by themselves on each way
const REACH = 3.2; // metres to the camel from which you climb on
const PATIENCE = 45; // seconds you wait for the camel

const LETTERS = {
  KeyB: 'B',
  KeyC: 'C',
  KeyE: 'E',
  KeyG: 'G',
  KeyP: 'P',
  KeyQ: 'Q',
  KeyT: 'T',
  KeyV: 'V',
  ShiftLeft: 'Shift',
  Space: 'Space',
};
/** Only what nobody would guess: that W, A, S and D move you is known. */
const KEYS = {
  ride: [
    [['ShiftLeft'], 'gallop'],
    [['KeyG'], 'bow'],
    [['KeyB'], 'bell'],
    [['KeyT'], 'time'],
    [['KeyV'], 'view'],
  ],
  foot: [
    [['KeyE'], 'touch'],
    [['KeyQ'], 'greet'],
    [['KeyG'], 'bow'],
    [['ShiftLeft'], 'run'],
    [['Space'], 'jump'],
  ],
  carpet: [
    [['mouse'], 'steer'],
    [['Space', 'KeyC'], 'height'],
    [['ShiftLeft'], 'rush'],
    [['KeyT'], 'time'],
    [['KeyP'], 'photo'],
  ],
  tour: [
    [['mouse'], 'look'],
    [['Space'], 'self'],
    [['KeyP'], 'photo'],
  ],
};
export const WAYS = {
  foot: { action: 'onFoot', key: '1' },
  ride: { action: 'onCamel', key: '2' },
  carpet: { action: 'onCarpet', key: '3' },
};

/**
 * How you travel: three buttons that take you on foot, onto the camel and onto the carpet, and the keys of the way you are on.
 * The keys can be pressed with the mouse too, and light up under your fingers.
 */
export function createWays(ctx, { icon }) {
  const list = h('div.travel-keys'),
    row = h('div.travel-row'),
    element = h('div.travel', {}, list, row);
  const lessons = store.get('ways', {});
  let mode = 'ride',
    wanted = null,
    waited = 0,
    open = 0,
    pinned = store.get('keys', null),
    caps = [];

  const press = (action) => (e) => {
    e.currentTarget.blur();
    ctx.events.emit('action', action);
  };
  const wayOf = () => (mode === 'tour' ? 'carpet' : mode);

  function cap(code) {
    if (code === 'mouse') return h('kbd.is-wide', {}, wayWord('mouse'));
    const key = h('kbd', { title: LETTERS[code] }, LETTERS[code]),
      hold = (on) => () => ctx.input.hold(code, on);
    key.onpointerdown = (e) => {
      e.preventDefault();
      key.setPointerCapture(e.pointerId);
      hold(true)();
      key.classList.add('is-down');
    };
    if (code === 'KeyG')
      key.onpointermove = (e) => {
        if (key.classList.contains('is-down')) ctx.input.aimBy(e.movementX, e.movementY);
      };
    key.onpointerup =
      key.onpointercancel =
      key.onlostpointercapture =
        () => {
          hold(false)();
          key.classList.remove('is-down');
        };
    caps.push([code, key]);
    return key;
  }

  function paint() {
    caps = [];
    list.replaceChildren(
      ...(KEYS[mode] ?? []).map(([codes, does]) => h('p', {}, h('span', {}, wayWord(does)), h('span.caps', {}, codes.map(cap)))),
    );
    row.replaceChildren(
      ...Object.entries(WAYS).map(([way, { action, key }]) => {
        const button = h(
          'button.travel-way',
          { type: 'button', title: wayWord(way), onclick: press(action) },
          icon(way),
          h('span', {}, wayWord(way)),
          h('kbd', {}, key),
        );
        button.dataset.way = way;
        return button;
      }),
      h('button.travel-help', { type: 'button', ariaLabel: wayWord('keys'), title: wayWord('keys'), onclick: press('keys') }, '?'),
    );
    mark();
  }

  function mark() {
    for (const button of row.querySelectorAll('.travel-way')) {
      const { way } = button.dataset,
        coming = wanted === 'ride' && way === 'ride';
      button.classList.toggle('is-on', way === wayOf());
      button.setAttribute('aria-pressed', String(way === wayOf()));
      button.classList.toggle('is-coming', coming);
      button.children[1].textContent = wayWord(coming ? 'coming' : way);
    }
  }

  function want(way) {
    wanted = way;
    waited = 0;
    mark();
  }

  function setMode(next) {
    element.classList.toggle('is-away', ['hold', 'talk', 'sit'].includes(next));
    if (!KEYS[next] || next === mode) return;
    mode = next;
    if (wayOf() === wanted || mode === 'ride') wanted = null;
    unfold();
    paint();
  }

  /** Whoever comes to a way of travelling for the first times sees its keys for a while. */
  function unfold() {
    if (pinned !== null || (lessons[mode] ?? 0) >= LESSONS) {
      open = 0;
      return;
    }
    lessons[mode] = (lessons[mode] ?? 0) + 1;
    store.set('ways', lessons);
    open = UNFOLDED;
  }

  function toggle() {
    pinned = !list.classList.contains('shown');
    open = 0;
    store.set('keys', pinned);
  }

  async function choose(way) {
    const { explore, carpet } = ctx,
      at = explore.mode;
    if (!KEYS[at] || ctx.game?.busy) return;
    if (way === 'carpet') {
      want(null);
      if (at === 'tour') carpet?.board();
      else if (at !== 'carpet') ctx.events.emit('action', 'fly');
      return;
    }
    if (at === 'carpet' || at === 'tour') {
      want(way);
      await carpet.leave();
      if (explore.mode !== 'foot') want(null);
    } else if (way === 'foot') {
      want(null);
      if (at === 'ride') void explore.dismount();
    } else if (at === 'foot') want(wanted === 'ride' ? null : 'ride');
  }

  /** The camel is called, and once it is here you climb on. */
  function meet(dt) {
    const { explore } = ctx;
    if (wanted !== 'ride' || explore.mode !== 'foot' || ctx.game?.busy) return;
    const { companion } = explore,
      near = companion.distance(ctx.player.position) < REACH;
    if (near) {
      want(null);
      void explore.mount();
      return;
    }
    if (!companion.coming) explore.call(true);
    if ((waited += dt) > PATIENCE) want(null);
  }

  ctx.events.on('hint', setMode);
  ctx.events.on('action', (action) => {
    if (ctx.paused || !ctx.explore) return;
    if (action === 'keys') toggle();
    const way = Object.keys(WAYS).find((id) => WAYS[id].action === action);
    if (way) void choose(way);
  });
  const light =
    (on) =>
    ({ code }) => {
      const key = code === 'ShiftRight' ? 'ShiftLeft' : code;
      for (const [mine, element] of caps) if (mine === key) element.classList.toggle('is-down', on);
    };
  addEventListener('keydown', light(true));
  addEventListener('keyup', light(false));
  addEventListener('blur', () => {
    for (const [, element] of caps) element.classList.remove('is-down');
  });
  // over the buttons the mouse does not steer the carpet
  element.addEventListener('pointerenter', () => ctx.input.rest());
  paint();

  return {
    element,
    translate: paint,
    start() {
      unfold();
    },
    update(dt) {
      if (open > 0) open -= dt;
      show(list, pinned ?? open > 0);
      meet(dt);
    },
  };
}
