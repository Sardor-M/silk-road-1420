/**
 * Photographs every material from close by and puts the pictures on one sheet for docs/SURFACES.md.
 *   node tools/surfaces/portraits.mjs [out.jpg]      needs the dev server
 */
import { openBrowser, SITE } from '../browser.mjs';
import sharp from 'sharp';
import { LAYER_NAMES } from '../../src/world/bazaar/layers.js';
import { STYLES } from '../../src/surfaces/styles.js';

const OUT = process.argv[2] ?? 'docs/surfaces.jpg',
  SHOT = 480,
  CELL = 300,
  ACROSS = 7,
  LABEL = 26;
const MARKS = ['soot', 'stain', 'moss', 'scrape', 'hand', 'tally', 'star', 'crack'];
const WALLS = {
  girih_stars: [-30, 3],
  bannai_lozenge: [-20.5, 3],
  panel_star: [-12.6, 3],
  brick_plain: [23, 1.6],
  turquoise_glaze: [30, 4.6],
  marble: [8, 0.6],
};

/** Name, then where the camera stands and what it looks at. */
const views = [
  ...LAYER_NAMES.map((name, i) => [name, [i * 1.6 + 0.35, 1.35, 15.35], [i * 1.6 - 0.05, 1.05, 14.2]]),
  ...Object.keys(STYLES).map((name, i) => [`style: ${name}`, [-1.25 - i * 1.6, 1.35, 15.35], [-1.65 - i * 1.6, 1.05, 14.2]]),
  ...MARKS.map((name, i) => [`mark: ${name}`, [40.95 + i * 1.18, 1.35, 15.4], [40.9 + i * 1.18, 1.3, 14.2]]),
  ['tetherRing', [40.5, 1.3, 14.9], [40.3, 1.13, 14.25]],
  ...Object.entries(WALLS).map(([name, [x, y]]) => [`tile: ${name}`, [x + 0.5, y, 1.1], [x, y, 0]]),
];

const browser = await openBrowser({ defaultViewport: { width: SHOT, height: SHOT, deviceScaleFactor: 2 } });
try {
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.log('[pageerror]', error.message));
  await page.goto(`${SITE}/?place=samarkand&only=tiles&time=day&hud=0&cam=0,1,16,0,1,14`);
  await page.waitForFunction('window.__ready', { timeout: 60000 });
  const parts = [];
  for (const [n, [name, from, to]] of views.entries()) {
    await page.evaluate(
      async (eye, target) => {
        const { camera } = window.__app.ctx;
        camera.position.set(...eye);
        camera.lookAt(...target);
        await new Promise((done) => setTimeout(done, 450));
      },
      from,
      to,
    );
    const left = (n % ACROSS) * CELL,
      top = Math.floor(n / ACROSS) * (CELL + LABEL);
    const text = `<svg width="${CELL}" height="${LABEL}"><text x="6" y="18" font-family="Helvetica" font-size="15"
      fill="#222">${name}</text></svg>`;
    parts.push({
      input: await sharp(await page.screenshot())
        .resize(CELL - 4)
        .toBuffer(),
      left,
      top,
    });
    parts.push({ input: Buffer.from(text), left, top: top + CELL - 4 });
  }
  const height = Math.ceil(views.length / ACROSS) * (CELL + LABEL);
  await sharp({ create: { width: ACROSS * CELL, height, channels: 3, background: '#f4f1ea' } })
    .composite(parts)
    .jpeg({ quality: 84 })
    .toFile(OUT);
  console.log('saved', OUT);
} finally {
  await browser.close();
}
