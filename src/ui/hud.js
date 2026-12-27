import { h, show } from './dom.js';
import { watchGuide } from './guided.js';
import { createHints } from './hints.js';
import { createShade } from './shade.js';
import { createWays, WAYS } from './ways.js';
import { wayWord } from './words/ways.js';
import { text, findText } from './text.js';
import { word } from '../explore/words.js';
import { carpetWord } from '../carpet/words.js';

const ICONS = {
  view: '<path d="M2 12c3-5 6.5-7.5 10-7.5S19 7 22 12c-3 5-6.5 7.5-10 7.5S5 17 2 12Z"/><circle cx="12" cy="12" r="3.2"/>',
  time: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  foot: '<path d="M8 3v11.500c0 1 .5 1.500 1.500 1.700l7 1.600c1.500.4 2 1.200 2 2.700H6c-1.500 0-2-.5-2-2V3ZM4 7h4"/>',
  ride:
    '<path d="M2.500 7l2.600-1.600 1.500.6v4.300c0 1.600 1.400 2.100 2.200.9.900-1.300 1-4.700 2.700-4.700s1.700 2.700 2.900 2.700 1.200-2.700 2.900-2.700c2.300 0 3.200 2.300 3.200 5.200V19' +
    'M17.500 19v-4.500h-6V19M8.500 19v-6"/>',
  notebook:
    '<path d="M5 4h11.500A2.500 2.500 0 0 1 19 6.500V20H7.500A2.500 2.500 0 0 1 5 17.500Z' +
    'M5 17.500A2.500 2.500 0 0 1 7.500 15H19M9 8h6"/>',
  journal:
    '<path d="M12 3l2.600 4.700 5.400-.6-2.200 4.900 2.200 4.900-5.400-.6L12 21l-2.600-4.700-5.400.6 2.200-4.900L4 7.100l5.400.6Z"/>',
  carpet:
    '<path d="M3 15.500c2.500-2.500 5 1.500 9-.5s5.500-3 9-1.500l-2-5c-3-1-4.500 0-8 1.500s-5.500-1-8.500 1Z' +
    'M5 18.500l-.5 2M9 18.500v2M14 17l.5 2"/>',
  rush: '<path d="M4 6l6 6-6 6M12 6l6 6-6 6"/>',
};
const BUTTONS = {
  ride: { view: () => text('changeView'), time: () => text('nextTime'), menu: () => text('menu') },
  foot: { notebook: () => word('notebook'), menu: () => text('menu') },
  carpet: { rush: () => carpetWord('rush'), menu: () => text('menu') },
  tour: { menu: () => text('menu') },
};

function icon(name) {
  const element = h('span.icon');
  element.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
  return element;
}

