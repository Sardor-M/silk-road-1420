/**
 * The game with real keys: talk, refuse, accept, journal, shop, walking, jumping, both views, a pot, a purse, the town guard.
 *   node tools/game/keys.mjs [more of the address, such as webgl]      SHOTS=folder saves pictures
 */
import { open } from '../explore/browser.mjs';
import { pause } from '../browser.mjs';

const more = process.argv[2] ? `&${process.argv[2]}` : '';
const { page, errors, close } = await open(`place=tashkent&bot&game${more}`, { width: 960, height: 540 });
const { keyboard } = page;
let bad = 0;
const ask = (fn, arg) => page.evaluate(fn, arg);
const shown = (selector) => ask((s) => !!document.querySelector(s)?.classList.contains('shown'), selector);
async function check(what, right) {
  if (!right) bad++;
  console.log(`${right ? 'ok  ' : 'BAD '} ${what}`);
  if (process.env.SHOTS)
    await page.screenshot({ path: `${process.env.SHOTS}/${what.replace(/\W+/g, '-')}.jpg`, type: 'jpeg', quality: 75 });
}
async function press(key, seconds = 0.4) {
  await keyboard.press(key);
  await pause(seconds);
}
async function hold(keys, seconds) {
  for (const key of keys) await keyboard.down(key);
  await pause(seconds);
  for (const key of keys) await keyboard.up(key);
}
const stand = (x, z, heading) =>
  ask(
    (a) => {
      window.__app.ctx.explore.stand({ x: a[0], z: a[1], heading: a[2] });
    },
    [x, z, heading],
  );

await pause(1.5);
await check(
  'a thread leads a newcomer to the first task',
  (await shown('.task')) &&
    (await ask(() => {
      const { thread, persons } = window.__app.ctx.game,
        end = thread.points.at(-1);
      return thread.object.count > 2 && Math.hypot(end.x - persons.clerk.x, end.z - persons.clerk.z) < 3;
    })),
);
await ask(() => {
  const { ctx, rider } = window.__app,
    { clerk } = ctx.game.persons;
  rider.state.position.set(clerk.x + 2.6, 0, clerk.z);
  rider.state.speed = 0;
});
await pause(1);
await check('whoever has work invites you to talk', await shown('.prompt'));
await press('KeyE');
await check('E opens the question', (await shown('.speech')) && (await ask(() => window.__app.ctx.game.busy)));
await press('KeyX');
await check('X refuses', !(await shown('.speech')) && !(await ask(() => window.__app.ctx.game.busy)));
await press('KeyE');
await press('KeyE');
await check('E accepts', (await ask(() => window.__app.ctx.game.runner.run?.job.id === 'tashkent.story')) && (await shown('.task')));

await press('KeyJ', 0.8);
await check('J opens the journal and stops the world', await ask(() => window.__app.ctx.game.open && window.__app.ctx.paused));
await ask(() => {
  window.__app.ctx.game.save.earn(500);
  document.querySelectorAll('.journal nav button')[3].click();
});
await pause(0.3);
await ask(() => {
  document.querySelectorAll('.journal .wares')[0].querySelectorAll('.pick')[4].click();
});
await check(
  'a robe can be bought',
  await ask(() => {
    const { state } = window.__app.ctx.game.save;
    return state.robe === 'merchant' && state.money === 350;
  }),
);
await press('Escape', 0.6);
await check('Escape closes the journal and the game goes on', await ask(() => !window.__app.ctx.game.open && !window.__app.ctx.paused));

