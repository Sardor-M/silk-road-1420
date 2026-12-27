/**
 * Plays every job of a place the way a visitor would, three times as fast, and tells how long each took.
 *   node tools/game/play.mjs [place or job ...]      SHOTS=folder saves a picture in the middle of each job
 */
import { SITE, openBrowser } from '../browser.mjs';

const PLACES = ['tashkent', 'river', 'steppe', 'inn', 'pass', 'samarkand'],
  FASTER = 3,
  LONGEST = 170;
const words = process.argv.slice(2),
  chosen = words.length ? [...new Set(words.map((w) => w.split('.')[0]))] : PLACES;
const wanted = ({ id }) => !words.length || words.includes(id) || words.includes(id.split('.')[0]);

/** Frames that seem to come from a slower world, so that the clock of the page runs ahead. */
function hurry(times) {
  const real = window.requestAnimationFrame.bind(window),
    began = performance.now();
  window.requestAnimationFrame = (fn) => real((now) => fn(began + (now - began) * times));
}

/** A rider made of a few lines: looks for the way, turns toward it and gallops where it is straight. */
async function hire() {
  const { createNav } = await import('/src/game/nav.js'),
    nav = createNav(window.__app.ctx.collision, 1.0);
  const { ctx } = window.__app,
    { game, input } = ctx,
    clamp = (v, k = 1) => Math.max(-k, Math.min(k, v)),
    wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const bot = { on: false, t: 0, way: [], plan: 0, stuck: 0 },
    update = input.update.bind(input);
  window.__bot = bot;
  input.update = (dt, paused) => {
    update(dt, paused);
    if (!bot.on || paused) return;
    bot.t += dt;
    const goal = game.runner.goal,
      p = ctx.player.position;
    if (!goal) {
      ctx.drive = { throttle: 0, steer: 0 };
      return;
    }
    if (ctx.player.flying) {
      const off = wrap(Math.atan2(goal.x - p.x, goal.z - p.z) - ctx.player.heading),
        rise = goal.y - p.y,
        d = Math.hypot(goal.x - p.x, goal.z - p.z);
      Object.assign(input.state.fly, {
        steer: clamp(off * 1.8),
        climb: clamp(rise * 0.35 * Math.min(1, 25 / (d + 1))),
        slower: Math.abs(off) > 1 && d < 25,
        faster: Math.abs(off) < 0.5 && ctx.player.speed < 13,
        rush: false,
      });
      return;
    }
    const { rider } = ctx;
    if (game.runner.run.plan.do === 'shoot' && Math.hypot(goal.x - p.x, goal.z - p.z) < 26) {
      const { state } = input,
        { x, y, z } = ctx.camera.position,
        e = ctx.camera.matrixWorld.elements,
        far = Math.hypot(goal.x - x, goal.z - z);
      bot.aim = (bot.aim ?? 0) + dt;
      state.lookX += wrap(Math.atan2(goal.x - x, goal.z - z) - Math.atan2(-e[8], -e[10])) * Math.min(1, dt * 5);
      state.lookY = clamp(state.lookY + (Math.atan2(goal.y + 0.2 - y, far) - Math.asin(-e[9])) * Math.min(1, dt * 5), 0.95);
      state.draw = bot.aim < 1.6;
      if (bot.aim > 2.6) bot.aim = 0;
      ctx.drive = { throttle: 0, steer: 0 };
      return;
    }
    bot.plan -= dt;
    if (bot.plan <= 0) {
      bot.way = nav.way(p, goal, 1e6);
      bot.plan = 1;
    }
    while (bot.way.length > 1 && Math.hypot(bot.way[0].x - p.x, bot.way[0].z - p.z) < 3) bot.way.shift();
    const at = bot.way[0] ?? goal,
      off = wrap(Math.atan2(at.x - p.x, at.z - p.z) - rider.state.heading),
      d = Math.hypot(goal.x - p.x, goal.z - p.z);
    bot.stuck = rider.state.blocked && rider.state.speed < 0.5 ? bot.stuck + dt : 0;
    if (bot.stuck > 0.8) bot.back = 1.2;
    bot.back = Math.max(0, (bot.back ?? 0) - dt);
    const back = bot.back > 0;
    ctx.drive = {
      throttle: back ? -1 : 1,
      steer: clamp(off * 2.2) * (back ? -1 : 1),
      hurry: Math.abs(off) < 0.7 && !back,
      gallop: Math.abs(off) < 0.3 && d > 14 && !game.runner.run.job.fragile,
    };
  };
  ctx.events.on('job done', (it) => {
    bot.done = it;
  });
}

