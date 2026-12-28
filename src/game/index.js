import './game.css';
import { secondsOf } from '../audio/spoken.js';
import { say } from '../explore/words.js';
import { nextPlace } from '../places/index.js';
import { store } from '../ui/dom.js';
import { onLanguage, text } from '../ui/text.js';
import { createBow } from './bow.js';
import { createBreakables } from './breakables.js';
import { createCast } from './cast.js';
import { createChatter } from './chatter.js';
import { createDay } from './day.js';
import { dyeable } from './dyes.js';
import { createTrade, ends, GOODS } from './goods.js';
import { createHero } from './hero.js';
import { createGameHud } from './hud.js';
import { groundsOf } from './jobs/grounds.js';
import { JOBS } from './jobs/index.js';
import { createJournal } from './journal.js';
import { createMarks } from './marks.js';
import { createMinimap } from './minimap.js';
import { createNav } from './nav.js';
import { ABOUT } from './play/about.js';
import { createPlays } from './play/index.js';
import { createRunner } from './runner.js';
import { createSave } from './save.js';
import { createStall } from './stall.js';
import { createThread } from './thread.js';
import { createWatch } from './watch.js';
import { gameWord } from './words.js';

const SPEAK = { camel: 4.4, foot: 2.9 },
  LEAVE = 8; // metres to somebody with work, and from which a question is dropped
