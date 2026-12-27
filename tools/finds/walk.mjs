/**
 * Visits every find of a place as a rider would and checks that it speaks up, counts, is remembered, and leaves the roads free.
 * Also measures what the finds cost to draw.
 *   node tools/finds/walk.mjs ["place=inn"] [--crowd]      --crowd: also the nearest person
 */
import { openBrowser, SITE, untilRiding } from '../browser.mjs';
const extra = process.argv[2] || 'place=samarkand';
const browser = await openBrowser({ defaultViewport: { width: 960, height: 600 } });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', String(e.stack || e).slice(0, 400)));
  page.on('console', (m) => m.type() === 'error' && console.log('[error]', m.text().slice(0, 300)));
  await page.goto(`${SITE}/?${extra}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready', { timeout: 100000 });
  await page.evaluate(() => {
    localStorage.removeItem('samarkand.found');
    const { ctx } = window.__app;
    ctx.events.emit('forget');
    window.__heard = [];
    ctx.events.on('find', (f) => window.__heard.push(f));
  });
  const ride = '.opening.ready .tile-button';
  await page.waitForSelector(ride, { visible: true, timeout: 30000 });
  await page.click(ride);
  await untilRiding(page);
  await pause(3000);
  const places = await page.evaluate(() => window.__app.ctx.modules.finds.places);
  let worst = 0,
    silent = 0;
  for (const p of places) {
    const r = await page.evaluate(async (p) => {
      const { ctx, renderer } = window.__app,
        g = ctx.modules.finds.object,
        me = ctx.player,
        scene = g.getObjectByName(`find-${p.id}`);
      const a = scene.rotation.y,
        frames = (n) =>
          new Promise((done) => {
            let k = 0;
            const f = () => (++k >= n ? done() : requestAnimationFrame(f));
            requestAnimationFrame(f);
          });
      window.__heard.length = 0;
      // from the front; or, where that is a wall or deep water, from another side
      for (const turn of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, Math.PI]) {
        me.position.set(p.x + Math.sin(a + turn) * 4, p.y, p.z + Math.cos(a + turn) * 4);
        me.speed = 0;
        await frames(3);
        me.heading = Math.atan2(p.x - me.position.x, p.z - me.position.z);
        await frames(40);
        if (window.__heard.length) break;
      }
      const d = Math.hypot(me.position.x - p.x, me.position.z - p.z),
        heard = window.__heard.map((f) => `${f.id} ${f.count}/${f.total}`);
      const caption = document.querySelector('.caption')?.innerText?.replace(/\s+/g, ' ').slice(0, 60);
      const full = renderer.info.render.drawCalls;
      g.visible = false;
      await frames(3);
      const without = renderer.info.render.drawCalls;
      g.visible = true;
      // how far its solid parts stay from the middle of the road and of the caravan's line
      const off = (x, z, line) =>
        Math.min(
          ...line.slice(1).map(([bx, bz], i) => {
            const [ax, az] = line[i],
              u = bx - ax,
              v = bz - az,
              k = Math.min(1, Math.max(0, ((x - ax) * u + (z - az) * v) / (u * u + v * v)));
            return Math.hypot(x - ax - u * k, z - az - v * k);
          }),
        );
      const solids = [{ x: p.x, z: p.z, r: 0 }, ...ctx.modules.finds.colliders.filter((c) => Math.hypot(c.x - p.x, c.z - p.z) < 3)];
      const free = [ctx.layout.road, ctx.layout.caravan]
        .map((line) => (line ? Math.min(...solids.map((c) => off(c.x, c.z, line) - c.r)).toFixed(1) : '-'))
        .join('/');
      return { d: +d.toFixed(1), heard, caption, free, calls: full - without };
    }, p);
    if (process.argv.includes('--crowd'))
      r.near = await page.evaluate(
        (p) =>
          [
            ...(window.__app.ctx.modules.bazaar?.spots || []),
            ...(window.__app.ctx.local?.spots || []),
            ...(window.__app.ctx.place.people?.spots || []),
          ]
            .map((s) => [+Math.hypot(s.x - p.x, s.z - p.z).toFixed(1), s.kind])
            .sort((a, b) => a[0] - b[0])[0]
            ?.join(' '),
        p,
      );
    worst = Math.max(worst, r.calls);
    silent += !r.heard.length;
    console.log(
      p.id.padEnd(10),
      `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`.padEnd(14),
      r.d,
      r.heard.join(' + ') || 'SILENT',
      '|',
      r.calls,
      'calls | road/caravan',
      r.free,
      '|',
      r.near ?? '',
      r.caption,
    );
  }
  if (silent) process.exitCode = 1;
  console.log(
    silent,
    'silent | most draw calls for finds:',
    worst,
    '| remembered:',
    await page.evaluate(() => JSON.parse(localStorage.getItem('samarkand.found') || '[]').length),
  );
} catch (e) {
  console.log('FAILED', e.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
