/**
 * Follows the guided flight of every place in steps of 5 milliseconds. It fails if the carpet touches something solid.
 *   node tools/carpet/ways.mjs [place …]
 */
import { ROAD } from '../../src/places/index.js';
import { open } from '../explore/browser.mjs';

const wanted = process.argv.slice(2);
for (const place of wanted.length ? wanted : ROAD) {
  const { page, errors, close } = await open(`place=${place}&quality=low&hud=0&bot`, { width: 480, height: 270 });
  try {
    const result = await page.evaluate(async () => {
      const [{ createSpace }, { createTour }, { rangeOf }] = await Promise.all(
        ['space', 'tour', 'ranges'].map((name) => import(`/src/carpet/${name}.js`)),
      );
      const { ctx } = window.__app,
        space = createSpace(ctx, rangeOf(ctx.place));
      while (!space.read(50)) await new Promise((done) => setTimeout(done));
      const state = { position: new ctx.THREE.Vector3(), heading: 0, speed: 0, turn: 0, bank: 0, rise: 0, low: 0, distance: 0 };
      const tour = await createTour(ctx, space, state),
        touched = [];
      const began = performance.now();
      tour.begin(null, true);
      const clearing = Math.round(performance.now() - began);
      let jolt = 0,
        rise = null;
      for (let t = 0; t < tour.seconds; t += 0.005) {
        const { x, y, z } = state.position;
        if (!space.free(x, y, z)) touched.push([t.toFixed(2), x.toFixed(1), y.toFixed(1), z.toFixed(1)].join(' '));
        tour.update(0.005);
        const up = (state.position.y - y) / 0.005;
        if (rise !== null) jolt = Math.max(jolt, Math.abs(up - rise));
        rise = up;
      }
      return { touched: touched.length, where: touched.filter((_, i) => i % 4 === 0).slice(0, 8), clearing, jolt: +jolt.toFixed(2) };
    });
    console.log(place.padEnd(10), JSON.stringify(result));
    if (result.touched || errors.length) process.exitCode = 1;
  } finally {
    await close();
  }
}