/** Everything that may appear while travelling: a place name or a caption, one hint, and small buttons on touch screens. */
export function createHud(ctx) {
  const { events, input, place: ground } = ctx;
  const title = h('p.name'),
    note = h('p.note'),
    count = h('p.count');
  const caption = h('div.caption', { role: 'status', ariaLive: 'polite' }, title, note, count);
  const touch = h('div.touch'),
    stick = h('div.thumb', { ariaHidden: 'true' }, h('i'));
  const hints = createHints(ctx, { usesTouch: () => !!element.closest('.uses-touch') });
  const ways = createWays(ctx, { icon });
  const element = h('section.hud', {}, caption, hints.element, stick, touch, ways.element);

  let place = null,
    candidate = null,
    since = 0,
    clock = 0;
  let showing = null,
    left = 0,
    waiting = [],
    spoken = null,
    guided = null,
    lit = false;
  let active = false,
    mode = 'ride';

  /** On the guided flight nobody speaks but the guide. */
  const hushed = watchGuide(ctx),
    shade = createShade(ctx, element);
  function light(on) {
    lit = on;
    show(caption, on);
  }

  function fill() {
    const said = guided ?? spoken;
    if (said) {
      title.textContent = said.title;
      note.textContent = said.text ?? '';
      count.textContent = '';
      caption.classList.add('is-find');
      return;
    }
    if (!showing) return;
    const { kind, id, n, total } = showing,
      isFind = kind === 'find';
    const words = isFind ? findText(id) : { title: text(id) || '', text: text(`${id}Note`) || '' };
    caption.classList.toggle('is-find', isFind);
    title.textContent = words.title;
    note.textContent = words.text;
    const counted = isFind ? text('count')(n, total) : '';
    count.textContent = isFind && n === total ? `${counted}. ${text('allFound')}` : counted;
  }
  function next() {
    showing = waiting.shift() || null;
    if (showing) {
      left = showing.kind === 'find' ? 5 + findText(showing.id).text.length / 16 : 5.5;
      fill();
    }
    light(!!spoken || (!!showing && !!title.textContent));
  }
  function push(item) {
    if (hushed()) return;
    // a find always matters more than the name of the street
    if (item.kind === 'place' && (spoken || showing?.kind === 'find' || waiting.length)) {
      waiting = waiting.filter((w) => w.kind === 'find');
      waiting.push(item);
    } else if (spoken) waiting.push(item);
    else if (showing?.kind === 'find') {
      waiting.unshift(item);
      left = Math.min(left, 1.2);
    } else {
      waiting = [item];
      next();
    }
  }
  /** What a thing or a person says stays until it is taken away. */
  function speak(words) {
    if (hushed()) return;
    spoken = words;
    if (words) {
      showing = null;
      fill();
      light(true);
    } else next();
  }
  function guide(words) {
    guided = words && { title: '', text: words };
    if (guided) fill();
    light(!!guided);
  }
  function setMode(name) {
    mode = name;
    // stepping on and off keeps the words where they are
    if (mode !== 'busy') element.classList.toggle('in-air', mode === 'carpet' || mode === 'tour');
    if (mode === 'tour') {
      showing = spoken = null;
      waiting = [];
      light(!!guided);
    }
    buildButtons();
  }

  function buildButtons() {
    const button = (name, label, action, on = false) =>
      h(
        `button.round${on ? '.is-on' : ''}`,
        {
          type: 'button',
          ariaLabel: label,
          title: label,
          onclick: (e) => {
            events.emit('action', action);
            e.currentTarget.blur();
          },
        },
        icon(name),
      );
    const own = BUTTONS[mode],
      now = mode === 'tour' ? 'carpet' : mode;
    touch.replaceChildren(
      ...(own
        ? [
            ...Object.entries(WAYS).map(([way, { action }]) => button(way, wayWord(way), action, way === now)),
            ...Object.entries(own).map(([name, label]) => button(name, label(), name)),
          ]
        : []),
    );
  }
  events.on('hint', setMode);
  events.on('caption', speak);
  events.on('guide', guide);
  buildButtons();

  function drawStick() {
    const { thumb } = input.state;
    stick.classList.toggle('shown', !!thumb);
    if (!thumb) return;
    stick.style.translate = `${thumb.x}px ${thumb.y}px`;
    stick.firstChild.style.translate = `${thumb.dx * 28}px ${thumb.dy * 28}px`;
  }

  return {
    element,
    push,
    translate() {
      fill();
      buildButtons();
      hints.translate();
      ways.translate();
    },
    start() {
      active = true;
      hints.start();
      ways.start();
    },
    update(dt, player) {
      if (!active || !player) return;
      drawStick();
      shade.update();
      element.classList.toggle('on-tour', !!ctx.params.tour);
      hints.update(dt, (hushed() && mode !== 'tour') || lit || !!ctx.game?.busy);
      ways.update(dt);
      if (hushed()) return;
      if (showing && !spoken && (left -= dt) <= 0) next();
      clock -= dt;
      if (clock > 0) return;
      clock = 0.25;
      const here = ground.nameAt(player.position.x, player.position.z);
      if (here !== candidate) {
        candidate = here;
        since = 0;
      } else since += 0.25;
      if (candidate !== place && since >= (place ? 1.2 : 0)) {
        place = candidate;
        push({ kind: 'place', id: place });
      }
    },
  };
}
