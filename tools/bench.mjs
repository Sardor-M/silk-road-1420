/**
 * Frame times on automatic quality at a Retina size while the camel rides by itself.
 *   node tools/bench.mjs [place …] [--seconds 10]
 */
import { openBrowser, SITE as base } from './browser.mjs';

const args = process.argv.slice(2);
const at = args.indexOf('--seconds');
const seconds = at < 0 ? 10 : Number(args.splice(at, 2)[1]);
const places = args.length ? args : ['tashkent', 'river', 'steppe', 'inn', 'pass', 'samarkand'];

const browser = await openBrowser({ defaultViewport: { width: 1720, height: 968, deviceScaleFactor: 2 } });

for (const place of places) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto(`${base}/?place=${place}&bot&hud=0`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__ready, { timeout: 60000 });
  await new Promise((resolve) => setTimeout(resolve, 4000));
  const times = await page.evaluate(
    (ms) =>
      new Promise((done) => {
        const out = [];
        const start = performance.now();
        let before = start;
        const tick = (now) => {
          out.push(now - before);
          before = now;
          if (now - start < ms) requestAnimationFrame(tick);
          else done(out.slice(1));
        };
        requestAnimationFrame(tick);
      }),
    seconds * 1000,
  );
  const stats = await page.evaluate(() => __app.stats);
  const sorted = [...times].sort((a, b) => a - b);
  const fps = Math.round((times.length * 1000) / times.reduce((a, b) => a + b, 0));
  const p99 = sorted[Math.floor(sorted.length * 0.99)];
  const late = times.filter((t) => t > 34).length;
  console.log(
    place.padEnd(10),
    `${fps} fps`,
    `99% under ${p99.toFixed(0)} ms`,
    `worst ${sorted.at(-1).toFixed(0)} ms`,
    `late ${late}/${times.length}`,
    JSON.stringify(stats),
    errors.join(' | '),
  );
  await page.close();
}
await browser.close();
process.exit();
