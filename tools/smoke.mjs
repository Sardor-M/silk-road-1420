/**
 * Opens the finished build in Chrome without a graphics card and looks for errors. Run `npm run build` first.
 *   node tools/smoke.mjs      CHROME is the path of the browser, if it is not where it usually is
 * Software draws far too slowly for a whole place, so the engine starts with nothing but the sky.
 */
import { preview } from 'vite';
import puppeteer from 'puppeteer-core';

const PORT = 5293,
  PATIENCE = 120000;
const VISITS = [
  { name: 'credits in English', query: 'credits.html?lang=en', until: () => document.querySelectorAll('#credits li').length > 3 },
  {
    name: 'credits in Uzbek',
    query: 'credits.html?lang=uz',
    until: () => document.documentElement.lang === 'uz' && !!document.querySelector('#credits h1'),
  },
  { name: 'first screen', query: '?lang=en', until: () => !!document.querySelector('.opening') },
  {
    name: 'engine with WebGL 2',
    query: '?place=samarkand&only=none&hud=0&quality=low&webgl',
    until: () => window.__ready || document.body.dataset.failed,
  },
];

const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'warn' });
const browser = await puppeteer.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }),
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
  defaultViewport: { width: 480, height: 270 },
  protocolTimeout: PATIENCE * 2,
});

async function visit({ name, query, until }) {
  const page = await browser.newPage(),
    problems = [];
  page.on('pageerror', (error) => problems.push(String(error)));
  page.on('response', (answer) => answer.status() >= 400 && problems.push(`${answer.status()} ${answer.url()}`));
  try {
    await page.goto(`http://localhost:${PORT}/${query}`, { waitUntil: 'domcontentloaded', timeout: PATIENCE });
    await page.waitForFunction(until, { timeout: PATIENCE, polling: 500 });
    problems.push(...(await page.evaluate(() => window.__errors ?? [])));
  } catch (error) {
    problems.push(error.message);
  }
  await page.close();
  console.log(problems.length ? `FAILED  ${name}\n  ${problems.join('\n  ')}` : `ok      ${name}`);
  return problems.length;
}

try {
  for (const one of VISITS) if (await visit(one)) process.exitCode = 1;
} finally {
  await browser.close();
  await server.close();
}
