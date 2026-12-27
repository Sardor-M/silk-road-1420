/**
 * Asks for a landing from many random spots in the air, also over roofs, rocks and water. It fails if one finds no ground.
 *   node tools/carpet/landings.mjs [place=samarkand] [spots=150] [seed=1]
 */
import { open } from '../explore/browser.mjs';

const [place = 'samarkand', count = 150, seed = 1] = process.argv.slice(2);
const { page, errors, close } = await open(`place=${place}&quality=low&hud=0&bot`, { width: 480, height: 270 });
try {
  const result = await page.evaluate(
    async (count, seed) => {
      const [{ createSpace }, { createSpots }, { rangeOf }] = await Promise.all(
        ['space', 'spots', 'ranges'].map((name) => import(`/src/carpet/${name}.js`)),
      );
      const { ctx } = window.__app,
        range = rangeOf(ctx.place),
        space = createSpace(ctx, range),
        spots = createSpots(ctx, space);
      while (!space.read(50)) await new Promise((done) => setTimeout(done));
      const { minX, maxX, minZ, maxZ } = range,
        lost = [];
      let state = Number(seed),
        far = 0,
        tried = 0;
      const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < count * 20 && tried < count; i++) {
        const x = minX + random() * (maxX - minX),
          z = minZ + random() * (maxZ - minZ),
          y = ctx.heightAt(x, z) + 4 + random() * 30;
        // rocks and closed rooms are hollow in the map of walls; only air with the sky above it can be reached
        let sky = true;
        for (let up = y; sky && up < y + 70; up += 1) sky = space.free(x, up, z);
        if (!sky) continue;
        tried++;
        const from = { position: new ctx.THREE.Vector3(x, y, z), heading: random() * 6.28, speed: random() * 20 };
        const found = spots.landing(from);
        if (!found) lost.push([x, y, z].map(Math.round));
        else if (Math.hypot(found.at.x - x, found.at.z - z) > 50) far++;
        if (i % 5 === 0) await new Promise((done) => setTimeout(done));
      }
      return { tried, far, lost: lost.length, where: lost.slice(0, 12) };
    },
    Number(count),
    seed,
  );
  console.log(place.padEnd(10), JSON.stringify(result));
  if (result.lost || errors.length || !result.tried) process.exitCode = 1;
} finally {
  await close();
}
