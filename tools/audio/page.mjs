import { listen, openBrowser, SITE } from '../browser.mjs';

/** A bare page of the running site, for code that needs a browser's audio but no scene. */
export async function openPage(problems) {
  const browser = await openBrowser({ protocolTimeout: 58000 }),
    page = await browser.newPage();
  listen(page, problems);
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text().slice(0, 300)));
  await page.goto(`${SITE}/credits.html`, { waitUntil: 'load' });
  return { page, close: () => browser.close() };
}
