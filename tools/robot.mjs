/**
 * A robot rider. It rides the real controls and collision code without drawing,
 * so hours of riding take seconds, and lists every place where a camel gets stuck.
 * It also checks that the exit can be reached.
 *   node tools/robot.mjs [rides=300] ["extra query"] [seed=7]      different seeds can run side by side
 */
import { openBrowser, SITE } from './browser.mjs';

const rides = Number(process.argv[2] || 300),
  query = process.argv[3] || 'hud=0&quality=low',
  firstSeed = Number(process.argv[4] || 7);
const browser = await openBrowser({ protocolTimeout: 100000, defaultViewport: { width: 640, height: 360 } });
let bad = 1;
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 400)));
  await page.goto(`${SITE}/?${query}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready || document.body.dataset.failed', { timeout: 60000 });
  const result = await page.evaluate(
    async (rideCount, firstSeed) => {
      const { ctx, renderer } = window.__app;
      renderer.setAnimationLoop(null);
      const { createRider } = await import('/src/ride/rider.js');
      const { minX, maxX, minZ, maxZ } = ctx.layout.playable;
      const CELL = 1,
        nx = Math.ceil((maxX - minX) / CELL),
        nz = Math.ceil((maxZ - minZ) / CELL);
      const free = new Uint8Array(nx * nz),
        reach = new Int32Array(nx * nz).fill(-1);
      for (let j = 0; j < nz; j++)
        for (let i = 0; i < nx; i++) {
          const p = { x: minX + (i + 0.5) * CELL, z: minZ + (j + 0.5) * CELL };
          free[j * nx + i] = ctx.collision.resolve(p) ? 0 : 1;
        }
      const cell = (x, z) => Math.floor((z - minZ) / CELL) * nx + Math.floor((x - minX) / CELL);
      // flood from the start: what can be reached, and how
      const s = ctx.layout.start,
        queue = [cell(s.x, s.z)];
      reach[queue[0]] = queue[0];
      for (let h = 0; h < queue.length; h++) {
        const c = queue[h],
          x = c % nx;
        for (const [d, ok] of [
          [1, x < nx - 1],
          [-1, x > 0],
          [nx, true],
          [-nx, true],
        ]) {
          const n = c + d;
          if (ok && n >= 0 && n < free.length && free[n] && reach[n] < 0) {
            reach[n] = c;
            queue.push(n);
          }
        }
      }
      const pathTo = (from, to) => {
        // breadth-first, from a cell to a cell
        const prev = new Int32Array(nx * nz).fill(-1),
          q = [from];
        prev[from] = from;
        for (let h = 0; h < q.length && prev[to] < 0; h++)
          for (const d of [1, -1, nx, -nx]) {
            const n = q[h] + d;
            if (n >= 0 && n < free.length && free[n] && prev[n] < 0 && Math.abs((n % nx) - (q[h] % nx)) <= 1) {
              prev[n] = q[h];
              q.push(n);
            }
          }
        if (prev[to] < 0) return null;
        const out = [];
        for (let c = to; c !== from; c = prev[c]) out.push(c);
        return out.reverse();
      };
      const stuck = {};
      let done = 0,
        metres = 0,
        backed = 0;
      let seed = firstSeed;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const drive = { throttle: 1, steer: 0, hurry: false };
      const rider = createRider({ input: { state: drive }, collision: ctx.collision, heightAt: ctx.heightAt, start: s });
      for (let r = 0; r < rideCount; r++) {
        const goal = queue[Math.floor(rnd() * queue.length)],
          st = rider.state;
        let path = pathTo(cell(st.position.x, st.position.z), goal),
          look = 6;
        if (!path) {
          rider.reset();
          continue;
        }
        drive.hurry = rnd() > 0.5;
        const backedBefore = backed;
        let k = 0,
          still = 0,
          fail = false,
          best = 0;
        for (let step = 0; step < 60 * 300 && k < path.length - 1; step++) {
          while (k < path.length - 1) {
            const c = path[k],
              dx = minX + ((c % nx) + 0.5) * CELL - st.position.x,
              dz = minZ + (Math.floor(c / nx) + 0.5) * CELL - st.position.z;
            if (dx * dx + dz * dz < look) k++;
            else break;
          }
          const c = path[k],
            want = Math.atan2(minX + ((c % nx) + 0.5) * CELL - st.position.x, minZ + (Math.floor(c / nx) + 0.5) * CELL - st.position.z);
          const err = Math.atan2(Math.sin(want - st.heading), Math.cos(want - st.heading));
          drive.steer = Math.max(-1, Math.min(1, err * 2.5));
          drive.throttle = Math.abs(err) > (look < 6 ? 0.5 : 1.2) ? 0 : look < 6 ? 0.6 : 1;
          // blocked for two seconds: back away for one, then plan again from here and follow the plan closely
          if (still > 120 && still <= 180) {
            drive.throttle = -1;
            drive.steer = 0;
            backed++;
          }
          if (still === 181) {
            const again = pathTo(cell(st.position.x, st.position.z), goal);
            if (again) {
              path = again;
              k = best = 0;
              look = 1.2;
              drive.hurry = false;
            }
          }
          const before = st.distance;
          rider.update(1 / 60);
          metres += st.distance - before;
          if (k > best) {
            best = k;
            still = 0;
          } else if (++still > 60 * 9 || backed > 60 * 6 + backedBefore) {
            fail = true;
            break;
          }
        }
        if (fail) {
          const key = `${Math.round(st.position.x / 3) * 3},${Math.round(st.position.z / 3) * 3}`;
          stuck[key] = (stuck[key] || 0) + 1;
          rider.reset();
        } else done++;
      }
      const heights = queue.map((c) => ctx.heightAt(minX + ((c % nx) + 0.5), minZ + Math.floor(c / nx) + 0.5));
      const row = []; // a small map, 3 m per letter, north to the right, east at the bottom
      for (let j = 0; j < nz; j += 5) {
        let line = '';
        for (let i = 0; i < nx; i += 3) line += reach[j * nx + i] >= 0 ? '.' : free[j * nx + i] ? '?' : '#';
        row.push(line);
      }
      const { exit } = ctx.layout;
      return {
        exit: !exit ? 'none' : reach[cell(exit.x, exit.z)] >= 0 ? 'reachable' : 'BLOCKED',
        rides: done,
        of: rideCount,
        km: +(metres / 1000).toFixed(1),
        secondsBackingUp: Math.round(backed / 60),
        stuck,
        reachable: queue.length,
        sealedOff: free.reduce((a, b) => a + b, 0) - queue.length,
        height: heights.length
          ? [heights.reduce((a, b) => Math.min(a, b)), heights.reduce((a, b) => Math.max(a, b))].map((v) => +v.toFixed(2))
          : null,
        shapes: ctx.collision.shapes.size,
        map: row,
      };
    },
    rides,
    firstSeed,
  );
  const { map, ...rest } = result;
  console.log(JSON.stringify(rest, null, 1));
  console.log(map.join('\n'));
  bad = Object.keys(result.stuck).length || result.exit === 'BLOCKED' ? 1 : 0;
} catch (e) {
  console.log('FAILED', e.message);
} finally {
  await browser.close();
}
process.exit(bad);
