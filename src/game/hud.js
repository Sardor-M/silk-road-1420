import { h, show } from '../ui/dom.js';
import { STAR } from '../ui/girih.js';
import { say } from '../explore/words.js';
import { clockTime, gameWord } from './words.js';

const TOLD = 4.2,
  SPOKEN = { least: 4, each: 13 }; // seconds a notice stays; for spoken lines, letters read in a second
const NEWS = 6; // seconds the title is shown after it brought you something
const LOW = matchMedia('(max-height: 520px)'); // a window with no room for a notice above spoken words: it waits
const outline = `M${STAR.map(([x, y]) => `${(x * 6).toFixed(2)} ${(y * 6).toFixed(2)}`).join('L')}Z`;
export function starIcon(name = '') {
  const element = h(`span.game-star${name && `.${name}`}`, { ariaHidden: 'true' });
  element.innerHTML = `<svg viewBox="-11 -11 22 22"><path d="${outline}"/></svg>`;
  return element;
}

/** All that is written over the picture while you play: purse and title, the job, the small map, notices and spoken words. */
export function createGameHud(ctx, { map, chatter, onUse, onRefuse, onJournal, onSilent }) {
  const money = h('strong', {}, '0'),
    rank = h('span.rank'),
    xp = h('i'),
    alarm = h('p.alarm', { ariaHidden: 'true' }, starIcon(), starIcon(), starIcon());
  const journal = h('button.game-key', {
    type: 'button',
    onclick: (e) => {
      e.currentTarget.blur();
      onJournal();
    },
  });
  const purse = h('div.purse', {}, h('p.money', {}, starIcon('coin'), money), rank, h('span.xp', {}, xp), alarm, journal);
  const title = h('p.title'),
    line = h('p.line'),
    far = h('span'),
    left = h('span.left'),
    note = h('span.note');
  const task = h('div.task', {}, title, line, h('p.facts', {}, far, left, note));
  const breath = h('i'),
    corner = h('div.corner', {}, map, h('span.breath', {}, breath));
  const prompt = h('button.prompt', {
    type: 'button',
    onclick: (e) => {
      e.currentTarget.blur();
      onUse();
    },
  });
  const notice = h('p.notice', { role: 'status' }),
    who = h('p.who'),
    said = h('p.said'),
    pay = h('p.pay');
  const yes = h('button.tile-button', { type: 'button', onclick: onUse }),
    no = h('button.game-link', { type: 'button', onclick: onRefuse });
  const answers = h('div.answers', {}, yes, no),
    speech = h('div.speech', { role: 'dialog' }, who, said, pay, answers);
  const jump = h('button.jump', { type: 'button', onclick: () => ctx.events.emit('action', 'jump') });
  const cross = h('div.cross', { ariaHidden: 'true' }, h('i'), starIcon());
  const hail = h('button.greet', { type: 'button', onclick: () => ctx.events.emit('action', 'greet') });
  const bow = h('button.bow', { type: 'button' }),
    at = { x: 0, y: 0 };
  bow.onpointerdown = (e) => {
    bow.setPointerCapture(e.pointerId);
    at.x = e.clientX;
    at.y = e.clientY;
    ctx.input.state.bow = true;
  };
  bow.onpointermove = (e) => {
    if (!ctx.input.state.bow) return;
    ctx.input.aimBy(e.clientX - at.x, e.clientY - at.y);
    at.x = e.clientX;
    at.y = e.clientY;
  };
  bow.onpointerup = bow.onpointercancel = () => {
    ctx.input.state.bow = false;
  };
  const element = h(
    'section.game-hud',
    {},
    chatter,
    cross,
    purse,
    task,
    corner,
    notice,
    h('div.middle', {}, prompt),
    speech,
    jump,
    hail,
    bow,
  );
  let told = 0,
    spoken = 0,
    asked = null,
    seen = '',
    notices = [],
    known = null,
    news = 0;

  const put = (el, words) => {
    if (el.textContent !== words) el.textContent = words;
  };
  function next() {
    const words = notices.shift();
    show(notice, !!words);
    if (words) {
      notice.textContent = words;
      told = TOLD;
    }
  }
  function translate() {
    journal.replaceChildren(h('kbd', {}, 'J'), h('span', {}, gameWord('journal')));
    jump.textContent = gameWord('jump');
    hail.textContent = gameWord('greet');
    bow.textContent = gameWord('bow');
    seen = '';
    if (asked) ask(asked);
  }
  function talk(name, words, extra = '') {
    put(who, name);
    put(said, words);
    put(pay, extra);
    show(speech, true);
  }
  function hush() {
    asked = null;
    spoken = 0;
    show(speech, false);
    onSilent();
  }
  function ask(it) {
    asked = it;
    spoken = 0;
    talk(it.name, it.words, it.pay);
    yes.replaceChildren(h('kbd', {}, 'E'), h('span', {}, it.yes));
    no.replaceChildren(h('kbd', {}, 'X'), ` ${it.no}`);
    answers.hidden = false;
  }

  return {
    element,
    translate,
    ask,
    get asking() {
      return !!asked;
    },
    get noticing() {
      return told > 0;
    },
    get speaking() {
      return !!asked || spoken > 0;
    },
    hush,
    /** Somebody says something that needs no answer. */
    tell(name, words, seconds = 0) {
      asked = null;
      answers.hidden = true;
      talk(name, words);
      spoken = Math.max(SPOKEN.least, words.length / SPOKEN.each + 1.5, seconds + 1);
    },
    /** One after the other; an urgent one is not kept waiting. */
    notice(words, urgent = false) {
      if (urgent) notices = [words];
      else notices.push(words);
      if (urgent || told <= 0) next();
    },
    /** state: { money, xp, read, rank, alarm, task, prompt, breath, pull, onTarget } */
    update(dt, state) {
      if (told > 0 && !(LOW.matches && (asked || spoken > 0)) && (told -= dt) <= 0) next();
      if (spoken > 0 && (spoken -= dt) <= 0) hush();
      put(money, `${state.money} ${gameWord('tanga')}`);
      // title and experience come to mind when they change, and go again
      if (known !== state.xp) {
        news = known === null ? 0 : NEWS;
        known = state.xp;
      }
      purse.classList.toggle('has-news', (news -= dt) > 0);
      purse.classList.toggle('is-read', !!state.read);
      put(rank, say(state.rank.name));
      xp.style.scale = `${state.rank.share.toFixed(3)} 1`;
      show(alarm, state.alarm > 0);
      [...alarm.children].forEach((it, i) => it.classList.toggle('on', i < state.alarm));
      breath.style.scale = `${state.breath.toFixed(3)} 1`;
      corner.classList.toggle('rested', state.breath > 0.99);
      show(prompt, !!state.prompt && !asked);
      if (state.prompt && state.prompt !== seen) {
        seen = state.prompt;
        prompt.replaceChildren(h('kbd', {}, 'E'), h('span', {}, seen));
      }
      const { task: job } = state;
      show(task, !!job);
      if (job) {
        put(title, job.title);
        put(line, job.line);
        put(note, job.note);
        put(far, job.far === null ? '' : gameWord('metres')(Math.round(job.far)));
        put(left, job.left === null ? '' : clockTime(Math.ceil(job.left)));
        left.classList.toggle('short', job.left !== null && job.left < 10);
      }
      show(cross, state.pull > 0);
      cross.classList.toggle('on', state.onTarget);
      cross.style.setProperty('--open', (1 - state.pull).toFixed(3));
      const free = !ctx.player.flying && !asked && ctx.explore.mode !== 'busy';
      show(hail, free);
      show(bow, free);
      show(jump, !!ctx.player.onFoot && ctx.explore.mode === 'foot');
    },
  };
}
