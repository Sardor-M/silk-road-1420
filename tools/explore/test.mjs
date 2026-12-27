/**
 * Gets off the camel, walks, touches every thing of a place, calls the camel and rides on, with the real keys or fingers.
 *   node tools/explore/test.mjs [place=samarkand] [--touch] [--only id,id] [--query "quality=low"]
 */
import { approach } from './approach.mjs';
import { open } from './browser.mjs';

const args = process.argv.slice(2),
  touch = args.includes('--touch');
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? fallback : args.splice(i, 2)[1];
};
const query = opt('query', 'quality=low'),
  only = opt('only', null)?.split(',');
const [place = 'samarkand'] = args.filter((a) => !a.startsWith('--'));
const size = touch ? { width: 390, height: 844, scale: 2, touch: true } : { width: 1000, height: 600 };
const { page, errors, close } = await open(`place=${place}&bot&${query}`, size);

let failed = 0;
function check(what, ok, detail = '') {
  failed += ok ? 0 : 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what} ${detail}`);
}
const mode = (wanted, timeout = 14000) =>
  page
    .waitForFunction((m) => window.__app.ctx.explore.mode === m, { timeout }, wanted)
    .then(
      () => true,
      () => false,
    );
const player = () =>
  page.evaluate(() => {
    const { player: p, explore } = window.__app.ctx,
      { state } = explore.companion;
    const camel = Math.hypot(state.position.x - p.position.x, state.position.z - p.position.z);
    return { onFoot: !!p.onFoot, heading: p.heading, distance: p.distance, camel };
  });
const sleep = (s) => new Promise((done) => setTimeout(done, s * 1000));
/** Whether the visitor or the camel gets a metre on. By distance, because a busy computer shows fewer frames in a second. */
const gets = (metre) =>
  page
    .waitForFunction((d) => window.__app.ctx.player.distance > d, { timeout: 8000 }, metre)
    .then(
      () => true,
      () => false,
    );
/** Looks at a thing from where the visitor is. True when E would touch it. */
const inSight = (id) =>
  page.evaluate(async (name) => {
    const { explore } = window.__app.ctx;
    explore.face(name);
    for (let i = 0; i < 8; i++) await new Promise(requestAnimationFrame);
    return explore.focus?.id === name;
  }, id);
const act = (key, selector) => (touch ? page.tap(selector) : page.keyboard.press(key));

/** hold: seconds, or what to wait for before the finger lifts. */
async function finger(x, y, dx, dy, hold) {
  const cdp = await page.createCDPSession(),
    send = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  await send('touchStart', [{ x, y }]);
  for (let i = 1; i <= 8; i++) {
    await send('touchMove', [{ x: x + (dx * i) / 8, y: y + (dy * i) / 8 }]);
    await sleep(0.03);
  }
  await (typeof hold === 'number' ? sleep(hold) : hold());
  await send('touchEnd', []);
}

try {
  await act('KeyE', '.touch .round');
  check('climbs down', await mode('foot'), JSON.stringify(await player()));
  const before = await player();
  if (touch) {
    await finger(90, 640, 0, -60, () => gets(before.distance + 1));
    await finger(300, 500, 80, 0, 0);
  } else {
    await page.keyboard.down('KeyW');
    await gets(before.distance + 1);
    await page.keyboard.up('KeyW');
    await page.mouse.move(500, 300);
    await page.mouse.down();
    await page.mouse.move(640, 300, { steps: 8 });
    await page.mouse.up();
  }
  await sleep(0.3);
  const after = await player(),
    turned = Math.abs(after.heading - before.heading);
  check('walks', after.distance - before.distance > 1, `${(after.distance - before.distance).toFixed(2)} m`);
  check('looks around', turned > 0.2, turned.toFixed(2));

  const list = await page.evaluate(() => [...window.__app.ctx.explore.things].map(({ id, kind }) => ({ id, kind })));
  const kinds = Object.fromEntries(list.map((t) => [t.id, t.kind]));
  for (const id of Object.keys(kinds).filter((name) => name !== 'mount' && (!only || only.includes(name)))) {
    // the way out of a boat is only there for somebody in it
    if (!(kinds[id] === 'go' && (await inSight(id))) && !(await approach(page, id))) {
      check(`touches ${id}`, false, 'not in reach');
      continue;
    }
    await act('KeyE', '.invitation');
    const began = await mode('busy', 1500);
    for (let i = 0; i < 12 && !(await mode('foot', 1500)); i++)
      await (touch ? page.touchscreen.tap(195, 250) : page.keyboard.press('KeyE'));
    check(`touches ${id}`, began && (await mode('foot', 100)), kinds[id]);
  }

  await page.evaluate(() => {
    const { layout, explore } = window.__app.ctx;
    explore.stand({ x: layout.start.x, z: layout.start.z - 12, heading: 0 });
  });
  await act('KeyC', '.touch .round:nth-child(2)');
  await page.waitForFunction(() => !window.__app.ctx.explore.companion.coming, { timeout: 25000 }).catch(() => {});
  const called = await player();
  check('the camel comes', called.camel < 3.2, `${called.camel.toFixed(1)} m away`);
  if (await approach(page, 'mount')) await act('KeyE', '.invitation');
  check('climbs back on', await mode('ride', 16000));
  const start = await player();
  const onward = () => gets(start.distance + 1);
  if (touch) await finger(195, 600, 0, 0, onward);
  else {
    await page.keyboard.down('KeyW');
    await onward();
    await page.keyboard.up('KeyW');
  }
  const ridden = (await player()).distance - start.distance;
  check('rides on', ridden > 1, `${ridden.toFixed(2)} m`);
  const kept = await page.evaluate((id) => {
    const pages = JSON.parse(localStorage.getItem('samarkand.notebook') ?? '{}');
    return pages[id]?.map((entry) => `${entry.id}${entry.drawing ? '' : ' (no drawing)'}`);
  }, place);
  check('notebook', kept?.length > 0, kept?.join(', '));
  check('no errors', !errors.length);
} finally {
  await close();
}
process.exit(failed ? 1 : 0);
