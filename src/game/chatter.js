import { h } from '../ui/dom.js';
import { secondsOf } from '../audio/spoken.js';
import { voiceOf } from '../audio/voices.js';
import { say } from '../explore/words.js';
import { ANSWERS, CHEERS, GREETING, LINES, SCOLDING } from './lines.js';

const HEARD = 6.5,
  CALLED = 7.5,
  SCOLDED = 3.4; // metres to somebody who remarks on you, whom you greet, and past whom you gallop
const REST = { least: 7, more: 9 },
  SHOWN = { least: 2.4, each: 12, more: 1, over: 0.6 }; // seconds; letters said in one, and how long the words outlast the voice
const ANSWER = 1.4; // seconds after your greeting, once it has been heard
const MOST = 3,
  XP = 2;

const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** What people in the street say to you, in small signs above their heads. */
export function createChatter(ctx, { marks, scene, busy, reading, hero, onGreeted }) {
  const element = h('div.chatter', { ariaHidden: 'true' }),
    shown = [],
    known = new Set(),
    told = [];
  let rest = 5,
    scold = 0,
    answer = null;

  const flat = (p) => Math.hypot(p.x - ctx.player.position.x, p.z - ctx.player.position.z);
  const near = (reach) =>
    (ctx.modules.people?.people ?? [])
      .filter((p) => !p.hidden && !p.hero && !p.company && flat(p) < reach)
      .sort((a, b) => flat(a) - flat(b));

  function drop(it) {
    it.el.remove();
    ctx.events.emit('voice end', it.who);
    shown.splice(shown.indexOf(it), 1);
    if (it.held) ctx.modules.people.release(it.person);
  }
  function dropAll() {
    for (const it of [...shown]) drop(it);
  }
  /** person: null for yourself. */
  function bubble(person, words, { turns = false } = {}) {
    for (const old of shown.filter((it) => it.person === person)) drop(old);
    if (shown.length >= MOST) drop(shown[0]);
    const line = say(words),
      one = person ?? hero(),
      spoken = secondsOf(line, { voice: voiceOf(one), seed: 11 + (one?.id ?? 0) });
    const it = {
      person,
      el: h(`p${person ? '' : '.own'}`, {}, line),
      who: person ?? 'you',
      left: spoken ? Math.max(SHOWN.least, spoken + SHOWN.over) : Math.max(SHOWN.least, line.length / SHOWN.each + SHOWN.more),
      held: false,
    };
    if (person && turns && !person.puppet) {
      ctx.modules.people.talk(person, { seconds: spoken || it.left });
      it.held = true;
    }
    element.append(it.el);
    shown.push(it);
    ctx.events.emit('voice', {
      text: line,
      who: it.who,
      person: one,
      at: person ? { x: person.x, y: person.y + 1.5, z: person.z } : undefined,
      level: person ? 0.2 : 0.1,
      toYou: true,
    });
  }
  /** A line that suits the moment and was not heard just now. */
  function fitting(lines) {
    const now = scene(),
      some = lines.filter((it) => (!it.when || it.when(now)) && !told.includes(it));
    // what belongs to this very moment goes before small talk
    const special = some.filter((it) => it.when),
      line = special.length && Math.random() < 0.7 ? pick(special) : pick(some);
    if (!line) {
      told.length = 0;
      return null;
    }
    told.push(line);
    if (told.length > 12) told.shift();
    return typeof line.text === 'function' ? line.text(now) : line.text;
  }

  function place(it) {
    const { player } = ctx,
      p = it.person,
      at = p
        ? { x: p.x, y: (p.eyes?.y ?? p.y + 1.6) + 0.42, z: p.z }
        : { x: player.position.x, y: player.position.y + (player.onFoot ? 2.05 : 3.3), z: player.position.z };
    const { x, y, ahead } = marks.project(at),
      wide = (it.wide ||= it.el.offsetWidth / 2 + 8),
      high = (it.high ||= it.el.offsetHeight + 8);
    it.el.classList.toggle('shown', ahead && x > 0 && x < innerWidth && y > 0 && y < innerHeight && (!p || flat(p) < 16));
    it.el.style.transform = `translate(${Math.max(wide, Math.min(innerWidth - wide, x)).toFixed(1)}px, ${Math.max(high, y).toFixed(1)}px) translate(-50%, -100%)`;
  }

  return {
    element,
    bubble,
    /** Q: a greeting for the nearest person. Returns false when nobody is there. */
    greet() {
      const [person] = near(CALLED);
      if (!person || answer || busy() || ctx.player.flying) return false;
      dropAll();
      bubble(null, GREETING);
      const first = !known.has(person.id);
      known.add(person.id);
      rest = REST.least;
      answer = {
        left: ANSWER,
        say() {
          if (person.hidden || flat(person) > 14) return;
          bubble(person, first ? (fitting(ANSWERS) ?? CHEERS[0]) : pick(CHEERS), { turns: true });
          if (first) onGreeted(XP);
        },
      };
      return true;
    },
    /** After a good shot. */
    cheer() {
      for (const p of near(24).slice(0, 2)) bubble(p, pick(CHEERS), { turns: true });
    },
    update(dt) {
      for (const it of [...shown]) {
        if ((it.left -= dt) <= 0) drop(it);
        else place(it);
      }
      const { player } = ctx;
      scold -= dt;
      rest -= dt;
      // whoever talks to you in earnest, or plays with you, is not interrupted
      if (busy()) {
        answer = null;
        dropAll();
        return;
      }
      if (answer && (answer.left -= dt) <= 0) {
        const { say: reply } = answer;
        answer = null;
        reply();
      }
      if (player.flying) return;
      if (!player.onFoot && player.speed > 5 && scold <= 0) {
        const [p] = near(SCOLDED);
        if (p) {
          scold = 6;
          rest = REST.least;
          dropAll();
          bubble(p, pick(SCOLDING));
        }
      } else if (rest <= 0 && !reading() && Math.abs(player.speed) < 3.2 && !shown.length) {
        rest = REST.least + Math.random() * REST.more;
        const free = near(HEARD).filter((p) => !p.puppet && !p.speaking),
          words = free.length ? fitting(LINES) : null;
        if (words) bubble(pick(free.slice(0, 3)), words, { turns: player.onFoot && Math.random() < 0.6 });
      }
    },
  };
}
