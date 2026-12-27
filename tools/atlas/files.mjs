/**
 * Notes which files each place asks for, so that the map can fetch them early. Run it again when a place has changed.
 *   node tools/atlas/files.mjs [place …]      BASE is the address of the running site
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { openBrowser, SITE } from '../browser.mjs';

const listFile = new URL('../../public/atlas/files.json', import.meta.url),
  lists = JSON.parse(readFileSync(listFile, 'utf8'));
const wanted = process.argv.slice(2),
  browser = await openBrowser();
try {
  for (const id of wanted.length ? wanted : Object.keys(lists)) {
    const page = await browser.newPage();
    // the browser remembers only 250 files unless told otherwise
    await page.evaluateOnNewDocument(() => performance.setResourceTimingBufferSize(5000));
    await page.goto(`${SITE}/?place=${id}&hud=0`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction('window.__ready', { timeout: 60000 });
    lists[id] = await page.evaluate(() => {
      const names = performance.getEntriesByType('resource').map((entry) => new URL(entry.name).pathname.slice(1));
      return [...new Set(names)]
        .filter((name) => /\.(webp|bin|glb|glbz|json|svg)$/.test(name) && !/^(src|node_modules)\/|^favicon/.test(name))
        .sort();
    });
    console.log(id, lists[id].length, 'files');
    await page.close();
  }
  writeFileSync(listFile, `${JSON.stringify(lists, null, 1)}\n`);
} finally {
  await browser.close();
}
