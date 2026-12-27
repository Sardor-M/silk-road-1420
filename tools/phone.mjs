/** Opens every place at phone size, rides with a finger and joins the pictures.   node tools/phone.mjs [out.jpg] [lang] */
import { execFileSync } from 'node:child_process';
import { listen, openBrowser, pause, picturePath, SITE, untilRiding } from './browser.mjs';

const PLACES = ['tashkent', 'river', 'steppe', 'inn', 'pass', 'samarkand'];
const [asked = 'shots/phone.jpg', lang = 'uz'] = process.argv.slice(2),
  out = picturePath(asked),
  files = [];

async function ride(browser, place) {
  const page = await browser.newPage(),
    problems = [];
  listen(page, problems);
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await page.goto(`${SITE}/?place=${place}&lang=${lang}`, { waitUntil: 'domcontentloaded' });
  const button = '.opening.ready .tile-button:not([hidden])';
  await page.waitForFunction((it) => window.__ready && document.querySelector(it), { timeout: 60000 }, button);
  await page.tap(button);
  await untilRiding(page);
  await pause(1.5);
  const finger = await page.touchscreen.touchStart(195, 600);
  await pause(4);
  const file = out.replace(/\.\w+$/, `-${place}.png`);
  await page.screenshot({ path: file });
  files.push(file);
  const state = await page.evaluate(() => ({
    quality: __app.ctx.qualityName,
    fps: __app.stats.fps,
    rode: +__app.rider.state.distance.toFixed(1),
    wide: document.documentElement.scrollWidth,
    errors: window.__errors || [],
  }));
  console.log(place, JSON.stringify(state), problems.join(' '));
  await finger?.end?.();
  await page.close();
}

const browser = await openBrowser();
try {
  for (const place of PLACES) await ride(browser, place);
} catch (error) {
  console.log('FAILED', error.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}

if (files.length) execFileSync('node', ['tools/sheet.mjs', out, String(files.length), ...files], { stdio: 'inherit' });