await stand(24, 6, -1.57);
await pause(1.2);
const from = await ask(() => {
  const { x, z } = window.__app.ctx.player.position;
  return { x, z };
});
await hold(['KeyW', 'ShiftLeft'], 1.6);
const now = await ask(() => {
  const { x, z } = window.__app.ctx.player.position,
    { person } = window.__app.ctx.game.hero;
  return { x, z, robe: person?.robe, clip: person?.clipName };
});
await check(
  'you see yourself run in the new robe',
  Math.hypot(now.x - from.x, now.z - from.z) > 3 && now.robe === 'merchant' && now.clip === 'gait',
);
await keyboard.press('Space');
await pause(0.25);
const high = await ask(
  () =>
    window.__app.ctx.player.position.y - window.__app.ctx.heightAt(window.__app.ctx.player.position.x, window.__app.ctx.player.position.z),
);
await pause(0.9);
await check('Space jumps, and you land again', high > 0.3 && (await ask(() => !window.__app.ctx.player.aloft)));
await press('KeyV', 1);
await check(
  'V shows the world through your own eyes',
  await ask(() => !window.__app.ctx.explore.seenBehind && !window.__app.ctx.game.hero.person),
);
await press('KeyV', 1);

const pots = () => ask(() => window.__app.ctx.game.breakables.whole);
const whole = await pots();
await ask(() => {
  const { ctx, rider } = window.__app,
    pot = ctx.game.breakables.pots.find((p) => p.x < -40);
  ctx.game.runner.stop();
  rider.reset();
  rider.state.position.set(pot.x + 3, 0, pot.z);
  Object.assign(rider.state, { heading: -Math.PI / 2, speed: 5 });
  ctx.events.emit('action', 'reset');
  rider.state.position.set(pot.x + 3, 0, pot.z);
  Object.assign(rider.state, { heading: -Math.PI / 2, speed: 5 });
});
await hold(['KeyW', 'ShiftLeft'], 1.2);
await check('the camel breaks pots', (await pots()) < whole);
await ask(() => {
  window.__app.ctx.game.watch.offend(3);
});
await pause(0.6);
await check('the guards come', (await ask(() => window.__app.ctx.game.watch.guards.length > 0)) && (await shown('.alarm')));
for (let i = 0; i < 50 && (await ask(() => window.__app.ctx.game.watch.guards.length)); i++) await pause(0.5);
await check(
  'and take a fine when you stand still',
  await ask(() => window.__app.ctx.game.watch.alarm === 0 && window.__app.ctx.game.save.state.money === 335),
);
await stand(41.5, -22, -1.57);
await hold(['KeyW'], 1.4);
await check('a lost purse is yours', await ask(() => window.__app.ctx.game.save.state.purses.length === 1));

const beside = (who, far = 2) =>
  ask(
    ([name, d]) => {
      const { ctx } = window.__app,
        p = ctx.game.persons[name],
        h = p.heading;
      ctx.explore.stand({ x: p.x + Math.sin(h) * d, z: p.z + Math.cos(h) * d, heading: h + Math.PI });
    },
    [who, far],
  );
await beside('trader');
await pause(1.2);
await press('KeyE', 0.8);
await check(
  'E at a trader opens the trade page',
  await ask(() => window.__app.ctx.game.open && !!document.querySelector('.journal.shown, .journal:not([hidden])')),
);
await press('Escape', 0.6);
await press('KeyQ', 0.7);
await check('Q greets', await ask(() => !!document.querySelector('.chatter')?.textContent));
await keyboard.down('KeyG');
await pause(0.8);
await check('G draws the bow', (await ask(() => !!window.__app.ctx.input.state.draw)) && (await shown('.cross')));
await keyboard.up('KeyG');
await pause(0.8);
await beside('boy');
await pause(1.4);
await press('KeyE', 1.6);
await check(
  'E at a player opens the traditional game',
  (await ask(() => window.__app.ctx.game.play.phase)) !== undefined && (await shown('.play-card')),
);
await press('KeyE', 1.6);
await check('E starts it', (await ask(() => window.__app.ctx.game.play.phase)) === 'on');
await press('Escape', 1.6);
await check(
  'Escape leaves it, on foot as before',
  await ask(
    () =>
      !window.__app.ctx.view && window.__app.ctx.explore.mode === 'foot' && !document.getElementById('ui').classList.contains('at-play'),
  ),
);
await check('nothing was reported as broken', errors.length === 0);
await close();
process.exit(bad ? 1 : 0);
