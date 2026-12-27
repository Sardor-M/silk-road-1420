/**
 * Takes a screenshot of the running site with real GPU rendering.
 *   node tools/shot.mjs out.png "only=madrasa,tiles&cam=0,8,60,0,14,0&time=dusk&hud=0" [--size 1600x900] [--wait 3] [--eval "js"] [--scale 2] [--page tools/nature/lab.html]
 * BASE is the address of the site, http://localhost:5199 if it is not given.
 * Prints page errors, frame rate, draw calls and triangles.
 */
import { openBrowser, picturePath, SITE } from './browser.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? def : args.splice(i, 2)[1];
};
const [w, h] = opt('size', '1600x900').split('x').map(Number);
const wait = Number(opt('wait', 3)),
  code = opt('eval', null),
  scale = Number(opt('scale', 1)),
  sheet = opt('page', '');
const [out = 'shots/shot.png', query = ''] = args;
picturePath(out);

const browser = await openBrowser({ defaultViewport: { width: w, height: h, deviceScaleFactor: scale } });
let failed = false;
try {
  const page = await browser.newPage();
  const seen = new Set();
  page.on('console', (m) => {
    if (['error', 'warn'].includes(m.type()) && !seen.has(m.text())) {
      seen.add(m.text());
      if (seen.size < 25) console.log(`[${m.type()}]`, m.text().slice(0, 700));
    }
  });
  page.on('pageerror', (e) => console.log('[pageerror]', String(e.stack || e).slice(0, 900)));
  const t0 = Date.now();
  await page.goto(`${SITE}/${sheet}?${query}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready || document.body.dataset.failed || document.querySelector(".atlas .free.shown")', {
    timeout: 120000,
  });
  console.log('ready after', ((Date.now() - t0) / 1000).toFixed(1), 's');
  await new Promise((r) => setTimeout(r, wait * 1000));
  if (code) console.log('eval:', JSON.stringify(await page.evaluate(`(async()=>{${code}})()`)));
  await page.screenshot({ path: out });
  console.log(
    JSON.stringify(
      await page.evaluate(() => {
        const a = window.__app;
        if (!a) return { errors: window.__errors };
        const r = a.renderer.info.render;
        return {
          webgpu: a.ctx.isWebGPU,
          quality: a.ctx.qualityName,
          fps: a.stats.fps,
          frames: window.__frames,
          drawCalls: r.drawCalls,
          triangles: r.triangles,
          loaded: Object.keys(a.ctx.modules),
          errors: window.__errors,
        };
      }),
    ),
  );
  console.log('saved', out);
} catch (e) {
  failed = true;
  console.log('FAILED', e.message);
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
