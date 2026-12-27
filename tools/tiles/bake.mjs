/**
 * Draws the tile textures from code.
 *   node tools/tiles/bake.mjs              every surface
 *   node tools/tiles/bake.mjs girih_stars  only the named ones
 * Patterns are drawn on canvases in headless Chrome (tools/tiles/draw/*), which also shapes the Arabic
 * text. finish.mjs turns the layers into colour, normal and packed AO/roughness/glaze maps.
 */
import { openBrowser } from '../browser.mjs';
import { readFileSync, mkdirSync, statSync, readdirSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { finish, bakeMacro } from './finish.mjs';
import { CATALOG } from '../../src/world/tiles/catalog.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const out = join(root, 'public/textures/tiles');
mkdirSync(out, { recursive: true });

const asked = process.argv.slice(2);
const names = asked.length ? asked.filter((n) => n !== 'macro') : Object.keys(CATALOG);
if (!asked.length || asked.includes('macro')) await bakeMacro(join(out, 'macro.webp'));

const HOST = 'http://bake.test/';
const TYPES = { js: 'text/javascript', html: 'text/html', woff2: 'font/woff2' };

const browser = await openBrowser({ args: [], protocolTimeout: 120000 });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('[page error]', e.stack || e));
  page.on('console', (m) => console.log('[page]', m.text()));
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    const path = normalize(decodeURIComponent(new URL(request.url()).pathname));
    if (path === '/') return request.respond({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><canvas></canvas>' });
    try {
      return request.respond({ contentType: TYPES[path.split('.').pop()] ?? 'text/plain', body: readFileSync(join(root, path)) });
    } catch {
      return request.respond({ status: 404, body: '' });
    }
  });
  await page.goto(HOST);
  for (const name of names) {
    if (!CATALOG[name]) throw new Error(`no such surface: ${name}`);
    const t0 = Date.now();
    const drawn = await page.evaluate(async (n) => (await import('/tools/tiles/draw/index.js')).draw(n), name);
    await finish(name, drawn, out);
    console.log(name.padEnd(18), `${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
} finally {
  await browser.close();
}

const total = readdirSync(out).reduce((sum, f) => sum + statSync(join(out, f)).size, 0);
console.log(`folder total ${(total / 1e6).toFixed(2)} MB`);