const PURSE = { reach: 1.7, money: 12, xp: 5 };
const AGAIN = 0.4; // share of the pay for a job done before
const MEDALS = [
  ['gold', 0.62, 1.5],
  ['silver', 0.8, 1.2],
  ['bronze', 1, 1],
]; // share of the time allowed, and what it does to the pay
const WATCHED = new Set(['tashkent', 'inn', 'samarkand']);
const STORY_PARTS = 5; // before the last one
const SIDE_JOBS = 1; // that the guide proposes after the letter, before the traditional game and the road
const HINTED = { gourd: 26, person: 5 }; // metres at which a hint about the bow or about greeting helps

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** The game: work and money, races, the town guard, a shop, and a letter that has to reach Samarkand. See docs/GAME.md. */
export async function create(ctx) {
  const { THREE, place } = ctx,
    plan = JOBS[place.id],
    save = createSave(),
    nav = createNav(ctx.collision),
    object = new THREE.Group();
  const names = Object.keys(plan.people),
    cast = createCast(ctx, { givers: Object.values(plan.people), audience: plan.games.flatMap((it) => it.audience), nav });
  const persons = Object.fromEntries(names.map((id, i) => [id, Object.assign(cast.workers[i], { title: plan.people[id].name })]));
  const marks = createMarks(ctx),
    thread = createThread(ctx, { nav, glow: marks.glow }),
    hero = createHero(ctx, cast, save);
  const breakables = await createBreakables(ctx, {
    onBreak(n) {
      if (WATCHED.has(place.id)) watch.offend(n * 0.4);
    },
  });
  const watch = createWatch(ctx, { cast, nav, hear: { alarm: (words) => hud.notice(words, true), fine } });
  const lanes = plan.jobs.flatMap((job) => job.steps.filter((step) => step.do === 'race').map((step) => step.gates));
  const bow = await createBow(ctx, {
    breakables,
    lanes,
    away: plan.games.map(({ at: [x, z], clear = 9 }) => ({ x, z, r: clear })),
    hear: { hit: shot, people: () => hud.notice(gameWord('people'), true) },
  });
  const trade = createTrade(save, place.id),
    day = createDay(ctx, { onHour: (hour) => hud.notice(gameWord(hour)) }),
    rumours = new Set();
  const chatter = createChatter(ctx, {
    marks,
    scene,
    busy: () => hud.speaking || play.on || ctx.explore.mode === 'busy',
    reading: () => hud.noticing,
    hero: () => cast.heroes.find(({ robe }) => robe === save.state.robe),
    onGreeted: (xp) => pay(0, xp),
  });
  ctx.modules.people?.avoid?.(groundsOf(ctx.place.id));
  const play = await createPlays(ctx, { cast, hero, plans: plan.games, persons, save, hear: { pay } });
  const camelCloth = [],
    root = document.getElementById('ui');
  ctx.modules.camel?.object.traverse((o) => {
    if (o.name === 'tack' && o.material) camelCloth.push(o.material);
  });
  const carpetCloth = new Set();
  ctx.modules.carpet?.object.getObjectByName('carpet')?.traverse((o) => {
    if (o.material?.colorNode) carpetCloth.add(o.material);
  });
  const dyeCamel = dyeable(new Set(camelCloth)),
    dyeCarpet = dyeable(carpetCloth);
  let near = null,
    asked = null,
    shown = null,
    placed = false,
    playing = false,
    failed = null,
    idea = null,
    giversClock = 0,
    speaker = null,
    saying = 0;

  const story = plan.jobs.find((job) => job.kind === 'story'),
    beyond = nextPlace(place.id);
  const runner = createRunner(ctx, { cast, marks, persons, bow, hear: { step: () => {}, line, done, fail } });
  const map = createMinimap(ctx, seen, () => thread.points),
    refused = new Set();
  const hud = createGameHud(ctx, {
    map: map.element,
    chatter: chatter.element,
    onUse: () => use(),
    onRefuse: refuse,
    onJournal: () => ctx.events.emit('action', 'journal'),
    onSilent: () => silence(),
  });
  const stall = createStall({
    trade,
    save,
    trader: () => !!near && !!plan.people[near].trades,
    onChange: (pressed) => {
      if (pressed) ctx.explore.tools.sound('coins', { at: ctx.player.position, level: 1.6 });
      journal.refresh(pressed);
    },
    onDeal: ({ better }) => ctx.explore.tools.sound(better > 0 ? 'coins' : 'wood', { at: ctx.player.position, level: 2 }),
  });
  const journal = createJournal(ctx, {
    save,
    map,
    stall,
    running: () => runner.run?.job ?? null,
    onShow(job) {
      shown = job;
    },
    onFind(game) {
      shown = null;
      idea = toGame(game);
    },
    onGiveUp: () => runner.stop(),
    onDress: dress,
    onToggle: () => ctx.events.emit('reading', journal.open),
  });
  object.name = 'game';
  object.add(marks.object, thread.object, breakables.object, bow.object, play.object);

  /** Puts on what was chosen in the shop. */
  function dress() {
    idea = null;
    dyeCamel(save.state.cloth);
    dyeCarpet(save.state.carpet);
    if (ctx.rider) ctx.rider.state.stamina = 1 + save.state.breath * 0.6;
  }
  function pay(money, xp) {
    const { level } = save.rank;
    save.earn(money, xp);
    if (money > 0) {
      hud.notice(gameWord('earned')(money));
      ctx.explore.tools.sound('coins', { at: ctx.player.position, level: 2 });
    }
    if (save.rank.level > level) hud.notice(gameWord('rank')(say(save.rank.name)));
  }
  function fine(most) {
    const money = Math.min(most, save.state.money);
    save.earn(-money);
    return money;
  }
  /** Which recordings belong to somebody. */
  const own = (person) => ({ speaker: `${place.id}.${names.find((id) => persons[id] === person) ?? 'thief'}` });
  /** What somebody says to you, seen and heard. Without a person it is only written. */
  function voice(person, words) {
    speaker = person;
    if (!person) return;
    person.speaking = true;
    saying = secondsOf(words, own(person)) || words.length / 12;
    ctx.events.emit('voice', { text: words, person, ...own(person), at: { x: person.x, y: person.y + 1.5, z: person.z }, earnest: true });
  }
  function silence() {
    if (!speaker) return;
    speaker.speaking = false;
    speaker = null;
    ctx.events.emit('voice end');
  }
  function tell(person, words) {
    silence();
    hud.tell(person?.title ? say(person.title) : '', words, person ? secondsOf(words, own(person)) : 0);
    voice(person, words);
  }
  function line(person, words) {
    tell(person, say(words));
  }
  function done(job, seconds) {
    const before = save.state.done[job.id],
      giver = persons[job.giver],
      timed = ['race', 'flight', 'archery'].includes(job.kind);
    const [medal, , more] = timed ? (MEDALS.find(([, share]) => seconds <= job.seconds * share) ?? MEDALS[2]) : [null, 0, 1];
    save.finish(job.id, timed ? seconds : null);
    tell(giver, say(job.thanks));
    if (medal) hud.notice(`${gameWord(medal)}: ${seconds.toFixed(1)} s`);
    pay(Math.round(job.pay * more * (before ? AGAIN : 1)), Math.round(job.pay * (before ? 0.2 : 1)));
    shown = null;
    failed = null;
    ctx.events.emit('job done', { id: job.id, seconds });
  }
  function fail(job, why) {
    tell(persons[job.giver], gameWord(why));
    failed = { job, left: 12 };
  }

  /** A gourd has been hit. Each pays once, so that nobody grows rich on one pole. */
  function shot(gourd, first) {
    chatter.cheer();
    if (first) pay(3, 2);
  }
  /** What people know about you and about the moment. */
  function scene() {
    const purse = plan.purses.findIndex((_, i) => !save.state.purses.includes(`${place.id}.${i}`) && !rumours.has(i));
    return {
      place: place.id,
      hour: ctx.sky.time,
      robe: save.state.robe,
      loads: trade.total(),
      alarm: watch.alarm,
      onFoot: ctx.player.onFoot,
      storm: ctx.sky.weather.dust > 0.15,
      tip: tips.length ? tips[Math.floor(Math.random() * tips.length)] : null,
      purse: purse >= 0 ? { tell: () => rumours.add(purse) } : null,
    };
  }
  const tips = GOODS.map((good) => ({ name: good.name, ...ends(good) })).filter(({ cheap }) => cheap === place.id);

  const open = (job) =>
    job.kind !== 'story' ||
    place.id !== 'samarkand' ||
    Object.keys(save.state.done).filter((id) => id.endsWith('.story') && id !== job.id).length >= STORY_PARTS;
  const jobOf = (id) => plan.jobs.find((job) => job.giver === id);

  function ask(job, aloud = true) {
    asked = job;
    if (!open(job)) {
      asked = null;
      tell(persons[job.giver], say(job.early));
      return;
    }
    hud.ask({
      name: say(persons[job.giver].title),
      words: say(job.offer),
      yes: gameWord('accept'),
      no: gameWord('refuse'),
      pay: `${gameWord('reward')} ${Math.round(job.pay * (save.state.done[job.id] ? AGAIN : 1))} ${gameWord('tanga')}`,
    });
    if (aloud) {
      silence();
      voice(persons[job.giver], say(job.offer));
    }
  }
  function accept() {
    const job = asked;
    asked = null;
    shown = null;
    failed = null;
    hud.hush();
    runner.start(job);
  }
  function refuse() {
    if (asked) {
      refused.add(asked.id);
      if (shown === asked) shown = null;
    }
    asked = failed = null;
    hud.hush();
  }
  /** What the E key means here. Returns false when it means nothing to the game. */
  function use() {
    if (journal.open) return true;
    if (asked) {
      accept();
      return true;
    }
    if (failed) {
      const { job } = failed;
      asked = job;
      accept();
      return true;
    }
    if (!near) return false;
    if (plan.people[near].plays) {
      hud.hush();
      play.open(near);
      return true;
    }
    if (plan.people[near].trades) {
      journal.turnTo('trade');
      ctx.events.emit('action', 'journal');
      return true;
    }
    ask(jobOf(near));
    return true;
  }

  /** The nearest person with work, when you are close and slow enough to talk. */
  function look() {
    const { player, explore } = ctx,
      reach = player.onFoot ? SPEAK.foot : SPEAK.camel,
      before = near;
    near = null;
    if (runner.run || player.flying || explore.mode === 'busy' || Math.abs(player.speed) > 2.4) return;
    let least = reach;
    for (const id of names) {
      const d = flat(persons[id], player.position);
      if (d < least && (jobOf(id) || plan.people[id].trades || plan.people[id].plays)) {
        least = d;
        near = id;
      }
    }
    if (near && near !== before && jobOf(near)) ctx.events.emit('voice soon', { text: jobOf(near).offer, ...own(persons[near]) });
  }

  /** Everything the maps show. */
  function seen() {
    const list = [];
    if (!runner.run)
      for (const id of names) if (jobOf(id)) list.push({ ...pointOf(persons[id]), kind: jobOf(id).kind === 'story' ? 'story' : 'giver' });
    for (const id of names)
      if (plan.people[id].trades || plan.people[id].plays)
        list.push({ ...pointOf(persons[id]), kind: plan.people[id].plays ? 'play' : 'trader' });
    for (const i of rumours)
      if (!save.state.purses.includes(`${place.id}.${i}`)) list.push({ x: plan.purses[i][0], z: plan.purses[i][1], kind: 'giver' });
    for (const p of bow.poles) if (p.whole) list.push({ x: p.x, z: p.z, kind: 'gourd' });
    const goal = whereTo();
    if (goal) list.push({ ...pointOf(goal), kind: goal === ctx.layout.exit ? 'exit' : 'goal' });
    for (const p of watch.guards) list.push({ ...pointOf(p), kind: 'guard' });
    if (ctx.player.onFoot) list.push({ ...pointOf(ctx.rider.state.position), kind: 'camel' });
    return list;
  }
  const pointOf = ({ x, z }) => ({ x, z });
  const storyDone = () => !!save.state.done[story.id];
  function whereTo() {
    if (runner.run) return runner.goal;
    if (shown) return persons[shown.giver];
    if (!idea || idea.over()) idea = proposal();
    return idea?.goal ?? null;
  }
  const titleOf = (id) => say(ABOUT[id].title);
  const toGame = ({ id, host }) => ({
    goal: persons[host],
    words: gameWord('playIt')(titleOf(id)),
    over: () => play.on && play.plan.host === host,
  });
  /** What to do next when you have not chosen anything: the letter, some work nearby, the traditional game, and then the road. */
  function proposal() {
    const { done, games } = save.state,
      undone = plan.jobs.filter((job) => !done[job.id] && !refused.has(job.id) && open(job)),
      sides = undone.filter((job) => job !== story);
    const visit = (job) => ({
      goal: persons[job.giver],
      words: gameWord('visit')(say(persons[job.giver].title)),
      over: () => !!done[job.id] || refused.has(job.id),
    });
    if (undone.includes(story)) return visit(story);
    const wanted = beyond ? SIDE_JOBS - plan.jobs.filter((job) => job !== story && done[job.id]).length : Infinity;
    if (sides.length && wanted > 0)
      return visit(
        sides.reduce((a, b) => (flat(persons[a.giver], ctx.player.position) <= flat(persons[b.giver], ctx.player.position) ? a : b)),
      );
    if (!plan.games.some(({ id }) => id in games)) return toGame(plan.games[0]);
    return storyDone() && beyond ? { goal: ctx.layout.exit, words: gameWord('rideOn')(text('stops')[beyond]), over: () => false } : null;
  }
  function task() {
    const goal = whereTo(),
      far = goal ? flat(goal, ctx.player.position) : null;
    if (runner.run) {
      const { job } = runner.run;
      return { title: say(job.title), line: runner.text, note: runner.note, left: runner.left, far };
    }
    if (shown && !asked) return { title: '', line: gameWord('visit')(say(persons[shown.giver].title)), note: '', left: null, far };
    if (goal && !play.on && !asked) return { title: '', line: idea.words, note: '', left: null, far };
    return null;
  }

  function findPurses() {
    if (ctx.player.flying) return;
    plan.purses.forEach(([x, z], i) => {
      const id = `${place.id}.${i}`;
      if (save.state.purses.includes(id) || flat({ x, z }, ctx.player.position) > PURSE.reach) return;
      save.state.purses.push(id);
      hud.notice(gameWord('purse'));
      pay(PURSE.money, PURSE.xp);
    });
  }
  function settle() {
    placed = true;
    for (const id of names) {
      const { x, z, heading } = plan.people[id],
        at = { x, z };
      ctx.collision.resolve(at, 0.45);
      cast.place(persons[id], at.x, at.z, heading);
      persons[id].start = { ...at, heading };
    }
    play.settle();
    ctx.collision.add(names.map((id) => ({ type: 'circle', x: persons[id].x, z: persons[id].z, r: 0.3 })));
    dress();
  }
  /** The first ride begins behind the camel. */
  function welcome() {
    playing = true;
    if (ctx.rig && store.get('view', 'behind') === 'behind' && ctx.rig.view !== 'behind') {
      ctx.rig.set('behind');
      ctx.events.emit('view', 'behind');
    }
    if (save.state.met) return;
    save.state.met = true;
    save.keep();
  }

  root.prepend(hud.element, play.element, journal.element);
  hud.translate();
  onLanguage(() => {
    idea = null;
    hud.translate();
    journal.translate();
    play.translate();
    if (asked) ask(asked, false);
  });
  ctx.events.on('ride', welcome);
  ctx.events.on('view', (view) => {
    if (playing) store.set('view', view);
  });
  ctx.events.on('leave', () => runner.stop());
  ctx.events.on('action', (action) => {
    if (action === 'journal' && (journal.open || !ctx.paused)) {
      journal.toggle();
      if (!save.state.read) {
        save.state.read = true;
        save.keep();
      }
    }
    if (action === 'greet' && !ctx.paused) chatter.greet();
    if (action === 'refuse' && (asked || failed)) refuse();
  });

  const api = {
    object,
    people: cast.people,
    use,
    refuse,
    save,
    runner,
    watch,
    breakables,
    persons,
    plan,
    nav,
    hero,
    bow,
    trade,
    day,
    chatter,
    play,
    thread,
    close: journal.close,
    get open() {
      return journal.open;
    },
    /** What the hints for newcomers want to know. */
    get around() {
      const { position } = ctx.player,
        within = (list, reach) => list.some((it) => flat(it, position) < reach);
      return {
        thread: thread.object.visible,
        gourd: within(
          bow.poles.filter((it) => it.whole),
          HINTED.gourd,
        ),
        pull: bow.pull > 0,
        person: within(
          (ctx.modules.people?.people ?? []).filter((p) => !p.hidden && !p.hero),
          HINTED.person,
        ),
        worked: Object.keys(save.state.done).length > 0,
      };
    },
    /** A question waits for an answer. */
    get busy() {
      return !!asked || play.on;
    },
    get prompt() {
      return near && !asked && !play.on
        ? plan.people[near].plays
          ? gameWord('playIt')(titleOf(play.of(near).plan.id))
          : gameWord('talk')(say(persons[near].title))
        : failed
          ? gameWord('again')
          : null;
    },
    start(id) {
      asked = plan.jobs.find((job) => job.id === id);
      accept();
    },
    update(dt) {
      if (!placed) {
        if (!ctx.modules.people?.people.length) return;
        settle();
      }
      hero.update(ctx.paused ? 0 : dt);
      if (ctx.paused) return;
      play.update(dt);
      for (const id of names) {
        if (persons[id].act || play.moves(id)) continue;
        const p = persons[id],
          talks = flat(p, ctx.player.position) < 6;
        if (talks && !p.clipFirst.startsWith('sit')) cast.face(p, ctx.player.position, dt);
        else p.heading += Math.atan2(Math.sin(p.home.heading - p.heading), Math.cos(p.home.heading - p.heading)) * Math.min(1, dt * 2);
        cast.rest(p, dt);
      }
      if (speaker && (saying -= dt) <= 0) speaker.speaking = false;
      runner.update(dt);
      look();
      if (asked && flat(persons[asked.giver], ctx.player.position) > LEAVE) refuse();
      if (failed && (failed.left -= dt) <= 0) failed = null;
      if (WATCHED.has(place.id)) watch.update(dt);
      bow.update(dt, !ctx.player.flying && ctx.explore.mode !== 'busy' && !asked);
      chatter.update(dt);
      day.update(dt);
      breakables.update(dt);
      findPurses();
      if ((giversClock -= dt) <= 0) {
        giversClock = 0.25;
        marks.showGivers(
          runner.run || play.on
            ? []
            : names
                .filter((id) => jobOf(id) || plan.people[id].trades || plan.people[id].plays)
                .map((id) => ({
                  x: persons[id].x,
                  y: persons[id].y,
                  z: persons[id].z,
                  story: jobOf(id)?.kind === 'story',
                  trades: !!plan.people[id].trades,
                  plays: !!plan.people[id].plays,
                })),
        );
        if (runner.run?.plan.do !== 'gather')
          marks.showItems(plan.purses.filter((_, i) => !save.state.purses.includes(`${place.id}.${i}`)).map(([x, z]) => ({ x, z })));
      }
      marks.update(dt);
      const guided = !ctx.player.flying && !play.on && !asked && ctx.explore.mode !== 'busy' && runner.run?.plan.do !== 'shoot';
      thread.update(dt, guided ? whereTo() : null);
      map.update(dt);
      hud.update(dt, {
        money: save.state.money,
        xp: save.state.xp,
        read: save.state.read,
        rank: save.rank,
        alarm: watch.alarm,
        task: task(),
        prompt: api.prompt,
        breath: ctx.rider.state.breath,
        pull: bow.pull,
        onTarget: bow.onTarget,
      });
    },
  };
  ctx.game = api;
  return api;
}
