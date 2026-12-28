import { h, show } from '../../ui/dom.js';
import { say } from '../../explore/words.js';
import { starIcon } from '../hud.js';
import { gameWord } from '../words.js';

/** Medals as three stars: as many filled as were won. */
export const medalStars = (n) =>
  h(
    'span.medals',
    { ariaLabel: n ? gameWord(['', 'bronze', 'silver', 'gold'][n]) : '—' },
    [1, 2, 3].map((i) => {
      const it = starIcon();
      it.classList.toggle('on', i <= n);
      return it;
    }),
  );

/** All that is written over a traditional game: the invitation, score and hint, and the result with something to learn. */
export function createPanel(ctx, { pointer }) {
  const area = h('div.area'),
    title = h('strong'),
    score = h('span'),
    hint = h('p.play-hint', { role: 'status' }),
    call = h('p.play-call', { ariaHidden: 'true' }),
    slot = h('div.slot');
  const away = h('button.game-link', { type: 'button' }),
    top = h('div.play-top', {}, h('p', {}, title, score), away),
    card = h('div.play-card', { role: 'dialog' });
  const element = h('section.play', { hidden: true }, area, slot, top, call, hint, card);
  let again = null,
    fades = null,
    about = null;
  pointer.listen(area);

  const button = (label, onclick) => h('button.tile-button', { type: 'button', onclick }, label);
  const link = (label, onclick) => h('button.game-link', { type: 'button', onclick }, label);
  function deal(parts, primary, leave) {
    card.replaceChildren(...parts);
    show(card, true);
    show(top, false);
    show(hint, false);
    pointer.meaning(primary, leave);
    primary.focus({ preventScroll: true });
  }

  return {
    element,
    slot,
    ask({ about: game, start, leave }) {
      about = game;
      again = () => this.ask({ about, start, leave });
      element.hidden = false;
      const go = button(gameWord('play'), () => start({}));
      deal(
        [
          h('p.where', {}, gameWord('tradition')),
          h('h2', {}, say(about.title)),
          h('p.how', {}, say(document.getElementById('ui').classList.contains('uses-touch') ? (about.touch ?? about.how) : about.how)),
          h(
            'div.answers',
            {},
            go,
            about.longer ? link(say(about.longer), () => start({ longer: true })) : null,
            link(gameWord('refuse'), leave),
          ),
        ],
        go,
        leave,
      );
    },
    play(leave) {
      again = null;
      card.replaceChildren();
      show(card, false);
      show(top, true);
      title.textContent = say(about.title);
      score.textContent = '';
      away.textContent = gameWord('stopPlay');
      away.onclick = leave;
      pointer.meaning(null, leave);
      document.activeElement?.blur?.();
    },
    score(words) {
      if (score.textContent !== words) score.textContent = words;
    },
    /** One line at the bottom: what to do now. */
    hint(words) {
      if (words) hint.textContent = words;
      show(hint, !!words);
    },
    /** One large word in the middle that fades by itself. */
    call(words, good = true) {
      clearTimeout(fades);
      call.textContent = words;
      call.classList.toggle('bad', !good);
      show(call, true);
      fades = setTimeout(() => show(call, false), 1300);
    },
    over({ line, medal, prize, fact, again: replay, leave }) {
      again = () => this.over({ line, medal, prize, fact: say(about.fact), again: replay, leave });
      slot.replaceChildren();
      const go = button(gameWord('playAgain'), replay);
      deal(
        [
          h('div.result', {}, medalStars(medal), prize ? h('span', {}, gameWord('earned')(prize)) : null),
          h('h2', {}, line),
          h('p.fact', {}, h('b', {}, gameWord('learned')), ' ', fact),
          h('div.answers', {}, go, link(gameWord('close'), leave)),
        ],
        go,
        leave,
      );
    },
    close() {
      again = null;
      element.hidden = true;
      show(card, false);
      show(call, false);
      show(hint, false);
      slot.replaceChildren();
      pointer.meaning(null, null);
    },
    translate() {
      if (element.hidden) return;
      again?.();
      title.textContent = say(about.title);
      away.textContent = gameWord('stopPlay');
    },
  };
}
