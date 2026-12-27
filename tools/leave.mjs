/**
 * Rides out of one place into the next, then opens the map from the menu and flies back to the first, as a visitor would.
 *   node tools/leave.mjs [from] [to]
 */
import { openBrowser, SITE as base } from './browser.mjs';

const ROAD = ['tashkent', 'river', 'steppe', 'inn', 'pass', 'samarkand'];
const [from = 'pass', to = 'samarkand'] = process.argv.slice(2);
const browser = await openBrowser({ defaultViewport: { width: 1280, height: 720 } });
const step = async (name, work) => {
  const began = Date.now(),
    note = await work();
  console.log(`ok  ${name} (${((Date.now() - began) / 1000).toFixed(1)} s)`, typeof note === 'string' ? note : '');
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
try {
  const page = await browser.newPage(),
    long = { timeout: 60000 };
  const riding = (id) =>
    page.waitForFunction(
      (place) => {
        const { ctx } = window.__app ?? {};
        return ctx?.place.id === place && !ctx.paused && !document.querySelector('.opening, .atlas');
      },
      long,
      id,
    );
  page.on('pageerror', (e) => {
    console.log('[pageerror]', String(e).slice(0, 300));
    process.exitCode = 1;
  });

  await page.goto(`${base}/?place=${from}&quality=low&lang=en`, { waitUntil: 'domcontentloaded' });
  await step(`${from} opens with the caravan`, () => page.waitForSelector('.opening.ready .tile-button:not([hidden])', long));
  await page.click('.opening .tile-button');
  await step('down from the sky into the saddle', () => riding(from));

  await page.evaluate(() => {
    const { ctx, rider } = window.__app,
      { x, z, r } = ctx.layout.exit;
    rider.state.position.set(x, ctx.heightAt(x, z), z + r * 0.5);
  });
  await step('clouds close', () => page.waitForSelector('.atlas-cover', { timeout: 5000 }));
  await step(`along the road to ${to}`, async () => {
    await riding(to);
    return new URL(page.url()).search;
  });
  await page.keyboard.down('KeyW');
  await sleep(2500);
  await page.keyboard.up('KeyW');
  await step('riding on', async () => {
    const { metres, errors } = await page.evaluate(() => ({
      metres: window.__app.rider.state.distance,
      errors: window.__errors || [],
    }));
    if (metres < 1 || errors.length) throw new Error(`did not ride on: ${metres} m ${errors}`);
    return `${metres.toFixed(1)} m`;
  });

  await page.keyboard.press('Escape');
  await sleep(500);
  await page.evaluate(() => [...document.querySelectorAll('.menu button')].find((b) => b.textContent === 'Back to the map')?.click());
  await step('the menu leads back up to the map', async () => {
    await page.waitForFunction(() => new URLSearchParams(location.search).has('map') && document.querySelector('.atlas .free.shown'), {
      timeout: 30000,
    });
    return new URL(page.url()).search;
  });
  await step(`and from there down into ${from} once more`, async () => {
    const star = await page.waitForFunction(
      (nth) => [...document.querySelectorAll('.atlas .place')].filter((b, i) => i === nth && !b.hidden)[0],
      long,
      ROAD.indexOf(from),
    );
    await star.click();
    await page.waitForSelector('.stage.settled .way.camel', long);
    await sleep(800);
    await page.click('.stage.settled .way.camel');
    await riding(from);
    return new URL(page.url()).search;
  });
} catch (e) {
  console.log('FAILED', e.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
