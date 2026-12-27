/**
 * Makes public/textures/river/plants.webp from the plants in src/places/river/world/plants/grow.js.
 *   node tools/river/cards.mjs
 */
import { openBrowser, SITE } from '../browser.mjs';
import sharp from 'sharp';

const OUT = 'public/textures/river/plants.webp',
  CELL = 512;
const AROUND = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
];

/** Spreads colours into the empty pixels, or the edges of leaves would turn dark when the picture is shrunk. */
function spread(px, w, h) {
  const color = new Float32Array(w * h * 4);
  for (let i = 0; i < color.length; i += 4) {
    const alpha = px[i + 3] / 255;
    for (let c = 0; c < 3; c++) color[i + c] = alpha > 0 ? Math.min(255, px[i + c] / alpha) : 0;
    color[i + 3] = alpha;
  }
  for (let step = 32; step >= 1; step >>= 1) {
    const from = color.slice();
    for (let k = 0; k < w * h; k++) {
      if (from[k * 4 + 3] > 0) continue;
      const x = k % w,
        y = Math.floor(k / w),
        sum = [0, 0, 0, 0];
      for (const [dx, dy] of AROUND) {
        const X = x + dx * step,
          Y = y + dy * step;
        if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const j = (Y * w + X) * 4,
          alpha = from[j + 3];
        for (let c = 0; c < 3; c++) sum[c] += from[j + c] * alpha;
        sum[3] += alpha;
      }
      if (sum[3] > 0) color.set([sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3], 1e-4], k * 4);
    }
  }
  for (let i = 0; i < color.length; i += 4) for (let c = 0; c < 3; c++) px[i + c] = color[i + c];
}

const browser = await openBrowser({ protocolTimeout: 90000, defaultViewport: { width: 640, height: 360 } });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 400)));
  await page.goto(`${SITE}/?place=river&hud=0&quality=low`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready', { timeout: 90000 });
  const { w, h, counts, data } = await page.evaluate(async (cell) => {
    const { renderer } = window.__app;
    renderer.setAnimationLoop(null);
    return (await import('/tools/river/cards.page.js')).draw(renderer, cell);
  }, CELL);
  console.log(w, h, JSON.stringify(counts));
  const px = Buffer.from(Buffer.from(data, 'base64').subarray(0, w * h * 4));
  spread(px, w, h);
  const picture = sharp(px, { raw: { width: w, height: h, channels: 4 } });
  const { size } = await picture.webp({ quality: 84, alphaQuality: 85, exact: true, effort: 5 }).toFile(OUT);
  console.log(OUT, (size / 1e6).toFixed(2), 'MB');
} catch (e) {
  console.log('FAILED', e.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