async function play(page, job) {
  const began = Date.now();
  const ready = await page.evaluate(async (id) => {
    const { ctx } = window.__app,
      { game, rider } = ctx,
      bot = window.__bot,
      it = game.plan.jobs.find((j) => j.id === id),
      giver = game.persons[it.giver];
    const wait = (ms) =>
      new Promise((r) => {
        setTimeout(r, ms);
      });
    if (id === 'samarkand.story')
      for (const p of ['tashkent', 'river', 'steppe', 'inn', 'pass']) game.save.state.done[`${p}.story`] = { times: 1, best: null };
    game.runner.stop();
    game.refuse();
    const spot = { x: giver.x + Math.sin(giver.heading) * 2.6, z: giver.z + Math.cos(giver.heading) * 2.6 };
    ctx.collision.resolve(spot, 0.9);
    rider.state.position.set(spot.x, ctx.heightAt(spot.x, spot.z), spot.z);
    Object.assign(rider.state, { heading: giver.heading, speed: 0, breath: 1 });
    Object.assign(bot, { on: false, t: 0, done: null, plan: 0, stuck: 0 });
    ctx.drive = { throttle: 0, steer: 0 };
    await wait(500);
    for (let i = 0; i < 40 && !game.prompt; i++) await wait(100);
    if (!game.prompt) return `no invitation from ${it.giver}`;
    game.use();
    await wait(150);
    if (!game.busy) return 'no question was asked';
    game.use();
    if (!game.runner.run) return 'the job did not begin';
    const [first] = it.steps;
    if (first.do === 'sky') {
      const [x, y, z] = first.gates[0],
        [x2, , z2] = first.gates[1];
      ctx.carpet.board({ from: { x: x - (x2 - x) * 0.5, y: ctx.heightAt(x, z) + y, z: z - (z2 - z) * 0.5 }, toward: { x, z } });
    }
    bot.on = true;
    return null;
  }, job.id);
  if (ready) return { id: job.id, failed: ready };
  for (let shot = false; ;) {
    await new Promise((r) => {
      setTimeout(r, 400);
    });
    const now = await page.evaluate(() => {
      const { game, player } = window.__app.ctx,
        b = window.__bot,
        { x, y, z } = player.position;
      return {
        t: b.t,
        done: b.done,
        run: !!game.runner.run,
        at: [x, y, z].map(Math.round),
        step: game.runner.run?.i,
        next: game.runner.run?.next,
        note: game.runner.note,
        said: document.querySelector('.speech .said').textContent,
      };
    });
    if (!shot && now.t > 12 && process.env.SHOTS) {
      shot = true;
      await page.screenshot({ path: `${process.env.SHOTS}/${job.id}.jpg`, type: 'jpeg', quality: 80 });
    }
    if (now.done) return { id: job.id, seconds: now.done.seconds, of: job.seconds };
    const lost = !now.run || now.t > LONGEST || Date.now() - began > 90000;
    if (lost && process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${job.id}-failed.jpg`, type: 'jpeg', quality: 80 });
    if (lost)
      return {
        id: job.id,
        failed: `${now.run ? 'did not finish' : now.said} at ${now.at} step ${now.step} star ${now.next} ${now.note} after ${Math.round(now.t)} s`,
      };
  }
}

let bad = 0;
async function visit(place) {
  const browser = await openBrowser({ protocolTimeout: 100000, defaultViewport: { width: 960, height: 540 } }),
    page = await browser.newPage(),
    errors = [],
    lines = [];
  page.on('pageerror', (e) => {
    const text = String(e.stack || e).slice(0, 300);
    if (!errors.includes(text)) errors.push(text);
  });
  await page.evaluateOnNewDocument(hurry, FASTER);
  const enter = async () => {
    await page.goto(`${SITE}/?place=${place}&bot&game&quality=low`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction('window.__ready', { timeout: 60000 });
    await page.evaluate(hire);
  };
  await enter();
  const jobs = await page.evaluate(() => window.__app.ctx.game.plan.jobs.map(({ id, seconds = null }) => ({ id, seconds })));
  for (const job of jobs.filter(wanted)) {
    // a flight leaves the rider in the air, so the place is entered anew
    if (await page.evaluate(() => window.__app.ctx.player.flying)) await enter();
    const it = await play(page, job);
    if (it.failed) bad++;
    lines.push(it.failed ? `  ${it.id}: FAILED, ${it.failed}` : `  ${it.id}: ${it.seconds.toFixed(1)} s${it.of ? ` of ${it.of}` : ''}`);
  }
  const { money, rank } = await page.evaluate(() => {
    const { save } = window.__app.ctx.game;
    return { money: save.state.money, rank: save.rank.name.en };
  });
  bad += errors.length;
  console.log([`${place}: ${money} tanga, ${rank}`, ...lines, ...errors].join('\n'));
  await browser.close();
}
// three at a time, or the graphics card is asked for too much
const queue = [...chosen];
await Promise.all(
  [0, 1, 2].map(async () => {
    while (queue.length) await visit(queue.shift());
  }),
);
process.exit(bad ? 1 : 0);
