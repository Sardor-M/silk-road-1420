import { say } from '../explore/words.js';
import { gameWord } from './words.js';

const REACH = { camel: 4.2, foot: 2.8 };
const GATE = { ground: 4.4, sky: 5.2 }; // how near counts as through
const CATCH = { camel: 3.0, foot: 1.9 };
const LEFT = { behind: 16, gone: 60 }; // metres at which somebody you guide calls you back, and gives up running
const FLED = 95; // metres after which a thief is gone
const POTS = 3,
  KNOCK = { speed: 2.6, held: 0.45, rest: 1.2 }; // a knock is a sudden stop: the share of the speed that is left
const ON_GROUND = 3.1; // metres above the ground at which a race star hangs

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const spot = ([x, z]) => ({ x, z });

/** The parts a job is made of. Each has begin, update (true when done), goal and note; all but update may be missing. */
function createSteps({ ctx, cast, marks, persons, bow }) {
  const near = (at, more = 0) =>
    !ctx.player.flying && flat(ctx.player.position, at) < (ctx.player.onFoot ? REACH.foot : REACH.camel) + more;

  /** Stars one after the other, on the ground or in the sky. */
  const course = (points, reach, aboard) => ({
    begin(run) {
      run.gates = points.map((p, i) => {
        const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
        return { ...p, heading: Math.atan2(b.x - a.x, b.z - a.z) };
      });
      run.next = 0;
    },
    update(run) {
      const at = run.gates[run.next],
        p = ctx.player.position;
      marks.showGates(run.gates.slice(run.next, run.next + 3));
      if (!aboard()) return false;
      const high = reach === GATE.sky ? p.y - at.y : 0;
      if (Math.hypot(p.x - at.x, high, p.z - at.z) > reach) return false;
      if (run.next === 0) run.clock = 0;
      run.next++;
      ctx.explore.tools.sound('smallbell', { at: p, level: 2 });
      return run.next === run.gates.length;
    },
    goal: (run) => run.gates[run.next],
    note: (run) => gameWord('gate')(run.next, run.gates.length),
    end() {
      marks.showGates([]);
    },
  });

  return {
    go: ({ at, r = 0 }) => ({ update: () => near(spot(at), r), goal: () => spot(at) }),
    meet: ({ who }) => ({ update: () => near(persons[who], 0.4), goal: () => persons[who], atPerson: true }),
    race: ({ gates }) => ({
      ...course(
        gates.map(([x, z]) => ({ x, z, y: ctx.heightAt(x, z) + ON_GROUND })),
        GATE.ground,
        () => !ctx.player.flying && !ctx.player.onFoot,
      ),
      needs: () => (ctx.player.onFoot || ctx.player.flying ? 'needCamel' : null),
    }),
    sky: ({ gates }) => ({
      ...course(
        gates.map(([x, y, z]) => ({ x, z, y: ctx.heightAt(x, z) + y })),
        GATE.sky,
        () => !!ctx.player.flying,
      ),
      needs: () => (ctx.player.flying ? null : 'needCarpet'),
    }),
    gather: ({ at }) => ({
      begin(run) {
        run.left = at.map(spot);
        run.of = at.length;
      },
      update(run) {
        const i = run.left.findIndex((it) => near(it, -0.6));
        if (i >= 0) {
          ctx.explore.tools.sound('take', { at: ctx.player.position });
          run.left.splice(i, 1);
        }
        marks.showItems(run.left);
        return !run.left.length;
      },
      goal: (run) =>
        run.left.reduce((best, it) => (best && flat(best, ctx.player.position) < flat(it, ctx.player.position) ? best : it), null),
      note: (run) => gameWord('found')(run.of - run.left.length, run.of),
      end() {
        marks.showItems([]);
      },
    }),
    shoot: ({ count }) => ({
      begin(run) {
        bow.renew();
        run.from = bow.hits;
      },
      update(run) {
        if (run.clock === null && bow.pull) run.clock = 0;
        if (!bow.left) bow.renew();
        return bow.hits - run.from >= count;
      },
      goal: () => bow.nearest(),
      needs: (run) =>
        bow.hits === run.from && !bow.pull ? (document.getElementById('ui').classList.contains('uses-touch') ? 'holdBow' : 'holdG') : null,
      note: (run) => gameWord('shots')(bow.hits - run.from, count),
    }),
    chase: ({ from, route, pace = 3.9 }) => ({
      begin(run) {
        run.thief = cast.spare.thief;
        run.leg = 0;
        run.runs = false;
        cast.place(run.thief, ...from, Math.atan2(route[0][0] - from[0], route[0][1] - from[1]));
      },
      update(run, dt) {
        const { thief } = run,
          d = flat(thief, ctx.player.position);
        if (d < 13) run.runs = true;
        if (!run.runs) {
          cast.rest(thief, dt);
          return false;
        }
        // a thief who looks back slows down, so that nobody loses the trail at once
        if (cast.send(thief, spot(route[run.leg]), d > 26 ? pace * 0.62 : pace, dt) < 1.6) run.leg = (run.leg + 1) % route.length;
        if (d > FLED) run.failed = 'lost';
        return !ctx.player.flying && d < (ctx.player.onFoot ? CATCH.foot : CATCH.camel);
      },
      goal: (run) => run.thief,
      end(run) {
        if (run.thief) setTimeout(() => cast.hide(run.thief), 2500);
      },
    }),
    escort: ({ who, from, to }) => ({
      begin(run) {
        run.guest = cast.spare[who];
        run.follows = false;
        cast.place(run.guest, ...from);
      },
      update(run, dt) {
        const { guest } = run,
          d = flat(guest, ctx.player.position);
        run.follows ||= near(guest);
        if (!run.follows || ctx.player.flying || d > LEFT.gone) {
          cast.rest(guest, dt);
          return false;
        }
        if (d > 2.2) cast.send(guest, ctx.player.position, d > 9 ? 4.4 : d > 5 ? 3.6 : 1.7, dt);
        else {
          cast.rest(guest, dt);
          cast.face(guest, ctx.player.position, dt);
        }
        return flat(guest, spot(to)) < 5.5;
      },
      goal: (run) => (run.follows && flat(run.guest, ctx.player.position) < LEFT.behind ? spot(to) : run.guest),
      end(run) {
        if (run.guest) setTimeout(() => cast.hide(run.guest), 4000);
      },
    }),
  };
}

