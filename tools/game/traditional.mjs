/** Plays the traditional games by itself: node tools/game/traditional.mjs [places…] [--lazy] [--shots=folder]. --lazy never touches anything. */
import { open } from '../explore/browser.mjs';
import { pause } from '../browser.mjs';

const args = process.argv.slice(2),
  lazy = args.includes('--lazy'),
  folder = args.find((a) => a.startsWith('--shots='))?.slice(8),
  extra = args.find((a) => a.startsWith('--query='))?.slice(8) ?? '';
const ALL = ['tashkent', 'river', 'steppe', 'inn', 'pass', 'samarkand'],
  places = args.filter((a) => ALL.includes(a));
let failed = 0;

/** A steady hand for every game; it only uses what a player has: a pointer, a button and four directions. */
function bot() {
  const { play } = __app.ctx.game,
    { game } = play,
    { pointer } = play.stage,
    update = game.update.bind(game);
  let way = { x: 0, y: 0, keys: true };
  pointer.steer = () => way;
  const press = () => {
      pointer.pressed = pointer.held = true;
    },
    let_go = () => {
      if (pointer.held) pointer.released = true;
      pointer.held = false;
    };
  const HANDS = {
    kite({ star, side, high, strain, wind }) {
      if (!star) return;
      const x = star.side - side,
        y = star.high - high;
      way = { x, y: y + 0.03, keys: true };
      if (strain > 0.75 || wind > 1.32) way = { x: 0, y: 0, keys: true };
    },
    stick({ state, clock, high }) {
      way = { x: 0, y: 0, keys: true };
      if ((state === 'aim' && clock > 1.2) || (state === 'up' && clock > 1.1 && high < 1.55)) press();
      else let_go();
    },
    wrestling({ state, clock, way: to, ring }) {
      if (state === 'lean' && clock > 0.35) pointer.flick = to;
      if (state === 'ready' && ring < 0.02) press();
    },
    pebbles({ state, mode }) {
      if (mode === 'choose' && Math.random() < 0.1) game.make(window.__choose(state, { depth: 4 }));
    },
    bones({ mode, held, aim }) {
      if (mode !== 'aim') return;
      way = { x: -aim.x / 0.42, y: aim.z / 0.16, keys: true };
      if (held < 0.95) press();
      else let_go();
    },
    rope({ lean, tips, z, back, bowed }) {
      way = { x: Math.max(-1, Math.min(1, lean * 3.4 + tips * 1.5)), y: 0, keys: true };
      pointer.held = !(Math.abs(z - 7) < 0.3 && !back && bowed < 2.4) && Math.abs(lean) < 0.2;
    },
  };
  game.update = (dt, phase, clock) => {
    if (phase === 'on' && !window.__lazy) HANDS[play.plan.id](game.probe);
    update(dt, phase, clock);
  };
}

for (const place of places.length ? places : ALL) {
  const { page, errors, close } = await open(`place=${place}&bot&game${extra}`, { width: 960, height: 540 });
  const shot = async (name) => {
    if (folder) await page.screenshot({ path: `${folder}/${place}-${name}.jpg`, type: 'jpeg', quality: 82 });
  };
  await page.evaluate(async (is) => {
    window.__lazy = is;
    window.__choose = (await import('/src/game/play/sowing.js')).choose;
  }, lazy);
  await page.evaluate(bot);
  await page.evaluate(() => {
    const { play } = __app.ctx.game;
    play.open();
    play.start({});
  });
  const began = Date.now();
  const fps = [];
  let phase = 'on',
    n = 0,
    tries = 1;
  while (phase === 'on' && Date.now() - began < 170000) {
    await pause(1.5);
    const now = await page.evaluate(() => ({
      phase: __app.ctx.game.play.phase,
      fps: __app.stats.fps,
      words: document.querySelector('.play-top span').textContent,
    }));
    phase = now.phase;
    fps.push(now.fps);
    // a game of luck can be lost: three tries, as people have
    if (phase === 'over' && !lazy && tries < 3 && (await page.evaluate(() => !Object.values(__app.ctx.game.save.state.games)[0]))) {
      await page.evaluate(() => document.querySelector('.play-card .tile-button').click());
      tries++;
      phase = 'on';
      await pause(0.5);
    }
    if (n++ % 4 === 1 && n < 40) await shot(n);
  }
  await pause(0.6);
  await shot('end');
  const result = await page.evaluate(() => ({
    line: document.querySelector('.play-card h2')?.textContent,
    medal: __app.ctx.game.save.state.games,
    money: __app.ctx.game.save.state.money,
    on: __app.ctx.explore.mode,
  }));
  await page.evaluate(() => __app.ctx.game.play.leave());
  await pause(1.2);
  const after = await page.evaluate(() => ({
    mode: __app.ctx.explore.mode,
    view: !!__app.ctx.view,
    hud: getComputedStyle(document.querySelector('.purse')).display,
  }));
  await shot('after');
  const medal = Object.values(result.medal)[0] ?? 0,
    fine = phase === 'over' && after.mode !== 'busy' && !after.view && after.hud !== 'none' && !errors.length && (lazy || medal > 0);
  if (!fine) failed++;
  console.log(
    `${fine ? 'ok  ' : 'FAIL'} ${place}: ${result.line} · medal ${medal} at try ${tries} · ${result.money} tanga · ${Math.round((Date.now() - began) / 1000)} s · ${Math.min(...fps.slice(1))} fps at least`,
    errors.length ? errors : '',
    fine ? '' : JSON.stringify({ phase, after }),
  );
  await close();
}
process.exit(failed ? 1 : 0);
