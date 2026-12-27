/**
 * Many pictures from one page load, which is much faster than tools/shot.mjs for a set of views.
 *   node tools/views.mjs out.jpg "query" "time:x,y,z,tx,ty,tz" "time:..." ...
 * Saves out.jpg (all views joined, two per row) and out-1.png, out-2.png ...
 */
import { openBrowser, picturePath, SITE } from './browser.mjs';
import { execFileSync } from 'node:child_process';

const [out, query, ...views] = process.argv.slice(2);
const browser = await openBrowser({ defaultViewport: { width: 1280, height: 720 } });
const files = [];
picturePath(out);
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 500)));
  await page.goto(`${SITE}/?hud=0&cam=0,3,60,0,14,0&${query}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready || document.body.dataset.failed', { timeout: 60000 });
  for (const [i, view] of views.entries()) {
    const [time, cam] = view.split(':');
    await page.evaluate(
      (t, c) => {
        const { ctx } = window.__app,
          n = c.split(',').map(Number);
        ctx.sky.setTime(t, { instant: true });
        ctx.camera.position.set(n[0], n[1], n[2]);
        ctx.camera.lookAt(n[3], n[4], n[5]);
      },
      time,
      cam,
    );
    await new Promise((r) => setTimeout(r, i ? 1500 : 2500));
    const file = out.replace(/\.\w+$/, `-${i + 1}.png`);
    await page.screenshot({ path: file });
    files.push(file);
    console.log(
      view,
      await page.evaluate(() => {
        const r = window.__app.renderer.info.render;
        return `${window.__app.stats.fps} fps, ${r.drawCalls} calls, ${(r.triangles / 1e6).toFixed(2)} M triangles`;
      }),
    );
  }
  console.log('errors:', JSON.stringify(await page.evaluate(() => window.__errors || [])));
} finally {
  await browser.close();
}
execFileSync('node', ['tools/sheet.mjs', out, files.length > 1 ? '2' : '1', ...files], { stdio: 'inherit' });