/** Carries one job from its first step to its pay. hear: { step, line, done, fail } are told what happens. */
export function createRunner(ctx, { cast, marks, persons, bow, hear }) {
  const make = createSteps({ ctx, cast, marks, persons, bow });
  let run = null;

  function begin(i) {
    const plan = run.job.steps[i];
    run.end?.();
    const step = make[plan.do](plan);
    Object.assign(run, { i, plan, step, end: () => step.end?.(run) });
    step.begin?.(run);
    hear.step(run);
  }
  function stop() {
    if (!run) return;
    run.end?.();
    marks.showGoal(null);
    run = null;
  }
  function fail(why) {
    const { job } = run;
    stop();
    hear.fail(job, why);
  }
  /** Three pots hang from the saddle, and every hard knock breaks one. */
  function carry(dt) {
    const {
        blocked,
        speed,
        position: { x, z },
      } = ctx.rider.state,
      was = run.was ?? { x, z, speed };
    const went = dt > 0 ? Math.hypot(x - was.x, z - was.z) / dt : speed;
    run.was = { x, z, speed };
    run.shaken = Math.max(0, (run.shaken ?? 0) - dt);
    if (ctx.player !== ctx.rider.state || run.shaken || !blocked || was.speed < KNOCK.speed || went > was.speed * KNOCK.held) return;
    run.shaken = KNOCK.rest;
    run.pots--;
    ctx.explore.tools.sound('pottery', { at: ctx.player.position, level: 2.2, rate: 1.2 });
    if (run.pots <= 0) fail('broken');
  }

  return {
    get run() {
      return run;
    },
    /** Seconds left, or null without a limit. Races count from their first star, archery from the first shot. */
    get left() {
      return run?.job.seconds && run.clock !== null ? Math.max(0, run.job.seconds - run.clock) : null;
    },
    start(job) {
      stop();
      run = { job, clock: ['race', 'sky', 'shoot'].includes(job.steps[0].do) ? null : 0, pots: job.fragile ? POTS : 0 };
      begin(0);
    },
    stop,
    get goal() {
      return run?.step.goal?.(run) ?? null;
    },
    get note() {
      if (!run) return '';
      const needs = run.step.needs?.(run);
      if (needs) return gameWord(needs);
      return run.job.fragile ? gameWord('whole')(run.pots) : (run.step.note?.(run) ?? '');
    },
    get text() {
      return run ? say(run.plan.text) : '';
    },
    update(dt) {
      if (!run || ctx.explore.mode === 'busy') return;
      if (run.clock !== null) run.clock += dt;
      if (run.job.seconds && run.clock > run.job.seconds) {
        fail('late');
        return;
      }
      if (run.job.fragile) {
        carry(dt);
        if (!run) return;
      }
      const finished = run.step.update(run, dt);
      if (run.failed) {
        fail(run.failed);
        return;
      }
      const goal = run.step.goal?.(run);
      const gates = run.plan.do === 'race' || run.plan.do === 'sky',
        moving = run.plan.do === 'chase' || run.plan.do === 'gather';
      marks.showGoal(goal && !gates && !moving ? goal : null);
      if (!finished) return;
      const { plan, i, job, clock } = run;
      if (plan.line) hear.line(persons[plan.who] ?? run.thief ?? null, plan.line);
      if (i + 1 < job.steps.length) {
        begin(i + 1);
        return;
      }
      stop();
      hear.done(job, clock ?? 0);
    },
  };
}
