import { ball, heap, rod } from '../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../world/bazaar/kit/joinery.js';
import { fodder } from '../../../world/bazaar/square/carts.js';
import { buildMelonField } from './melonfield.js';
import { EARTH, boardDoor, mudWall } from './parts.js';
import { COUNTRY, DITCHES, beside, toLine } from '../layout.js';

const LEFT = beside(COUNTRY.points, -COUNTRY.half - 1.2),
  RIGHT = beside(COUNTRY.points, COUNTRY.ditch + 1.5);

/** Points and headings every `step` metres along a line, facing its right-hand side. */
function along(line, step, from = 0, to = Infinity) {
  const out = [];
  for (let i = 1, run = 0; i < line.length; i++) {
    const [ax, az] = line[i - 1],
      dx = line[i][0] - ax,
      dz = line[i][1] - az,
      l = Math.hypot(dx, dz),
      n = Math.max(1, Math.round(l / step));
    for (let q = 0; q < n; q++) {
      const s = run + ((q + 0.5) * l) / n;
      if (s >= from && s <= to)
        out.push({
          x: ax + (dx * (q + 0.5)) / n,
          z: az + (dz * (q + 0.5)) / n,
          w: l / n,
          heading: Math.atan2(-dz, dx),
          s,
        });
    }
    run += l;
  }
  return out;
}

/** Orchard walls, a melon keeper's hut and threshing floors beside the road south. Trees go to site.trees and poplars. */
export function buildOutside(site) {
  const poplars = [],
    orchard = [];
  for (const [line, side, end] of [
    [LEFT, 1, 78],
    [RIGHT, -1, 104],
  ])
    for (const p of along(line, 5.2, 9, end)) {
      const k = site.kit(`road-${p.s < 60 ? 0 : 1}`, p.x, p.z, p.heading + (side > 0 ? 0 : Math.PI), `orchard${side}${Math.round(p.s)}`),
        r = k.rnd,
        gate = Math.abs(p.s - (side > 0 ? 40 : 62)) < 2.7,
        fallen = !gate && r.chance(0.16);
      if (gate) {
        for (const s of [-1, 1]) mudWall(k, p.w / 2 - 0.75, 1.9, s * (p.w / 4 + 0.38), 0, { mud: EARTH[3] });
        boardDoor(k, 0, 0.02, 0, { w: 1.3, h: 1.75 });
      } else mudWall(k, p.w + 0.1, fallen ? 0.8 : r.range(1.55, 1.95), 0, 0, { mud: EARTH[Math.floor(p.s / 11) % 3] });
      k.collideBox(0, 0, p.w + 0.2, 0.6);
      if (!fallen && r.chance(0.35))
        for (let i = 0; i < 16; i++)
          k.solid(
            rod(
              [r.around(0, p.w / 2), 1.7, r.around(-0.05, 0.1)],
              [r.around(0, p.w / 2), 2.15 + r.around(0, 0.15), r.around(0, 0.3)],
              0.011,
              4,
            ),
            { layer: 'log', tint: 0xa89478 },
          ); // thorn branches keep the goats out
    }
  const blocked = (x, z, room) => toLine(x, z, COUNTRY.points) < room || DITCHES.some((d) => toLine(x, z, d) < 1.4);
  for (const [line, off] of [
    [beside(COUNTRY.points, -COUNTRY.half - 3.4), 1],
    [beside(COUNTRY.points, COUNTRY.ditch + 3.8), 2],
  ])
    for (const p of along(line, 2.7, 12, off === 1 ? 126 : 150)) {
      const j = (Math.sin(p.s * 12.9898) * 43758.5453) % 1;
      if (Math.abs(j) > 0.16) poplars.push({ x: p.x + j * 0.5, z: p.z + j * 0.4, size: 0.78 + Math.abs(j) * 0.42 });
    }
  for (let x = -34; x > -112; x -= 5.4)
    for (let q = 0; q < 6; q++)
      for (const s of [-1, 1]) {
        const c = COUNTRY.points,
          i = c.findIndex(([px]) => px < x),
          t = (c[i - 1][0] - x) / (c[i - 1][0] - c[i][0]),
          mid = c[i - 1][1] + (c[i][1] - c[i - 1][1]) * t,
          j = (Math.sin(x * 7.1 + q * 31.7 + s) * 4371.31) % 1;
        const z = mid + s * (13.5 + q * 5.6) + j;
        if (!blocked(x + j, z, 9)) orchard.push({ x: x + j * 1.4, z, size: 0.72 + Math.abs(j) * 0.5 });
      }
  buildMelonField(site);
  fodder(site.kit('road-1', -122, -34.5, 0, 'f1'), 0, 0, 0, 1.5);
  fodder(site.kit('road-0', -31, 5.2, 0, 'f2'), 0, 0, 0, 1.0);
  for (const [x, z, h] of [
    [-152, -9, 1.7],
    [-159, -4, 1.5],
    [-166, -10, 1.8],
    [-171, -58, 1.6],
    [-128, -58, 1.5],
  ])
    fodder(site.kit('road-1', x, z, 0, `hay${x}`), 0, 0, 0, h);
  milestone(site);
  return { poplars, orchard };
}

/** A cairn beside the open road, where people leave a stone for a safe journey. */
function milestone(site) {
  const k = site.kit('road-1', -158, -24.4, 0, 'cairn'),
    r = k.rnd,
    stone = () => ({ layer: 'ground', tint: r.pick([0xe0d6c4, 0xc8beb0, 0xf0e4d0]), shift: shift(k) });
  k.solid(heap(0.82, 0.8, 12, 6, 3), stone(), 0, -0.05, 0);
  for (let i = 0; i < 74; i++) {
    const t = (i / 74) ** 1.25,
      a = i * 2.4 + r.around(0, 0.3),
      q = 0.92 * (1 - t);
    k.solid(
      ball(0.17, 0.115, 8, 6, { wobble: 0.25, seed: i }),
      stone(),
      Math.cos(a) * q,
      t * 0.82 - 0.05,
      Math.sin(a) * q,
      [r.around(0, 0.35), r.next() * 6, r.around(0, 0.35)],
      r.range(0.65, 1.3),
    );
  }
  k.collideCircle(0, 0, 1.0);
}
