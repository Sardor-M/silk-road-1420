/**
 * Looks for words and buttons that cover each other or leave the screen, from a wide window to a phone, with mouse and with touch.
 *   node tools/game/layout.mjs [en | uz]      SHOTS=folder saves pictures
 */
import { pause } from '../browser.mjs';
import { open } from '../explore/browser.mjs';

const language = process.argv[2] ?? 'en';
const SIZES = [
  [1920, 1080],
  [1512, 860],
  [1280, 640],
  [1008, 570],
  [756, 430],
  [1000, 420],
  [640, 700],
  [390, 780],
];
const PARTS = [
  '.purse',
  '.task',
  '.corner',
  '.notice',
  '.prompt',
  '.speech',
  '.hint',
  '.caption .name',
  '.caption .note',
  '.jump',
  '.greet',
  '.bow',
  '.touch',
  '.invitation',
  '.travel-row',
  '.travel-keys',
];
const { page, errors, close } = await open(`place=tashkent&bot&game&lang=${language}`, { width: 1512, height: 860 });
let bad = errors.length;

/** Pairs of parts that can be seen and cover each other, and parts that leave the screen. */
const look = () =>
  page.evaluate((parts) => {
    const boxOf = (name) => {
      const element = document.querySelector(`#ui ${name}`);
      if (!element) return null;
      const { left, top, right, bottom } = element.getBoundingClientRect();
      let seen = right - left > 1 && (!!element.textContent.trim() || name === '.corner' || name === '.touch'),
        opacity = 1;
      for (let e = element; e && e.id !== 'ui'; e = e.parentElement) {
        const style = getComputedStyle(e);
        opacity *= Number(style.opacity);
        seen &&= style.visibility !== 'hidden' && style.display !== 'none';
      }
      return seen && opacity > 0.05 ? { name, left, top, right, bottom } : null;
    };
    const boxes = parts.map(boxOf).filter(Boolean);
    const outside = boxes.filter((b) => b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1);
    const covers = (a, b) => a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2;
    const pairs = boxes.flatMap((a, i) =>
      boxes
        .slice(i + 1)
        .filter((b) => covers(a, b))
        .map((b) => `${a.name} and ${b.name}`),
    );
    return [...outside.map((b) => `${b.name} leaves the screen`), ...pairs];
  }, PARTS);

await page.mouse.click(700, 400);
await pause(1);
const pinch = await page.createCDPSession();
await pinch.send('Input.synthesizePinchGesture', { x: 700, y: 400, scaleFactor: 1.2, gestureSourceType: 'mouse' });
const scale = await page.evaluate(() => visualViewport.scale);
if (scale !== 1) bad++;
console.log(`${scale === 1 ? 'ok  ' : 'BAD '} a pinch leaves the page at its size (${scale})`);

for (const state of ['invited', 'asked', 'at work']) {
  if (state === 'invited') {
    await page.evaluate(() => {
      const { explore, game } = window.__app.ctx,
        { x, z } = game.persons.clerk;
      explore.stand({ x: x + 1.6, z, heading: 0 });
    });
  } else await page.evaluate(() => window.__app.ctx.game.use());
  await pause(1.2);
  for (const touch of [false, true]) {
    await page.evaluate((on) => document.getElementById('ui').classList.toggle('uses-touch', on), touch);
    for (const [width, height] of SIZES) {
      await page.setViewport({ width, height });
      await pause(0.45);
      const found = await look(),
        where = `${state}, ${width} x ${height}, ${touch ? 'touch' : 'mouse'}`;
      if (found.length) {
        bad++;
        console.log(`BAD  ${where}: ${found.join('; ')}`);
      }
      if (process.env.SHOTS) {
        await page.screenshot({ path: `${process.env.SHOTS}/${where.replace(/\W+/g, '-')}.jpg`, type: 'jpeg', quality: 70 });
      }
    }
  }
}
await close();
console.log(bad ? `${bad} problems` : 'everything has its own room');
process.exitCode = bad ? 1 : 0;
