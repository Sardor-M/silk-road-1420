import { clamp01, noise2, random } from '../../../../world/landscape/noise.js';
import { onRoad } from '../plan.js';
import { sheepShape, walkerShape } from './shapes.js';
import { troop } from './troop.js';

/** Flocks out on the plain, away from the road: middle, how many sheep, how wide they spread, and where they are driven. */
const FLOCKS = [
  { x: -128, z: -338, count: 46, wide: 17, heading: 2.2 },
  { x: 142, z: -398, count: 38, wide: 14, heading: -1.9 },
  { x: -168, z: -648, count: 30, wide: 12, heading: 0.7 },
  { x: 176, z: -60, count: 34, wide: 14, heading: 2.9 },
];
const KINDS = 3,
  /** Metres that a flock wanders to and fro. */
  WANDER = 9;

/** Sheep that graze far off, each flock with its shepherd. They stand in the first light and lie low in the storm. */
export function createFarFlocks(heightAt, front, storm) {
  const r = random(71),
    sheep = [],
    herders = FLOCKS.map(() => ({ stride: 0 }));
  FLOCKS.forEach((flock, n) => {
    for (let i = 0; i < flock.count; i++) {
      const turn = r() * 6.283,
        out = r() ** 0.6 * flock.wide;
      sheep.push({
        flock: n,
        x: Math.cos(turn) * out,
        z: Math.sin(turn) * out * 0.7,
        seed: r() * 90,
        size: r() < 0.2 ? r.range(0.6, 0.75) : r.range(0.95, 1.15),
        stride: r() * 6,
        heading: flock.heading + r.range(-0.9, 0.9),
      });
    }
  });
  const troops = Array.from({ length: KINDS }, (_, k) =>
      troop(sheepShape(k), Math.ceil((sheep.length - k) / KINDS), front, { swing: 0.5 }),
    ),
    men = troop(walkerShape({ staff: true }), FLOCKS.length, front);
  for (const { mesh } of [...troops, men]) mesh.castShadow = mesh.receiveShadow = true;

  /** Where a flock is now: it drifts back and forth over its pasture. */
  const middle = ({ x, z, heading }, t, n) => {
    const way = Math.sin(t / 95 + n * 1.7) * WANDER;
    return [x + Math.sin(heading) * way, z + Math.cos(heading) * way];
  };

  function update(dt, t) {
    const shown = storm.at < 1.05 || storm.at > 2;
    for (const { mesh } of [...troops, men]) mesh.visible = shown;
    if (!shown) return;
    const middles = FLOCKS.map((flock, n) => middle(flock, t, n));
    sheep.forEach((s, i) => {
      const [mx, mz] = middles[s.flock],
        x = mx + s.x + 1.6 * noise2(t / 19, s.seed, 3),
        z = mz + s.z + 1.6 * noise2(t / 19, s.seed + 40, 4),
        walks = clamp01(noise2(t / 7, s.seed, 6) * 2.4);
      s.stride += walks * 5 * dt;
      const heading = s.heading + 0.7 * noise2(t / 23, s.seed, 8);
      troops[i % KINDS].put((i / KINDS) | 0, x, heightAt(x, z), z, heading, s.size, s.stride, walks);
    });
    FLOCKS.forEach((flock, n) => {
      const [mx, mz] = middles[n],
        // the shepherd stands on the side of the road and keeps an eye on it
        side = Math.sign(onRoad(mx, mz).side) || 1,
        x = mx + side * -(flock.wide + 4) * 0.8,
        z = mz + 5,
        walks = clamp01(noise2(t / 9, n * 13, 9) * 2);
      herders[n].stride += walks * 4 * dt;
      men.put(n, x, heightAt(x, z), z, flock.heading + 0.8, 1.04, herders[n].stride, walks);
    });
    for (const group of [...troops, men]) group.done();
  }
  return { meshes: [...troops, men].map((group) => group.mesh), update };
}
