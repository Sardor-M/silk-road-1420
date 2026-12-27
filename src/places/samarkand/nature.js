import { createNature } from '../../nature/index.js';
import { random, smoothstep } from '../../world/landscape/noise.js';
import { CHANNEL, FOOTPRINTS, toRect, TRACKS, TREES, WALLS } from '../../world/landscape/plan.js';

const { madrasa, khanaqah, caravanserai, channel, street } = FOOTPRINTS;
/** The brick paving before the madrasa is swept every morning. */
const PAVING = { x0: -44, x1: 44, z0: 0, z1: 13 };

const free = (x, z) =>
  toRect(x, z, channel) > 0.5 &&
  toRect(x, z, madrasa) > 1.5 &&
  toRect(x, z, PAVING) > 0.5 &&
  toRect(x, z, caravanserai) > 0.4 &&
  toRect(x, z, khanaqah) > 0.4 &&
  toRect(x, z, street) > 2;

function groundCover(heightAt, share) {
  const r = random(23),
    list = [];
  const put = (kind, x, z, size = 1, tint) => {
    if (free(x, z) && Math.abs(x) < 71 && z < 105.5) list.push({ kind, x, z, y: heightAt(x, z), size, tint });
  };
  for (const { a, b } of WALLS) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      nx = -(b[1] - a[1]) / long,
      nz = (b[0] - a[0]) / long;
    const inward = Math.sign(nx * -a[0] + nz * (52 - a[1]));
    for (let s = r(); s < long; s += r.range(0.2, 0.6) / share) {
      const out = inward * (0.5 + 1.9 * r() ** 2),
        t = s / long;
      const kind = r.pick(['dryGrass', 'grass', 'herbs', 'dryGrass', 'leaves', 'clods', 'pebbles']);
      put(kind, a[0] + (b[0] - a[0]) * t + nx * out, a[1] + (b[1] - a[1]) * t + nz * out, r.range(0.55, 1.1), r.range(-0.2, 0.9));
    }
  }
  for (const side of [-1, 1]) {
    for (let z = 1; z < CHANNEL.z1; z += r.range(0.16, 0.42) / share) {
      if (CHANNEL.bridges.some((b) => Math.abs(z - b.z) < b.width / 2 + 0.5)) continue;
      const x = (side < 0 ? CHANNEL.x0 : CHANNEL.x1) + side * (0.55 + 0.8 * r() ** 2);
      put(r.pick(['grass', 'grass', 'grass', 'herbs', 'dryGrass']), x, z, r.range(0.6, 1.2), r.range(-0.6, 0.4));
    }
  }
  for (const track of TRACKS) {
    for (let i = 1; i < track.length; i++) {
      const [ax, az] = track[i - 1],
        [bx, bz] = track[i],
        long = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s < long; s += r.range(0.5, 1.6) / share) {
        const off = r.range(-3.6, 3.6);
        put(
          r.pick(['dung', 'straw', 'straw', 'pebbles', 'clods']),
          ax + ((bx - ax) * s - (bz - az) * off) / long,
          az + ((bz - az) * s + (bx - ax) * off) / long,
        );
      }
    }
  }
  for (let i = 0; i < 1500 * share; i++) {
    put(r.pick(['pebbles', 'pebbles', 'clods', 'straw', 'leaves', 'dung']), r.range(-70, 70), r.range(13, 105));
  }
  for (const t of TREES) {
    for (let i = 0; i < 40 * share; i++) {
      const a = r() * 6.283,
        d = r.range(0.5, t.height * 0.5);
      put(i % 4 ? 'leaves' : 'grass', t.x + Math.cos(a) * d, t.z + Math.sin(a) * d, r.range(0.7, 1.1));
    }
  }
  return list;
}

function animalPlan(heightAt) {
  return {
    heightAt,
    flocks: [
      { kind: 'pigeon', x: -9, z: 26, r: 5, count: 26, free },
      { kind: 'pigeon', x: 22, z: 17, r: 3, count: 12, free },
      { kind: 'sparrow', x: -56, z: 84, r: 2.4, count: 9, free },
      { kind: 'myna', x: 52, z: 72, r: 2.5, count: 5, free },
      { kind: 'hen', x: -63, z: 41, r: 2.4, count: 5, free },
      { kind: 'rooster', x: -62, z: 38, r: 1.6, count: 1, free },
    ],
    fliers: [
      { kind: 'swallow', x: 0, y: 12, z: 18, r: 22, count: 9 },
      { kind: 'stork', x: 10, y: 52, z: 60, r: 60, count: 3 },
    ],
    beasts: [
      { kind: 'donkey', x: 56.6, z: 62.5, heading: 2.2, doing: 'stand', free },
      { kind: 'sheep', x: 37.6, z: 97, r: 2.6, count: 9, free },
      ...[
        [44.2, 96.7, 0.1],
        [46.6, 96.6, -0.2],
        [49, 96.8, 0.15],
        [51.6, 96.6, 0],
      ].map(([x, z, heading]) => ({ kind: 'donkey', x, z, heading, doing: 'stand', free })),
      ...[
        [37, 79.5],
        [36.9, 82.4],
      ].map(([x, z]) => ({ kind: 'donkey', x, z, heading: 1.5, doing: 'graze', free })),
      { kind: 'dog', x: 42.6, z: 87, r: 2, doing: 'lie', free },
      { kind: 'dog', x: -58, z: 26, r: 4, free },
      { kind: 'cat', x: -64.6, z: 65.4, heading: 1.6, doing: 'sit' },
    ],
    dragonflies: [{ x: 60, z: 30, y: 0.5, r: 1.2, count: 4 }],
  };
}

/** Old trees, weeds, litter and animals of the square, and the trees in the yards of the town. */
export async function plantSquare(ctx, { heightAt, haze, townTrees }) {
  const { detail } = ctx.quality,
    nature = await createNature(ctx, { haze });
  const trees = nature.trees(TREES.map((t) => ({ ...t, y: heightAt(t.x, t.z) - 0.05 })));
  const nearest = townTrees.sort((a, b) => a.away - b.away).slice(0, [140, 260, 420][detail]);
  const town = nature.trees(nearest.map((t) => ({ ...t, y: t.y - 0.1 })));
  const cover = nature.cover(groundCover(heightAt, [0.35, 0.65, 1][detail])),
    animals = await nature.animals(animalPlan(heightAt));
  return {
    objects: [trees.object, town.object, cover.object, animals.object],
    colliders: trees.colliders,
    update(dt) {
      const { x, y, z } = ctx.camera.position,
        inStreet = toRect(x, z, street) === 0 && y < 6 && z > 112;
      trees.shown = town.shown = !inStreet;
      town.fullness = 0.45 + 0.5 * smoothstep(8, 40, y);
      nature.update(dt);
    },
  };
}
