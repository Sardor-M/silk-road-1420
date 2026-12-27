/** Plays the finished build as a visitor would: load, press Ride, ride with the keys, open the menu.   node tools/built.mjs <folder> [out.jpg] ["place=inn&lang=en"] */
import { preview } from 'vite';
import { openBrowser, picturePath, untilRiding } from './browser.mjs';
import { execFileSync } from 'node:child_process';

// without a place the page would open the map, and the button is looked for by its English name
const [folder, asked = 'shots/built.jpg', query = 'place=samarkand&lang=en'] = process.argv.slice(2),
  out = picturePath(asked);
const server = await preview({ build: { outDir: folder }, preview: { port: 5290, strictPort: true }, logLevel: 'warn' });
const browser = await openBrowser({ defaultViewport: { width: 1280, height: 720 } });
const files = [],
  problems = [];
try {
  const page = await browser.newPage();
  let bytes = 0;
  page.on('pageerror', (e) => problems.push(String(e).slice(0, 300)));
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text().slice(0, 300));
  });
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`);
  });
  const cdp = await page.createCDPSession();
  await cdp.send('Network.enable');
  cdp.on('Network.loadingFinished', (e) => {
    bytes += e.encodedDataLength;
  });
  const snap = async (name) => {
    const f = out.replace(/\.\w+$/, `-${name}.png`);
    await page.screenshot({ path: f });
    files.push(f);
  };
  const t0 = Date.now();
  await page.goto(`http://localhost:5290/?${query}`, { waitUntil: 'domcontentloaded' });
  await new Promise((r) => setTimeout(r, 700));
  await snap('loading');
  await page.waitForFunction('window.__ready || document.body.dataset.failed', { timeout: 60000 });
  console.log(`ready after ${((Date.now() - t0) / 1000).toFixed(1)} s, ${(bytes / 1e6).toFixed(1)} MB downloaded`);
  const ride = await page.waitForFunction(
    () => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Ride' && !b.hidden && b.getClientRects().length),
    { timeout: 30000 },
  );
  console.log(`Ride button after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await new Promise((r) => setTimeout(r, 1200));
  await snap('ready');
  await ride.click();
  await untilRiding(page);
  await page.keyboard.down('KeyW');
  await new Promise((r) => setTimeout(r, 5000));
  const where = await page.evaluate(() => {
    const p = window.__app.rider.state;
    return {
      x: +p.position.x.toFixed(1),
      z: +p.position.z.toFixed(1),
      rode: +p.distance.toFixed(1),
      fps: window.__app.stats.fps,
      quality: window.__app.ctx.qualityName,
    };
  });
  await snap('ride');
  await page.keyboard.up('KeyW');
  await page.keyboard.press('Escape');
  await new Promise((r) => setTimeout(r, 900));
  await snap('menu');
  console.log(
    JSON.stringify(where),
    'errors:',
    JSON.stringify(await page.evaluate(() => window.__errors || [])),
    'problems:',
    JSON.stringify([...new Set(problems)]),
  );
  if (where.rode < 3 || problems.length) process.exitCode = 1;
} finally {
  await browser.close();
  await new Promise((r) => server.httpServer.close(r));
}
execFileSync('node', ['tools/sheet.mjs', out, '2', ...files], { stdio: 'inherit' });
process.exit();
