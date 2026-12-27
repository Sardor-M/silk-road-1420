/**
 * Plays a visit through the real keys and takes pictures on the way.
 *   node tools/explore/visit.mjs shots/explore/name "place=samarkand&time=day" "E wait:7 shot W:2 shot" [--size 1720x968] [--scale 2]
 * Steps: a key (E, C, N, Escape) · W:2 holds a key for 2 s · wait:1 · shot · foot (waits until you walk, or ride) · ride · busy
 *   stand:x,z,heading[,pitch] puts you on foot there · turn:yaw,pitch looks around by that much · drag:dx,dy
 *   hold:W and free:W press and release a key · show:.selector scrolls the menu to it
 *   go:id stands within reach of a thing · touch:id looks at a thing within reach and presses E
 *   tap:x,y touches the screen · note prints the state
 */
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { approach } from './approach.mjs';
import { open } from './browser.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? fallback : args.splice(i, 2)[1];
};
const [width, height] = opt('size', '1720x968').split('x').map(Number),
  scale = Number(opt('scale', 2)),
  touch = args.includes('--touch');
const [out, query, script] = args.filter((a) => a !== '--touch');
const sleep = (s) => new Promise((done) => setTimeout(done, s * 1000));
const codes = { W: 'KeyW', A: 'KeyA', S: 'KeyS', D: 'KeyD', E: 'KeyE', C: 'KeyC', N: 'KeyN', R: 'KeyR', V: 'KeyV' };
mkdirSync(dirname(out), { recursive: true });

const { page, close } = await open(`${query}&bot`, { width, height, scale, touch });
const mode = (wanted) => page.waitForFunction((m) => window.__app.ctx.explore.mode === m, { timeout: 25000 }, wanted);
const state = () =>
  page.evaluate(() => {
    const { ctx, stats, rider } = window.__app,
      { position: p, heading, distance } = ctx.player,
      round = (v) => +v.toFixed(2);
    const { explore } = ctx;
    return JSON.stringify({
      mode: explore.mode,
      at: [p.x, p.y, p.z].map(round),
      heading: round(heading),
      walked: round(distance),
      focus: explore.focus?.id ?? null,
      camel: [rider.state.position.x, rider.state.position.z, rider.state.lie].map(round),
      fps: stats.fps,
      errors: window.__errors,
    });
  });

let shots = 0;
const STEPS = {
  wait: (s) => sleep(Number(s)),
  foot: () => mode('foot'),
  ride: () => mode('ride'),
  busy: () => mode('busy'),
  async shot() {
    shots += 1;
    await page.screenshot({ path: `${out}-${shots}.png` });
  },
  async note() {
    console.log(await state());
  },
  async stand(place) {
    await page.evaluate(([x, z, heading, pitch]) => window.__app.ctx.explore.stand({ x, z, heading, pitch }), place.split(',').map(Number));
    await sleep(0.6);
  },
  turn: (by) => page.evaluate(([x, y]) => window.__app.ctx.explore.look({ x, y }), by.split(',').map(Number)),
  async drag(by) {
    const [dx, dy] = by.split(',').map(Number);
    await page.mouse.move(width / 2, height / 2);
    await page.mouse.down();
    await page.mouse.move(width / 2 + dx, height / 2 + dy, { steps: 12 });
    await page.mouse.up();
  },
  async go(id) {
    if (!(await approach(page, id))) console.log(`go ${id}: no free spot within reach`);
  },
  async touch(id) {
    const found = await page.evaluate((name) => window.__app.ctx.explore.face(name), id);
    await sleep(0.4);
    const focus = await page.evaluate(() => window.__app.ctx.explore.focus?.id);
    console.log(`touch ${id}: ${!found ? 'no such thing' : focus === id ? 'in reach' : `sees ${focus}`}`);
    if (touch) await page.tap('.invitation');
    else await page.keyboard.press('KeyE');
  },
  show: (selector) => page.$eval(selector.replaceAll('_', ' '), (e) => e.scrollIntoView({ block: 'center' })),
  hold: (key) => page.keyboard.down(codes[key] ?? key),
  free: (key) => page.keyboard.up(codes[key] ?? key),
  async tap(at) {
    const [x, y] = at.split(',').map(Number);
    await page.touchscreen.tap(x, y);
  },
  async press(selector) {
    await page.tap(selector);
  },
};
try {
  for (const step of script.split(' ')) {
    const [name, value] = [step.split(':')[0], step.slice(step.indexOf(':') + 1)];
    if (STEPS[name]) await STEPS[name](value);
    else if (value === step) await page.keyboard.press(codes[name] ?? name);
    else {
      await page.keyboard.down(codes[name] ?? name);
      await sleep(Number(value));
      await page.keyboard.up(codes[name] ?? name);
    }
  }
  console.log(await state());
} finally {
  await close();
}
