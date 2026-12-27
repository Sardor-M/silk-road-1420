/** On foot, onto the camel and onto the carpet with the buttons and keys on the screen: node tools/game/ways.mjs [places…] [--lang=uz] [--shots=folder] */
import { open } from '../explore/browser.mjs';
import { pause } from '../browser.mjs';

const args = process.argv.slice(2),
  option = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const ALL = ['tashkent', 'river', 'steppe', 'inn', 'pass', 'samarkand'],
  places = args.filter((a) => ALL.includes(a));
const folder = option('shots'),
  language = option('lang') ?? 'en';
let failed = 0;

for (const place of places.length ? places : ALL) {
  const { page, errors, close } = await open(`place=${place}&bot&game&lang=${language}`, { width: 1440, height: 810 });
  const bad = [];
  const now = () =>
    page.evaluate(() => {
      const { ctx } = window.__app,
        { position: p } = ctx.player;
      return {
        mode: ctx.explore.mode,
        x: p.x,
        y: p.y,
        z: p.z,
        steer: ctx.input.state.fly.steer,
        lift: ctx.input.state.fly.lift,
        lit: document.querySelector('.travel-way.is-on')?.dataset.way,
        keys: document.querySelector('.travel-keys').classList.contains('shown'),
      };
    });
  const until = async (mode, seconds) => {
    const from = Date.now();
    while (Date.now() - from < seconds * 1000) {
      if ((await now()).mode === mode) return (Date.now() - from) / 1000;
      await pause(0.1);
    }
    return null;
  };
  const expect = (fine, words) => {
    if (!fine) bad.push(words);
  };
  const shot = async (name) => {
    if (folder) await page.screenshot({ path: `${folder}/ways-${place}-${name}.jpg`, type: 'jpeg', quality: 84 });
  };
  /** Holds a key on the screen down with the mouse. */
  const hold = async (letter, seconds) => {
    const at = await page.evaluate((words) => {
      const box = [...document.querySelectorAll('.travel-keys kbd')].find((k) => k.textContent === words)?.getBoundingClientRect();
      return box && [box.x + box.width / 2, box.y + box.height / 2];
    }, letter);
    if (!at) {
      bad.push(`no key ${letter} on the screen`);
      return null;
    }
    await page.mouse.move(...at);
    await page.mouse.down();
    await pause(seconds);
    const during = await now();
    await page.mouse.up();
    return during;
  };
  const reach = async (mode, seconds, words) => {
    const took = await until(mode, seconds);
    expect(took !== null, `${words}: still ${(await now()).mode} after ${seconds} s`);
    return took;
  };

  await pause(1.5);
  expect((await now()).keys, 'the keys are not shown to a newcomer');
  await shot('1-camel');
  await page.click('.travel-way[data-way=foot]');
  await reach('foot', 14, 'getting off');
  await pause(0.6);
  const was = await now();
  let is = await hold('Space', 0.25);
  expect(is?.y - was.y > 0.15, 'the key on the screen does not jump');
  is = await now();
  expect(is.lit === 'foot', `${is.lit} is lit on foot`);
  await shot('2-foot');

  // the carpet, up in the air and down again
  await page.keyboard.press('Digit3');
  await reach('carpet', 16, 'stepping onto the carpet');
  await pause(1);
  is = await hold('Space', 2);
  expect(is?.lift === 1, 'the key on the screen does not climb');
  expect(is?.steer === 0, 'the carpet turns while the mouse is on the buttons');
  is = await now();
  expect(is.lit === 'carpet', `${is.lit} is lit in the air`);
  await shot('3-carpet');
  await page.mouse.move(720, 330);
  await page.keyboard.down('KeyW');
  await pause(3);
  await page.keyboard.up('KeyW');
  // from the carpet back onto the camel, which has stayed behind
  await page.click('.travel-way[data-way=ride]');
  const took = await reach('ride', 50, 'from the carpet onto the camel');
  await pause(0.5);
  expect((await now()).lit === 'ride', 'the camel is not lit');

  const shown = (await now()).keys;
  await page.keyboard.press('Slash');
  await pause(0.4);
  expect((await now()).keys !== shown, 'the question mark does nothing');
  if (errors.length) bad.push(...errors);
  failed += bad.length;
  console.log(
    `${bad.length ? 'BAD ' : 'ok  '} ${place}: camel, foot, carpet and back${took ? `, ${took.toFixed(0)} s from the sky into the saddle` : ''}`,
  );
  for (const line of bad) console.log(`       ${line}`);
  await Promise.race([close(), pause(4)]);
}
process.exit(failed ? 1 : 0);
