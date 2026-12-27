import { h, keepFocusInside, store } from '../ui/dom.js';
import { STAR } from '../ui/girih.js';
import { FIND_IDS, findText, text } from '../ui/text.js';
import { notebookWord } from '../ui/words/notebook.js';
import { FINDS_OF } from '../finds/list.js';
import { capital, say, word } from './words.js';

const MOST = 90; // drawings kept; the browser gives a page about five megabytes

const starPath = `M${STAR.map(([x, y]) => `${(x * 7).toFixed(2)} ${(y * 7).toFixed(2)}`).join('L')}Z`;

/** What you touched, whom you met and the small scenes you noticed, one page for each place on the road. */
export function createNotebook(ctx, { onChange }) {
  const element = h('section.notebook', { role: 'dialog', ariaModal: 'true', hidden: true });
  let open = false,
    shown = ctx.place.id;
  const pages = () => store.get('notebook', {});

  function add({ id, kind, name, note }, drawing) {
    const all = pages(),
      page = (all[ctx.place.id] ??= []);
    const old = page.find((entry) => entry.id === id);
    if (old) Object.assign(old, { kind, name, note, drawing: drawing ?? old.drawing });
    else page.push({ id, kind, name, note, drawing });
    const drawn = Object.values(all)
      .flat()
      .filter((entry) => entry.drawing);
    drawn.slice(0, Math.max(0, drawn.length - MOST)).forEach((entry) => {
      entry.drawing = null;
    });
    keep(all);
  }
  /** When the storage is full, the oldest drawings go before any words do. */
  function keep(all) {
    const drawn = Object.values(all)
      .flat()
      .filter((entry) => entry.drawing);
    while (!store.set('notebook', all) && drawn.length) drawn.shift().drawing = null;
  }

  const card = ({ name, note, drawing }) =>
    h(
      'figure.entry',
      {},
      drawing ? h('img', { src: drawing, alt: '' }) : h('span.no-drawing'),
      h('figcaption', {}, h('strong', {}, capital(say(name))), note ? h('span', {}, say(note)) : null),
    );

  /** Pages from earlier visits do not say what kind of thing an entry is. */
  function isPerson({ id, kind }) {
    return (kind ?? [...ctx.explore.things].find((thing) => thing.id === id)?.kind) === 'talk';
  }

  const section = (name, ...inside) => h(`section.${name}`, {}, h('h3', {}, notebookWord(name)), ...inside);
  const cards = (name, entries) => (entries.length ? section(name, h('div.entries', {}, entries.map(card))) : null);

  function scenes(place, found, visited) {
    const ids = FINDS_OF[place],
      here = ids.filter((id) => found.includes(id)),
      left = ids.length - here.length;
    const row = h('p.scene-stars', { ariaHidden: 'true' });
    const star = (filled) => `<svg viewBox="-12 -12 24 24"${filled ? ' class="is-found"' : ''}><path d="${starPath}"/></svg>`;
    row.innerHTML = ids.map((_, i) => star(i < here.length)).join('');
    const story = (id) => h('li', {}, h('strong', {}, findText(id).title), ' ', findText(id).text);
    const clue = visited ? ` ${notebookWord('hints')[place]}` : '';
    const hint = left ? notebookWord('left')(left, here.length > 0) + clue : notebookWord('all');
    return section('scenes', row, here.length ? h('ul', {}, here.map(story)) : null, h('p.hidden-hint', {}, hint));
  }

  /** Two presses, because nothing brings a notebook back. */
  function forgetButton() {
    const button = h(
      'button.link',
      {
        type: 'button',
        onclick: () => {
          if (!button.dataset.sure) {
            button.dataset.sure = 'yes';
            button.textContent = notebookWord('sure');
            return;
          }
          ctx.events.emit('forget');
          build();
        },
      },
      notebookWord('forget'),
    );
    return button;
  }

  function build() {
    const all = pages(),
      found = store.get('found', []).filter((id) => FIND_IDS.includes(id)),
      stops = text('stops');
    const visited = (id) => id === ctx.place.id || !!all[id]?.length || FINDS_OF[id].some((find) => found.includes(find));
    const page = all[shown] ?? [],
      people = page.filter(isPerson),
      things = page.filter((entry) => !isPerson(entry));
    const turnTo = (id) => () => {
      shown = id;
      build();
      element.querySelector('nav [aria-pressed="true"]').focus({ preventScroll: true });
    };
    const tabs = Object.keys(FINDS_OF).map((id) =>
      h(
        'button',
        {
          type: 'button',
          className: visited(id) ? '' : 'is-unvisited',
          ariaPressed: String(id === shown),
          onclick: turnTo(id),
        },
        stops[id],
      ),
    );
    element.ariaLabel = word('pages');
    element.replaceChildren(
      h('header', {}, h('h2', {}, word('pages')), h('button.link', { type: 'button', onclick: close }, text('close'))),
      h('nav', {}, tabs),
      h(
        'div.page',
        {},
        page.length ? null : h('p.nothing', {}, visited(shown) ? word('empty') : notebookWord('unvisited')),
        cards('touched', things),
        cards('met', people),
        scenes(shown, found, visited(shown)),
      ),
      h(
        'footer',
        {},
        h('p', {}, found.length === FIND_IDS.length ? text('allFound') : notebookWord('road')(found.length, FIND_IDS.length)),
        found.length || Object.keys(all).length ? forgetButton() : null,
      ),
    );
  }

  function show() {
    open = true;
    shown = ctx.place.id;
    build();
    element.hidden = false;
    element.querySelector('header button').focus({ preventScroll: true });
    onChange();
  }
  function close() {
    if (!open) return;
    open = false;
    element.hidden = true;
    document.activeElement?.blur?.();
    onChange();
  }
  keepFocusInside(element);
  ctx.events.on('forget', () => store.set('notebook', {}));
  return {
    element,
    add,
    close,
    toggle: () => (open ? close() : show()),
    translate: () => open && build(),
    get open() {
      return open;
    },
  };
}
