import { volume } from '../audio/volume.js';
import { page } from '../core/params.js';
import { h, keepFocusInside } from './dom.js';
import { text, getLanguage, setLanguage, LANGUAGES } from './text.js';
import { againLink, shareLink } from './link.js';
import { word } from '../explore/words.js';
import { gameWord } from '../game/words.js';

const TIMES = ['dawn', 'day', 'dusk', 'night'];
const QUALITIES = ['low', 'medium', 'high', 'film'];
const svg = (box, inner) => {
  const s = h('span.art');
  s.innerHTML = `<svg viewBox="${box}" aria-hidden="true">${inner}</svg>`;
  return s;
};

/** The panel behind Escape. It is rebuilt each time it opens, so it always shows the current state. */
export function createMenu(ctx, { onClose, onPhoto, onRoad }) {
  const element = h('div.menu', { role: 'dialog', ariaModal: 'true', hidden: true });
  let open = false,
    view = 'saddle',
    before = null,
    controls = false;
  ctx.events.on('view', (v) => {
    view = v;
    if (open) build();
  });
  ctx.events.on('time', () => {
    if (open) build();
  });

  const block = (label, ...inside) => h('fieldset', {}, h('legend', {}, label), ...inside);
  const choice = (group, value, label, checked, pick, art) =>
    h(
      'label.choice',
      {},
      h('input', { type: 'radio', name: group, value, checked, onchange: () => pick(value) }),
      art || null,
      h('span', {}, label),
    );

  function timeBlock() {
    const art = {
      dawn:
        '<path d="M4 30h32"/><path d="M11 30a9 9 0 0 1 18 0Z" class="full"/>' +
        '<path d="M20 15v-5M8.500 20l-3.500-3.500M31.500 20l3.500-3.500"/>',
      day:
        '<circle cx="20" cy="20" r="8" class="full"/>' +
        '<path d="M20 7V3M20 37v-4M7 20H3M37 20h-4M10.800 10.800 8 8M32 32l-2.800-2.800M10.800 29.200 8 32M32 8l-2.800 2.800"/>',
      dusk: '<path d="M4 25h32"/><path d="M11 25a9 9 0 0 0 18 0Z" class="full"/><path d="M12 19h16M16 13.500h8"/>',
      night: '<path d="M25 6a14 14 0 1 0 9 21A12 12 0 0 1 25 6Z" class="full"/>',
    };
    const button = (t) => choice('time', t, text(t), ctx.sky.time === t, (v) => ctx.sky.setTime(v), svg('0 0 40 40', art[t]));
    return block(text('time'), h('div.times', {}, TIMES.map(button)), ...gameBlock());
  }

  function gameBlock() {
    const day = ctx.game?.day;
    if (!day) return [];
    const box = h('input', {
      type: 'checkbox',
      checked: day.on,
      onchange: () => {
        day.on = box.checked;
      },
    });
    const { thread } = ctx.game,
      way = h('input', {
        type: 'checkbox',
        checked: thread.on,
        onchange: () => {
          thread.on = way.checked;
        },
      });
    return [
      [box, 'passes'],
      [way, 'threadShows'],
    ].map(([it, name]) => h('div.row.steady', {}, h('label.choice', {}, it, h('span', {}, gameWord(name)))));
  }

  function soundBlock() {
    const value = volume.muted ? 0 : Math.round(volume.level * 100);
    const slider = h('input', { type: 'range', min: '0', max: '100', step: '5', value: String(value), ariaLabel: text('sound') });
    const paint = () => slider.style.setProperty('--at', `${slider.value}%`);
    slider.oninput = () => {
      paint();
      volume.set(slider.value / 100);
    };
    paint();
    return block(text('sound'), slider);
  }

  function steadyBlock() {
    const { explore } = ctx;
    if (!explore) return null;
    const box = h('input', {
      type: 'checkbox',
      checked: explore.steady,
      onchange: () => {
        explore.steady = box.checked;
      },
    });
    return h('div.row.steady', {}, h('label.choice', {}, box, h('span', {}, word('steady'))), h('p.small', {}, word('steadyNote')));
  }

  async function copyLink(e) {
    const button = e.currentTarget,
      address = shareLink(ctx);
    try {
      await navigator.clipboard.writeText(address);
      button.textContent = text('shared');
    } catch {
      const field = h('input.copy', { readOnly: true, value: address, ariaLabel: text('shareFailed') });
      button.replaceWith(h('label', {}, text('shareFailed'), field));
      field.select();
    }
  }

  const focusable = () => [...element.querySelectorAll('button, input, a, summary')];

  const link = (label, onclick) => h('button.link', { type: 'button', onclick }, label);
  /** Closes the menu first, because the next thing covers the scene as well. */
  const leaveFor = (next) => () => {
    close();
    next();
  };

  function viewBlock() {
    const change = () => ctx.events.emit('action', 'view');
    const button = (v) => choice('view', v, text(v), view === v, change);
    return block(text('view'), h('div.row', {}, ['saddle', 'behind'].map(button)), steadyBlock());
  }

  function qualityBlock() {
    const pick = (q) => () => {
      if (q !== ctx.qualityName) page.location.href = againLink(ctx, { quality: q });
    };
    const button = (q) =>
      h('button.choice', { type: 'button', ariaPressed: String(ctx.qualityName === q), onclick: pick(q) }, h('span', {}, text(q)));
    return block(text('quality'), h('div.row', {}, QUALITIES.map(button)), h('p.small', {}, text('qualityNote')));
  }

  function languageBlock() {
    const button = ([code, name]) => choice('language', code, name, getLanguage() === code, setLanguage);
    return block(text('language'), h('div.row', {}, Object.entries(LANGUAGES).map(button)));
  }

  function controlsBlock() {
    const list = (keys) =>
      h(
        'dl.keys',
        {},
        keys.flatMap(([key, what]) => [h('dt', {}, h('kbd', {}, key)), h('dd', {}, what)]),
      );
    const element = h(
      'details.controls',
      { open: controls },
      h('summary', {}, text('controls')),
      h('p.for-touch', {}, text('hintTouch')),
      h('p.for-touch', {}, word('hintFoot')),
      list([...text('keys'), ...word('keys')]),
    );
    element.addEventListener('toggle', () => {
      controls = element.open;
    });
    return element;
  }

  function build() {
    const focused = focusable().indexOf(document.activeElement),
      scroll = element.scrollTop;
    element.ariaLabel = text('menu');
    element.replaceChildren(
      h('h2', {}, text('title')),
      h('button.tile-button', { type: 'button', onclick: close }, text('resume')),
      h(
        'div.links.ways',
        {},
        link(
          word('pages'),
          leaveFor(() => ctx.events.emit('action', 'notebook')),
        ),
        link(text('roadMap'), leaveFor(onRoad)),
        link(text('photo'), leaveFor(onPhoto)),
      ),
      timeBlock(),
      viewBlock(),
      soundBlock(),
      qualityBlock(),
      languageBlock(),
      controlsBlock(),
      h('div.links.ways', {}, link(text('share'), copyLink), h('a.link', { href: 'credits.html' }, text('credits'))),
    );
    element.scrollTop = scroll;
    if (focused >= 0) focusable()[focused]?.focus({ preventScroll: true });
  }

  keepFocusInside(element);

  function show() {
    if (open) return;
    open = true;
    before = document.activeElement;
    build();
    element.hidden = false;
    element.scrollTop = 0;
    element.querySelector('.tile-button').focus({ preventScroll: true });
  }
  function close() {
    if (!open) return;
    open = false;
    element.hidden = true;
    before?.blur?.();
    document.activeElement?.blur?.();
    onClose();
  }
  return {
    element,
    show,
    close,
    translate: () => open && build(),
    get open() {
      return open;
    },
  };
}
