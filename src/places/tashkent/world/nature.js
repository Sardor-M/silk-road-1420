import { createNature } from '../../../nature/index.js';
import { random, smoothstep } from '../../../world/landscape/noise.js';
import { COUNTRY, DITCHES, LANE, MARKET, SQUARE, beside, toLine } from '../layout.js';
import { DONKEYS } from './packs.js';
import { POND } from './pond.js';

/** Calls make(x, z, rx, rz) about every `step` metres along a line; rx, rz points to its right. */
function walk(r, line, step, make) {
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1],
      dx = line[i][0] - ax,
      dz = line[i][1] - az,
      long = Math.hypot(dx, dz);
    for (let s = r() * step; s < long; s += step * r.range(0.5, 1.5))
      make(ax + (dx * s) / long, az + (dz * s) / long, -dz / long, dx / long);
  }
}

function groundCover(site, share) {
  const r = random(19),
    list = [];
  const put = (kind, x, z, size = 1, tint) => {
    const room = kind === 'reeds' ? 0.45 : 0.1;
    if (site.bridges.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + room)) return;
    list.push({ kind, x, z, y: site.heightAt(x, z), size, tint });
  };

  // the wet banks of the ditches
  for (const line of DITCHES) {
    for (const [off, step, size] of [
      [-0.42, 0.3, 0.9],
      [0.42, 0.26, 1.05],
      [-0.62, 0.55, 0.7],
      [0.62, 0.5, 0.85],
    ]) {
      walk(r, line, step / share, (x, z, rx, rz) => {
        const o = off + r.range(-0.1, 0.1),
          kind = r.pick(['grass', 'grass', 'grass', 'herbs', 'dryGrass']);
        put(kind, x + rx * o, z + rz * o, size * r.range(0.6, 1.15), r.range(-0.6, 0.5));
      });
    }
    walk(r, line, 5.5 / share, (x, z, rx, rz) => put('reeds', x + rx * 0.33, z + rz * 0.33, r.range(0.45, 0.7)));
  }

  // the feet of the walls in the lane, and what people and camels leave in its middle
  for (const side of [-1, 1]) {
    const foot = beside(LANE.points, side * (LANE.half - 0.22));
    walk(r, foot, 0.8 / share, (x, z, rx, rz) => {
      const o = -side * Math.abs(r.range(0, 0.5));
      put(
        r.pick(['dryGrass', 'grass', 'herbs', 'pebbles', 'clods', 'clods', 'straw', 'leaves']),
        x + rx * o,
        z + rz * o,
        r.range(0.45, 0.85),
        r.range(0, 0.9),
      );
    });
  }
  walk(r, LANE.points, 0.42 / share, (x, z, rx, rz) => {
    const side = r.range(-1, 1),
      o = Math.sign(side) * Math.abs(side) ** 0.6 * (LANE.half - 0.6);
    put(r.pick(['pebbles', 'pebbles', 'straw', 'straw', 'leaves', 'clods', 'dung']), x + rx * o, z + rz * o, r.range(0.7, 1.2));
  });

  // square, road and fields
  for (let i = 0; i < 420 * share; i++)
    put(r.pick(['pebbles', 'pebbles', 'clods', 'dung', 'straw']), r.range(SQUARE.x0 + 1, SQUARE.x1 - 1), r.range(-14, 13));
  walk(r, beside(COUNTRY.points, -COUNTRY.half - 0.75), 0.4 / share, (x, z) => {
    put(
      r.pick(['dryGrass', 'grass', 'herbs', 'camelThorn', 'dryGrass']),
      x + r.range(-0.3, 0.3),
      z + (x < -104 ? r.range(-1.6, 3.4) : r.range(-0.3, 0.3)),
      r.range(0.6, 1.1),
    );
  });
  walk(r, beside(COUNTRY.points, COUNTRY.half - 0.3), 0.7 / share, (x, z) => {
    put(r.pick(['dryGrass', 'grass', 'pebbles', 'wormwood', 'stones']), x + r.range(-0.8, 0.8), z + r.range(-1.3, 1.6), r.range(0.5, 0.9));
  });
  walk(r, COUNTRY.points, 0.5 / share, (x, z, rx, rz) => {
    const o = r.range(-1, 1) * COUNTRY.half;
    put(r.pick(['pebbles', 'pebbles', 'clods', 'dung', 'straw']), x + rx * o, z + rz * o);
  });
  for (let i = 0; i < 5200 * share; i++) {
    const x = -26 - r() * 150,
      z = -30 + r.range(-46, 58),
      d = toLine(x, z, COUNTRY.points);
    if (d < 7.8 || (d > 30 && r() < 0.6)) continue;
    put(r.pick(['grass', 'grass', 'dryGrass', 'herbs']), x, z, r.range(0.7, 1.4));
  }
  for (const t of site.trees) {
    if (t.far) continue;
    for (let i = 0; i < 12 * share; i++) {
      const a = r() * 6.283,
        d = r.range(0.6, 1 + t.height * 0.5);
      put('leaves', t.x + Math.cos(a) * d, t.z + Math.sin(a) * d);
    }
  }
  return list;
}

