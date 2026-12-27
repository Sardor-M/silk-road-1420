/**
 * Flies the carpet: steps on, flies about with keys pressed at random, sees the guided flight, takes it over, lands and steps off.
 * It fails when the carpet gets stuck, leaves its place or goes through something solid or somebody.
 *   node tools/carpet/test.mjs [place=samarkand] [--seconds 20] [--seed 1] [--query "quality=low"] [--touch]
 */
import { open } from '../explore/browser.mjs';

const args = process.argv.slice(2),
  touch = args.includes('--touch');
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? fallback : args.splice(i, 2)[1];
};
const seconds = Number(opt('seconds', 20)),
  seed = Number(opt('seed', 1)),
  query = opt('query', 'quality=low');
const [place = 'samarkand'] = args.filter((a) => !a.startsWith('--'));
const size = touch ? { width: 390, height: 844, scale: 2, touch: true } : { width: 1000, height: 600 };
const { page, errors, close } = await open(`place=${place}&bot&${query}`, size);
const KEYS = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'KeyC', 'ShiftLeft'];
const STUCK = 6; // metres that must be flown in any four seconds with W pressed

let failed = 0;
function check(what, ok, detail = '') {
  failed += ok ? 0 : 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what} ${detail}`);
}
const sleep = (s) => new Promise((done) => setTimeout(done, s * 1000));
const until = (test, timeout = 15000) =>
  page.waitForFunction(test, { timeout }).then(
    () => true,
    () => false,
  );
const act = (key, name) => (touch ? page.tap(`.touch .round:nth-child(${name})`) : page.keyboard.press(key));
const state = () => page.evaluate(() => window.__app.ctx.carpet.state);

/** Watches every frame from inside the page: walls and people that were hit, late frames, how high and how fast. */
const watch = () =>
  page.evaluate(() => {
    const { ctx } = window.__app;
    const seen = { through: 0, hit: new Set(), where: [], late: 0, frames: 0, top: 0, fast: 0, low: Infinity, bad: 0 };
    const people = ctx.modules.people?.people ?? [],
      HALF = 0.75;
    let last = performance.now();
    window.__seen = seen;
    const look = (now) => {
      const { player: p, carpet } = ctx,
        { x, y, z } = p.position;
      seen.frames++;
      if (now - last > 50) seen.late++;
      last = now;
      if (![x, y, z, p.heading, p.speed].every(Number.isFinite)) seen.bad++;
      if (p.flying && carpet.state !== 'landing') {
        if (carpet.space.ready && !carpet.space.free(x, y, z)) {
          seen.through++;
          if (seen.where.length < 6) seen.where.push([x, y, z].map(Math.round));
        }
        for (const q of people) {
          const { eyes } = q;
          if (Math.hypot(eyes.x - x, eyes.z - z) < HALF && eyes.y > y - 0.1 && q.y < y + 1) seen.hit.add(q);
        }
        const high = y - ctx.heightAt(x, z);
        seen.top = Math.max(seen.top, high);
        seen.low = Math.min(seen.low, high);
        seen.fast = Math.max(seen.fast, p.speed);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
const spot = () =>
  page.evaluate(() => {
    const { ctx } = window.__app,
      { x, y, z } = ctx.player.position,
      { range } = ctx.carpet;
    const out = Math.max(range.minX - x, x - range.maxX, range.minZ - z, z - range.maxZ);
    return { x, y, z, out, way: ctx.player.distance };
  });

function numbers(start) {
  let s = start;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

async function flyAbout() {
  const random = numbers(seed * 7919),
    held = new Set();
  let least = Infinity,
    furthest = -Infinity,
    slow = '';
  for (let t = 0; t < seconds; t += 4) {
    const from = await spot();
    for (let i = 0; i < 5; i++) {
      const key = KEYS[Math.floor(random() * KEYS.length)];
      if (held.has(key)) {
        await page.keyboard.up(key);
        held.delete(key);
      } else {
        await page.keyboard.down(key);
        held.add(key);
      }
      if (held.has('KeyS') && random() < 0.7) {
        await page.keyboard.up('KeyS');
        held.delete('KeyS');
      }
      await page.keyboard.down('KeyW');
      held.add('KeyW');
      await sleep(0.8);
      furthest = Math.max(furthest, (await spot()).out);
    }
    const to = await spot();
    if (to.way - from.way < least) {
      least = to.way - from.way;
      slow = [to.x, to.y, to.z].map(Math.round).join();
    }
  }
  for (const key of held) await page.keyboard.up(key);
  check('never gets stuck', least > STUCK, `at least ${least.toFixed(1)} m in 4 s, there at ${slow}`);
  check('stays with its place', furthest < 41, `${furthest.toFixed(0)} m past the line`);
}

async function land(what, limit) {
  const start = Date.now();
  // while the flight shows the place, its own button to land is the first
  await act('KeyF', (await page.evaluate(() => window.__app.ctx.explore.mode === 'tour')) ? 1 : 2);
  const down = await until(() => window.__app.ctx.explore.mode === 'foot', limit),
    { x, y, z } = await spot();
  check(what, down, `${await state()} after ${((Date.now() - start) / 1000).toFixed(1)} s at ${[x, y, z].map(Math.round)}`);
}

try {
  check('the place is read', await until(() => window.__app.ctx.carpet?.space.ready, 40000));
  await watch();
  await act('KeyF', touch ? 4 : 0);
  check('steps on', await until(() => window.__app.ctx.explore.mode === 'carpet'), await state());
  await flyAbout();
  await page.evaluate(() => window.__app.ctx.carpet.tour(window.__app.ctx.place.id));
  check('shows around', await until(() => window.__app.ctx.carpet.progress > 0.12, 20000), await state());
  await page.keyboard.down('KeyW');
  await sleep(0.4);
  await page.keyboard.up('KeyW');
  check('can be taken over', (await state()) === 'flying');
  await land('lands after taking over', 9000);
  await act('KeyF', 1);
  await until(() => window.__app.ctx.explore.mode === 'carpet');
  await page.evaluate(() => {
    const { carpet, place, player } = window.__app.ctx;
    carpet.tour(place.id, {
      onward: true,
      onEnd: () => {
        window.__ended = player.speed;
      },
    });
  });
  check('goes on to its end', await until(() => window.__ended, 60000), await state());
  const last = await page.evaluate(() => window.__ended);
  check('leaves at full speed', last > 25 || place === 'samarkand', `${last.toFixed(0)} m/s`);
  await land('lands', 9000);
  await page.keyboard.down('KeyW');
  await sleep(1);
  await page.keyboard.up('KeyW');
  check('walks on', await page.evaluate(() => window.__app.ctx.player.onFoot === true));
  await act('KeyF', 1);
  check('steps on again', await until(() => window.__app.ctx.explore.mode === 'carpet'), await state());
  const seen = await page.evaluate(() => ({ ...window.__seen, hit: window.__seen.hit.size }));
  check('never through anything', seen.through === 0, `${seen.through} frames ${JSON.stringify(seen.where)}`);
  check('never through anybody', seen.hit === 0, `${seen.hit} people`);
  check('all numbers are sound', seen.bad === 0);
  console.log(
    `     ${seen.frames} frames, ${seen.late} late, up to ${seen.fast.toFixed(0)} m/s, ` +
      `${seen.low.toFixed(1)} to ${seen.top.toFixed(0)} m high`,
  );
  check('no errors in the page', errors.length === 0);
} catch (error) {
  failed++;
  console.log('FAIL', error.message);
} finally {
  await close();
}
process.exit(failed ? 1 : 0);
