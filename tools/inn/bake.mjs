/**
 * Draws the carved brick of the inn (tools/inn/draw.js) and finishes it with the tile tools.
 *   node tools/inn/bake.mjs [names ...]      writes public/textures/inn/*.webp
 */
import { openBrowser } from '../browser.mjs';
import { readFileSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { finish } from '../tiles/finish.mjs';
import { CARVED } from '../../src/places/inn/world/surfaces/catalog.js';

const names = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(CARVED),
  root = process.cwd();
const browser = await openBrowser({ args: [], protocolTimeout: 60000 });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('[page error]', e.stack || e));
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    const path = normalize(decodeURIComponent(new URL(request.url()).pathname));
    if (path === '/') return request.respond({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8">' });
    try {
      return request.respond({ contentType: 'text/javascript', body: readFileSync(join(root, path)) });
    } catch {
      return request.respond({ status: 404, body: '' });
    }
  });
  await page.goto('http://bake.test/');
  for (const name of names) {
    await finish(
      name,
      await page.evaluate(async (n, spec) => (await import('/tools/inn/draw.js')).draw(n, spec), name, CARVED[name]),
      join(root, 'public/textures/inn'),
    );
    console.log(name);
  }
} finally {
  await browser.close();
}