function animalPlan(ground, cats) {
  const heightAt = (x, z) => cats.find((c) => Math.hypot(c.x - x, c.z - z) < 1)?.y ?? ground(x, z);
  const dry = (x, z) => DITCHES.every((d) => toLine(x, z, d) > 0.7);
  const inLane = (x, z) => dry(x, z) && toLine(x, z, LANE.points) < LANE.half - 0.5;
  const inSquare = (x, z) => x > SQUARE.x0 + 2 && x < SQUARE.x1 - 2 && Math.hypot(x - POND.x, z - POND.z) > 8;
  const inMarket = (x, z) => x > MARKET.x0 && Math.abs(z) < 2.4;
  return {
    heightAt,
    flocks: [
      { kind: 'pigeon', x: 204.2, z: 66, r: 1.6, count: 9, free: inLane },
      {
        kind: 'sparrow',
        x: 206.6,
        z: 58,
        r: 1.8,
        count: 8,
        free: inLane,
      },
      { kind: 'hen', x: 204.0, z: 50, r: 2.2, count: 4, free: inLane },
      {
        kind: 'rooster',
        x: 204.2,
        z: 49,
        r: 1.6,
        count: 1,
        free: inLane,
      },
      { kind: 'myna', x: 197, z: 27, r: 2, count: 4, free: inLane },
      { kind: 'hoopoe', x: 182, z: 8.4, r: 1.6, count: 1, free: inLane },
      { kind: 'sparrow', x: 176, z: 3.6, r: 1.6, count: 7, free: inLane },
      {
        kind: 'pigeon',
        x: 88,
        z: 0.4,
        r: 1.5,
        count: 10,
        free: inMarket,
      },
      { kind: 'pigeon', x: 20.5, z: 3.5, r: 3, count: 24, free: inSquare },
      {
        kind: 'pigeon',
        x: 35.5,
        z: -5.2,
        r: 1.3,
        count: 8,
        free: inSquare,
      },
      { kind: 'sparrow', x: 28, z: 9, r: 2.5, count: 9, free: inSquare },
      { kind: 'pigeon', x: -68, z: -9.5, r: 1.6, count: 8 },
    ],
    fliers: [
      { kind: 'swallow', x: 201, y: 5.2, z: 48, r: 13, count: 6 },
      { kind: 'swallow', x: POND.x, y: 4, z: POND.z, r: 13, count: 6 },
      { kind: 'stork', x: 10, y: 34, z: -10, r: 38, count: 3 },
    ],
    beasts: [
      ...cats,
      { kind: 'cat', x: 203.4, z: 61.5, heading: 1.2, doing: 'sit' },
      {
        kind: 'dog',
        x: 203.6,
        z: 38.4,
        r: 1.5,
        heading: 0.5,
        free: inLane,
      },
      { kind: 'cat', x: 28.5, z: 14.5, r: 2, free: inSquare },
      ...DONKEYS.map(({ x, z, heading }) => ({ kind: 'donkey', x, z, heading, doing: 'stand' })),
      { kind: 'dog', x: 30.6, z: 15.8, heading: 0.7, doing: 'lie' },
      { kind: 'dog', x: -11.0, z: 1.2, heading: 1.4, doing: 'lie' },
      { kind: 'goat', x: -3, z: -11, r: 2.5, count: 3, free: inSquare },
      { kind: 'sheep', x: -128, z: -14, r: 7, count: 9 },
      { kind: 'dog', x: -119, z: -16, r: 2, doing: 'lie' },
    ],
    lizards: [
      { x: -60, z: -13.4, r: 1, count: 2 },
      { x: -96, z: -27, r: 1, count: 2 },
    ],
    dragonflies: [
      { x: POND.x, z: POND.z, y: 0.75, r: 3.4, count: 6 },
      { x: 208.6, z: 60, y: 0.5, r: 0.8, count: 2 },
    ],
    flies: [
      { x: 204.8, y: 1.3, z: 63, r: 0.7, count: 16 },
      { x: 198, y: 1.7, z: 30, r: 0.9, count: 18 },
      { x: 24, y: 1.4, z: -12, r: 0.8, count: 16 },
    ],
  };
}

/**
 * Trees, vines, ground cover and animals. `growing` holds the poplars and the orchard along the road, and `farther`
 * trees of the country.
 */
export async function plantTown(ctx, { site, growing, cats, light, haze }) {
  const { heightAt } = site;
  const nature = await createNature(ctx, { light: light.at().r, haze });
  const stand = (t) => ({ ...t, y: heightAt(t.x, t.z) });
  const trees = nature.trees(site.trees.map(stand));
  const country = nature.trees(
    [
      ...growing.poplars.map((t) => ({ ...t, kind: 'poplar', height: 13 * t.size })),
      ...growing.orchard.map((t) => ({ ...t, kind: 'apricot', height: 5.5 * t.size })),
      ...growing.farther,
    ].map(stand),
  );
  const cover = nature.cover(groundCover(site, [0.4, 0.7, 1][ctx.quality.detail])),
    animals = await nature.animals(animalPlan(heightAt, cats));
  const vines = nature.vines(site.vines);
  return {
    objects: [trees.object, country.object, cover.object, animals.object, vines.object],
    trunks: trees.colliders.filter((_, i) => i < site.trees.length && !site.trees[i].far),
    update(dt) {
      const eye = ctx.camera.position;
      // the city wall and the market hide the road from most of the ride
      country.shown = eye.x < 54 || eye.y > 6;
      country.fullness = Math.max(0.25 + 0.35 * smoothstep(2, -26, eye.x), 0.8 * smoothstep(12, 30, eye.y));
      nature.update(dt);
    },
  };
}
