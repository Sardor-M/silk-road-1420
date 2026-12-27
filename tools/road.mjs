/** Rides the whole road: opens Tashkent, goes to each exit and waits for the next place.   node tools/road.mjs [out.jpg] ["extra query"] */
import { openBrowser, picturePath, SITE } from './browser.mjs';
import { execFileSync } from 'node:child_process';

const out = picturePath(process.argv[2] || 'shots/road.jpg'),
  query = process.argv[3] || 'quality=low',
  files = [],
  problems = [];
const browser = await openBrowser({ defaultViewport: { width: 960, height: 540 } });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => problems.push(String(e).slice(0, 300)));
  await page.goto(`${SITE}/?place=tashkent&bot&${query}`, { waitUntil: 'domcontentloaded' });
  for (const id of ['tashkent', 'river', 'steppe', 'inn', 'pass', 'samarkand']) {
    await page.waitForFunction((id) => window.__ready && window.__app?.ctx.place.id === id, { timeout: 60000 }, id);
    await new Promise((r) => setTimeout(r, 1200));
    const f = out.replace(/\.\w+$/, `-${id}.png`);
    await page.screenshot({ path: f });
    files.push(f);
    const info = await page.evaluate(() => ({
      time: __app.ctx.sky.time,
      fps: __app.stats.fps,
      errors: window.__errors || [],
      heapMB: Math.round(performance.memory.usedJSHeapSize / 1e6),
    }));
    console.log(id, JSON.stringify(info));
    if (info.errors.length) problems.push(...info.errors);
    if (id === 'samarkand') break;
    await page.evaluate(() => {
      const { ctx, rider } = __app,
        e = ctx.layout.exit;
      rider.state.position.set(e.x, ctx.heightAt(e.x, e.z), e.z + e.r * 0.5);
    });
  }
} catch (e) {
  problems.push(e.message);
} finally {
  await browser.close();
}
console.log('problems:', JSON.stringify(problems));
if (files.length) execFileSync('node', ['tools/sheet.mjs', out, '3', ...files], { stdio: 'inherit' });
process.exit(problems.length ? 1 : 0);
