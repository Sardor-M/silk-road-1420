/**
 * Changes the hour all the way round in every place, long after the copies of its pictures have been given back
 * (src/core/copies.js). Fails if the picture stands still, the browser reports an error or the light stays the same.
 *   node tools/hour.mjs [place …] [--webgl] [--quality low]
 */
import sharp from 'sharp';
import { ROAD } from '../src/places/index.js';
import { listen, openBrowser, pause, SITE } from './browser.mjs';

const args = process.argv.slice(2);
const option = (name, length) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? null : args.splice(i, length).at(-1);
};
const webgl = option('webgl', 1),
  quality = option('quality', 2) ?? 'low';
const places = args.length ? args : ROAD,
  HOURS = ['dawn', 'day', 'dusk', 'night'];
/** By this frame every copy that may be given back is gone. */
const LATE = 420;
/** Seconds one hour takes to turn into the next, and the least change of the mean colour, of 255. */
const TURN = 6,
  LEAST = 3;

const browser = await openBrowser({ defaultViewport: { width: 640, height: 360 } });

async function tryPlace(id) {
  const page = await browser.newPage(),
    problems = [];
  listen(page, problems);
  page.on('console', (message) => {
    const text = message.text();
    if (message.type() === 'error' || /GL_INVALID|WebGL: INVALID/.test(text)) problems.push(text.slice(0, 200));
  });
  const colour = async () => (await sharp(await page.screenshot()).stats()).channels.slice(0, 3).map(({ mean }) => mean);
  await page.goto(`${SITE}/?place=${id}&quality=${quality}&hud=0${webgl ? '&webgl' : ''}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction((late) => window.__ready && window.__frames > late, { timeout: 80000, polling: 200 }, LATE);
  const first = HOURS.indexOf(await page.evaluate(() => window.__app.ctx.sky.time));
  let before = await colour();
  for (let i = 1; i <= HOURS.length; i++) {
    const hour = HOURS[(first + i) % HOURS.length];
    const from = await page.evaluate((name) => (window.__app.ctx.sky.setTime(name), window.__frames), hour);
    await pause(TURN);
    const drawn = (await page.evaluate(() => window.__frames)) - from,
      light = await colour();
    const change = Math.max(...light.map((value, k) => Math.abs(value - before[k])));
    if (drawn < TURN * 5) problems.push(`${hour}: only ${drawn} frames in ${TURN} s`);
    if (change < LEAST) problems.push(`${hour}: the light has not changed`);
    before = light;
  }
  await page.close();
  return [...new Set(problems)];
}

try {
  for (const id of places) {
    const problems = await tryPlace(id).catch((error) => [error.message]);
    console.log(problems.length ? 'FAILED' : 'ok', id, webgl ? 'WebGL 2' : 'WebGPU', ...problems.map((it) => `\n   ${it}`));
    if (problems.length) process.exitCode = 1;
  }
} finally {
  await browser.close();
}
