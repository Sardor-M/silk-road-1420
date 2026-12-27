/**
 * Tests the ferry with the real rider, walls and timetable, without drawing, so that a crossing takes no time.
 *   node tools/river/ferry.mjs
 */
import { openBrowser, SITE } from '../browser.mjs';

const browser = await openBrowser({ protocolTimeout: 90000, defaultViewport: { width: 640, height: 360 } });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 400)));
  await page.goto(`${SITE}/?place=river&hud=0&quality=low`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready', { timeout: 90000 });
  const results = await page.evaluate(async () => (await import('/tools/river/ferry.page.js')).run(window.__app));
  for (const { name, ok, ...rest } of results) console.log(ok ? 'ok  ' : 'FAIL', name, JSON.stringify(rest));
  process.exitCode = results.every(({ ok }) => ok) ? 0 : 1;
} catch (e) {
  console.log('FAILED', e.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
