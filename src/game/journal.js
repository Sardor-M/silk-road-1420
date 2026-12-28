import { h, keepFocusInside } from '../ui/dom.js';
import { text } from '../ui/text.js';
import { say } from '../explore/words.js';
import { ROAD } from '../places/index.js';
import { ROBES } from './cast.js';
import { DYES } from './dyes.js';
import { starIcon } from './hud.js';
import { JOBS } from './jobs/index.js';
import { ABOUT } from './play/about.js';
import { medalStars } from './play/panel.js';
import { clockTime, gameWord } from './words.js';

const FEED = [{ price: 50 }, { price: 120 }, { price: 220 }];
const ROBE_COLOURS = {
  traveller: '#3c4f9a',
  steppe: '#4c5b34',
  scholar: '#d8cdb2',
  lady: '#a2456b',
  merchant: '#24459b',
  guard: '#7f8890',
};

/** The book of the game: work, bazaar and map. */
export function createJournal(ctx, { save, map, stall, running, onShow, onFind, onGiveUp, onDress, onToggle }) {
  const element = h('section.journal', { role: 'dialog', ariaModal: 'true', hidden: true });
  let open = false,
    page = 'jobs';

  const button = (label, onclick, props = {}) => h('button.pick', { type: 'button', onclick, ...props }, label);

  function jobRow(job) {
    const done = save.state.done[job.id],
      facts = [gameWord(job.kind), `${job.pay} ${gameWord('tanga')}`];
    if (done?.best) facts.push(`${gameWord('best')} ${clockTime(done.best)}`);
    return h(
      'li',
      { className: done ? 'is-done' : '' },
      starIcon(job.kind === 'story' ? 'story' : ''),
      h('div', {}, h('strong', {}, say(job.title)), h('span', {}, facts.join(' · '))),
      running() === job
        ? button(gameWord('giveUp'), () => {
            onGiveUp();
            close();
          })
        : button(
            gameWord('show'),
            () => {
              onShow(job);
              close();
            },
            { disabled: !!running() },
          ),
    );
  }
  const count = (id) => JOBS[id].jobs.filter((job) => save.state.done[job.id]).length;
  const jobs = () => [
    h('p.progress', {}, gameWord('chapters')(ROAD.filter((id) => save.state.done[`${id}.story`]).length)),
    h('ul.jobs', {}, JOBS[ctx.place.id].jobs.map(jobRow)),
    h(
      'p.progress',
      {},
      gameWord('purses')(
        JOBS[ctx.place.id].purses.filter((_, i) => save.state.purses.includes(`${ctx.place.id}.${i}`)).length,
        JOBS[ctx.place.id].purses.length,
      ),
    ),
    h('h3', {}, gameWord('elsewhere')),
    h(
      'ul.places',
      {},
      ROAD.filter((id) => id !== ctx.place.id).map((id) =>
        h('li', {}, h('strong', {}, text('stops')[id]), h('span', {}, gameWord('count')(count(id), JOBS[id].jobs.length))),
      ),
    ),
    resetButton(),
  ];

  /** Two presses, because nothing brings the money back. */
  function resetButton() {
    const it = h(
      'button.game-link',
      {
        type: 'button',
        onclick: () => {
          if (!it.dataset.sure) {
            it.dataset.sure = 'yes';
            it.textContent = gameWord('sure');
            return;
          }
          save.forget();
          onDress();
          build();
        },
      },
      gameWord('reset'),
    );
    return it;
  }

  /** One thing to wear: bought once, then free to put on. */
  function ware(kind, { id, name, price, swatch }) {
    const { state } = save,
      key = `${kind}.${id}`,
      owned = state.owned.includes(key),
      worn = state[kind] === id;
    const pick = () => {
      if (!owned) {
        save.earn(-price);
        state.owned.push(key);
      }
      state[kind] = id;
      save.keep();
      onDress();
      build();
    };
    const label = worn ? gameWord('worn') : owned ? gameWord('wear') : `${price} ${gameWord('tanga')}`;
    const it = button(label, pick, { disabled: worn || (!owned && state.money < price) });
    return h(
      'li',
      { className: worn ? 'is-worn' : '' },
      h('i.swatch', { style: `background:${swatch ?? ROBE_COLOURS[id]}` }),
      h('strong', {}, say(name)),
      it,
    );
  }
  const shelf = (title, kind, wares) => [
    h('h3', {}, gameWord(title)),
    h(
      'ul.wares',
      {},
      wares.map((it) => ware(kind, it)),
    ),
  ];
  function barley() {
    const { breath, money } = save.state,
      next = FEED[breath];
    const feed = () => {
      save.state.breath++;
      save.earn(-next.price);
      onDress();
      build();
    };
    return [
      h('h3', {}, gameWord('barley')),
      h(
        'ul.wares',
        {},
        h(
          'li',
          {},
          starIcon(),
          h('strong', {}, next ? gameWord('barleyNote') : gameWord('full')),
          next ? button(`${next.price} ${gameWord('tanga')}`, feed, { disabled: money < next.price }) : null,
        ),
      ),
    ];
  }
  const bazaar = () => [
    h('p.progress', {}, `${save.state.money} ${gameWord('tanga')}`),
    ...shelf('robes', 'robe', ROBES),
    ...shelf('cloths', 'cloth', DYES),
    ...shelf('carpets', 'carpet', DYES),
    ...barley(),
  ];
  /** A traditional game, with what you have learnt about it if you have played it. */
  const gameRow = (id, under, action = null) =>
    h(
      'li',
      {},
      h(
        'div',
        {},
        h('strong', {}, say(ABOUT[id].title)),
        h('span', {}, under),
        id in save.state.games ? h('p', {}, say(ABOUT[id].fact)) : null,
      ),
      h('div.beside', {}, medalStars(save.state.games[id] ?? 0), action),
    );
  const games = () => {
    const here = JOBS[ctx.place.id].games,
      way = (game) =>
        button(
          gameWord('show'),
          () => {
            onFind(game);
            close();
          },
          { disabled: !!running() },
        ),
      elsewhere = Object.keys(ABOUT).filter((id) => !here.some((game) => game.id === id)),
      placesOf = (id) => ROAD.filter((place) => JOBS[place].games.some((game) => game.id === id));
    const won = Object.values(save.state.games).reduce((a, b) => a + b, 0);
    return [
      h('p.progress', {}, `${gameWord('gamesWon')(won, Object.keys(ABOUT).length * 3)}. ${gameWord('gamesNote')}`),
      h(
        'ul.games',
        {},
        here.map((game) => gameRow(game.id, game.id in save.state.games ? '' : gameWord('unplayed'), way(game))),
      ),
      elsewhere.length ? h('h3', {}, gameWord('gamesElsewhere')) : null,
      h(
        'ul.games',
        {},
        elsewhere.map((id) =>
          gameRow(
            id,
            placesOf(id)
              .map((place) => text('stops')[place])
              .join(', '),
          ),
        ),
      ),
    ];
  };
  const chart = () => [map.large(Math.min(900, innerWidth - 76), Math.min(620, innerHeight - 220))];
  const PAGES = { jobs, games, trade: stall, bazaar, map: chart };

  function build() {
    element.ariaLabel = gameWord('journal');
    element.classList.toggle('is-wide', page === 'map');
    element.replaceChildren(
      h('header', {}, h('h2', {}, gameWord('journal')), h('button.game-link', { type: 'button', onclick: close }, gameWord('close'))),
      h(
        'nav',
        {},
        Object.keys(PAGES).map((id) =>
          h(
            'button',
            {
              type: 'button',
              ariaPressed: String(id === page),
              onclick: () => {
                page = id;
                build();
                element.querySelector('nav [aria-pressed="true"]').focus({ preventScroll: true });
              },
            },
            gameWord(id),
          ),
        ),
      ),
      h('div.sheet', {}, PAGES[page]()),
    );
  }
  function set(on) {
    open = on;
    element.hidden = !on;
    if (on) {
      build();
      element.querySelector('nav [aria-pressed="true"]').focus({ preventScroll: true });
    }
    onToggle();
  }
  const close = () => {
    if (open) set(false);
  };
  keepFocusInside(element);

  /** Builds the page again and gives the focus back to the button that was pressed. */
  function refresh(pressed) {
    if (!open) return;
    const { scrollTop } = element;
    build();
    element.scrollTop = scrollTop;
    const button = pressed && element.querySelector(`[data-deal="${pressed}"]`);
    (button && !button.disabled ? button : element.querySelector('nav [aria-pressed="true"]')).focus({ preventScroll: true });
  }

  return {
    element,
    close,
    refresh,
    toggle: () => set(!open),
    translate: () => {
      if (open) build();
    },
    get open() {
      return open;
    },
    turnTo(id) {
      page = id;
    },
  };
}
