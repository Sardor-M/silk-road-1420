/** Opens the running site in a browser of its own, with real GPU rendering, and reports page errors. */
import { openBrowser, SITE } from '../browser.mjs';

export async function open(query, { width = 1600, height = 900, scale = 1, touch = false } = {}) {
  const browser = await openBrowser({
    protocolTimeout: 100000,
    defaultViewport: { width, height, deviceScaleFactor: scale, isMobile: touch, hasTouch: touch },
  });
  const page = await browser.newPage(),
    errors = [];
  const note = (message) => {
    const text = String(message).slice(0, 600);
    if (errors.includes(text) || errors.length > 8) return;
    errors.push(text);
    console.log('[error]', text);
  };
  page.on('pageerror', (e) => note(e.stack || e));
  page.on('console', (m) => {
    if (m.type() === 'error') note(m.text());
  });
  try {
    await page.goto(`${SITE}/?${query}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction('window.__ready || document.body.dataset.failed', { timeout: 60000 });
  } catch (e) {
    await browser.close();
    throw e;
  }
  return { page, errors, close: () => browser.close() };
}
