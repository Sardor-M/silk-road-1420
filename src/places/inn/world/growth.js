import { luminance, mix, vec3 } from 'three/tsl';
import { createNature } from '../../../nature/index.js';
import { fbm, random, smoothstep } from '../../../world/landscape/noise.js';
import { COURT, GATE, INN, LAYOUT } from '../layout.js';
import { CAMPS, FORECOURT, GARDEN, HALT, MERCHANTS, ROADSIDE_WELL, TENTS, TOWER, WALLSIDE, WOOL } from './camps.js';
import { besideRoad } from './relief.js';
import { CARPETS, CHESS, KITCHEN, MUSIC, NICHE, RUGS, STAR_BED, SUFA, WELL } from './plan.js';

const TAU = Math.PI * 2;
const outsideInn = (x, z) => Math.hypot(Math.max(INN.south - x, x - INN.north, 0), Math.max(INN.west - z, z - INN.east, 0));
const inCourt = (x, z, room) => x > COURT.south + room && x < COURT.north - room && z < COURT.east - room && z > COURT.west + room;

/** Rugs and beds that straw must not lie on. */
const COVERED = [
  ...RUGS.map((r) => ({ ...r, r: 1.9 })),
  { ...KITCHEN, r: 0.9 },
  { ...MUSIC, r: 1.6 },
  { ...CHESS, r: 1.5 },
  { ...CARPETS, r: 1.7 },
  { ...WELL, r: 1.5 },
  { x: -6, z: -228.7, r: 3.4 },
  { ...HALT.hearth, r: 0.7 },
  { ...TENTS.yurt, r: 3 },
  { ...TENTS.hearth, r: 0.7 },
  { ...MERCHANTS.canopy, r: 2.6 },
  { ...MERCHANTS.hearth, r: 0.7 },
  { ...FORECOURT.seller, r: 1.3 },
  { ...FORECOURT.hearth, r: 0.7 },
  ...[...TENTS.ridge, ...WALLSIDE.ridge, WOOL.ridge].map((t) => ({ ...t, r: 1.7 })),
  { ...WALLSIDE.hearth, r: 0.7 },
  { ...WOOL.hearth, r: 0.7 },
];
const covered = (x, z) => COVERED.some((c) => Math.hypot(x - c.x, z - c.z) < c.r);

/** Dry grass, wormwood and camel thorn of the steppe, thin near the road and gone where people camp. */
function steppe(r, share, put) {
  const { minX, maxX, minZ, maxZ } = LAYOUT.playable;
  for (let i = 0; i < 70000 * share; i++) {
    const x = r.range(minX - 40, maxX + 40),
      z = r.range(minZ - 40, maxZ + 40),
      away = outsideInn(x, z),
      road = besideRoad(x, z).distance;
    const camp = Math.min(...CAMPS.map((c) => Math.hypot(x - c.x, z - c.z) - c.r)),
      patch = fbm(x / 9, z / 9, 3, 61) + 0.5 * fbm(x / 31, z / 31, 2, 77);
    const chance =
      smoothstep(1.7, 6, road) * smoothstep(-0.3, 0.28, patch) * smoothstep(-5, 3, camp) * Math.exp(-Math.max(0, road - 30) / 45);
    if (away < 0.6 || r() > chance || (z < -168 && z > GATE.front - 4 && Math.abs(x) < 31)) continue;
    const kind =
      fbm(x / 24, z / 24, 2, 91) > 0
        ? ['dryGrass', 'tussock', 'dryGrass', 'dryGrass', 'camelThorn']
        : ['wormwood', 'dryGrass', 'dryGrass', 'tussock', 'camelThorn'];
    put(r.pick(kind), x, z, r.range(0.6, 1.3), r.range(-0.3, 0.6));
  }
  for (let i = 0; i < 5200 * share; i++) {
    const along = r.range(-176, 10),
      x = r.range(-46, 46),
      close = besideRoad(x, along).distance;
    if (r() < Math.exp(-close / 14)) put(r.pick(['pebbles', 'pebbles', 'stones', 'clods', 'dung', 'pebbles']), x, along, r.range(0.6, 1.2));
  }
}

/** Straw, dung and crumbs of earth where animals stand and goods are unloaded. */
function litter(r, share, put) {
  const around = (kinds, x, z, radius, count) => {
    for (let i = 0; i < count * share; i++) {
      const a = r() * TAU,
        d = Math.sqrt(r()) * radius,
        px = x + Math.cos(a) * d,
        pz = z + Math.sin(a) * d;
      if (!covered(px, pz)) put(r.pick(kinds), px, pz, r.range(0.6, 1.15));
    }
  };
  const stable = ['straw', 'straw', 'straw', 'dung', 'clods'],
    trodden = ['straw', 'pebbles', 'clods', 'straw', 'leaves'];
  for (const [x, z, radius, count] of [
    [-16, -201, 6, 150],
    [14.4, -214.4, 5, 130],
    [-19, -212, 4, 60],
    [18, -207, 3.5, 60],
    [17, -194, 3.5, 60],
  ]) {
    around(stable, x, z, radius, count);
  }
  for (const c of [HALT, TENTS, MERCHANTS, ROADSIDE_WELL, WALLSIDE, WOOL]) around(trodden, c.x, c.z, c.r, 90);
  for (const [x, z] of [
    [44, -156],
    [30, -150],
    [-37, -111],
  ])
    around(stable, x, z, 4, 70);
  around(stable, TENTS.fold.x, TENTS.fold.z, TENTS.fold.r, 120);
  around(stable, 21, -112, 6, 120);
  const { fold, shed } = FORECOURT;
  around(stable, (fold.x0 + fold.x1) / 2, (fold.z0 + fold.z1) / 2, 5, 130);
  around(stable, (shed.x0 + shed.x1) / 2, shed.z + 3, 6, 130);
  around(trodden, 0, -172, 14, 130);
  for (let i = 0; i < 1100 * share; i++) {
    const x = r.range(COURT.south, COURT.north),
      z = r.range(COURT.west, COURT.east);
    if (inCourt(x, z, 0.4) && !covered(x, z))
      put(r.pick(['straw', 'pebbles', 'straw', 'clods', 'dung', 'pebbles', 'leaves']), x, z, r.range(0.8, 1.5));
  }
  around(['leaves'], WELL.x + 3, WELL.z + 3.2, 4.5, 90);
  around(['leaves', 'leaves', 'dryGrass'], ROADSIDE_WELL.x - 4, ROADSIDE_WELL.z - 3, 5, 80);
}

/** A hedge of cut thorn along the ropes of the sheepfold, weeds at the foot of the walls. */
function edges(r, share, put) {
  const { fold } = TENTS;
  for (let i = 0; i < 130; i++) {
    const a = (i / 130) * TAU;
    if (Math.abs(a - 1.57) > 0.17)
      put(
        'camelThorn',
        fold.x + Math.sin(a) * (fold.r + r.around(0.12)),
        fold.z + Math.cos(a) * (fold.r + r.around(0.12)),
        r.range(1.1, 1.7),
      );
  }
  const walk = (ax, az, bx, bz, step) => {
    const long = Math.hypot(bx - ax, bz - az);
    for (let s = 0; s < long; s += (step * r.range(0.4, 1.6)) / share) {
      put(
        r.pick(['dryGrass', 'wormwood', 'dryGrass', 'clods', 'pebbles']),
        ax + ((bx - ax) * s) / long,
        az + ((bz - az) * s) / long,
        r.range(0.5, 1.05),
      );
    }
  };
  for (const s of [INN.south - 0.95, INN.north + 0.95]) walk(s, INN.east, s, INN.west, 0.45);
  walk(INN.south, INN.west - 0.95, -21, INN.west - 0.95, 0.5);
  walk(-10, INN.west - 0.95, INN.north, INN.west - 0.95, 0.5);
}

/** Poplars along the walls and the ditch, apricots between the beds, one mulberry over the gate. */
function orchard() {
  const { x0, x1, z0, z1, ditch, middle, gate } = GARDEN,
    r = random(1395),
    poplars = [],
    fruit = [];
  for (let z = z0 + 2; z < z1; z += 3.4) poplars.push([x0 + 1.6, z + r.range(-0.5, 0.5)]);
  for (let z = z0 - 1; z < z1 + 3; z += 4.6) if (Math.abs(z - gate) > 2.2) poplars.push([ditch + 1.9, z]);
  for (let x = x0 + 6; x < x1 - 3; x += 5.6) {
    for (const z of [middle - 6.4, middle - 11.6, middle + 4.6, gate + 5]) fruit.push([x + r.range(-0.8, 0.8), z + r.range(-0.7, 0.7)]);
  }
  return [
    ...poplars.map(([x, z]) => ({ kind: 'poplar', x, z, height: r.range(8.5, 13), turn: r() * TAU })),
    ...fruit.map(([x, z]) => ({ kind: 'apricot', x, z, height: r.range(3.6, 5), turn: r() * TAU })),
    { kind: 'mulberry', x: x1 - 3.2, z: gate + 3.4, height: 6.4, turn: 0.8 },
  ];
}

export const TREES = [
  { kind: 'mulberry', x: 13.0, z: -204.4, height: 6.6, turn: 1.1 },
  { kind: 'elm', x: ROADSIDE_WELL.x - 4.6, z: ROADSIDE_WELL.z - 3.4, height: 9.5, turn: 0.4 },
  { kind: 'mulberry', x: 14.6, z: -168.4, height: 7, turn: 2.2 },
  ...[
    [-41, -30],
    [31, -42],
    [36, -76],
    [-46, -96],
    [43, -128],
    [-24, -146],
    [60, -64],
    [42, -70],
    [44, -188],
    [-45, -214],
    [42, -226],
    [22, -256],
    [-36, -262],
  ].map(([x, z], i) => ({ kind: 'saxaul', x, z, height: 2.2 + (i % 3) * 0.5, turn: i * 1.7 })),
  ...orchard(),
];

/** Melons, beans and herbs on the beds of the garden, reeds and mint beside its water. */
function garden(r, share, put) {
  const { x0, x1, z0, z1, ditch, middle } = GARDEN;
  for (let i = 0; i < 1700 * share; i++) {
    const x = r.range(x0 + 2.5, x1 - 1.5),
      z = r.range(z0 + 1.5, z1 - 1.5),
      water = Math.abs(z - middle);
    if (water > 1.5) put(r.pick(['herbs', 'herbs', 'grass', 'dryGrass', 'leaves']), x, z, r.range(0.9, 1.7), r.range(-0.6, 0.3));
  }
  for (let i = 0; i < 260 * share; i++) {
    const side = r() < 0.5 ? -1 : 1,
      out = side * r.range(0.8, 1.7);
    if (r() < 0.45) put(r.pick(['grass', 'herbs']), r.range(x0 + 3, x1), middle + out, r.range(0.9, 1.6), -0.4);
    else put(r.pick(['grass', 'herbs', 'grass']), ditch + out, r.range(z0 - 3, z1 + 4), r.range(0.4, 0.8), -0.4);
  }
}

/** Leaves for the clumps of ../scrub.js that one can come close to, and weeds between the fallen bricks. */
function thickets(r, clumps, put) {
  for (const { x, z, size } of clumps) {
    if (Math.abs(x) > 118 || z < -350 || z > 54) continue;
    for (let i = 0; i < 3; i++)
      put(i ? 'camelThorn' : 'wormwood', x + r.around(size * 0.7), z + r.around(size * 0.7), size * r.range(1.7, 2.7));
  }
  for (let i = 0; i < 60; i++) {
    const a = r() * TAU,
      d = r.range(4, 11);
    put(r.pick(['dryGrass', 'wormwood', 'stones', 'camelThorn']), TOWER.x + Math.cos(a) * d, TOWER.z + Math.sin(a) * d, r.range(0.7, 1.4));
  }
}

function animalPlan(heightAt) {
  const { fold } = TENTS,
    pen = FORECOURT.fold;
  const inFold = (x, z) => Math.hypot(x - fold.x, z - fold.z) < fold.r - 0.7;
  const inPen = (x, z) => x > pen.x0 + 0.7 && x < pen.x1 - 0.7 && z > pen.z0 + 0.6 && z < pen.z1 - 0.7;
  const awake = (x, z) => outsideInn(x, z) > 1 && !covered(x, z);
  return {
    heightAt,
    beasts: [
      { kind: 'dog', x: 7.1, z: -10.9, heading: 2.4, doing: 'lie' },
      { kind: 'donkey', x: 14.6, z: -11.6, heading: -2.2, doing: 'stand' },
      { kind: 'sheep', x: fold.x, z: fold.z, r: 2.6, count: 4, free: inFold },
      { kind: 'sheep', x: fold.x - 0.6, z: fold.z + 0.6, r: 3.3, count: 6, doing: 'lie' },
      { kind: 'dog', x: -32.2, z: -60.2, r: 2.5, free: awake },
      { kind: 'dog', x: -19.0, z: -61.6, heading: 0.8, doing: 'sit' },
      { kind: 'donkey', x: 12.4, z: -101.8, heading: 0.7, doing: 'graze' },
      { kind: 'dog', x: 6.3, z: -110.6, r: 2.4, free: awake },
      { kind: 'donkey', x: ROADSIDE_WELL.x + 4.4, z: ROADSIDE_WELL.z + 3.2, heading: -2.0, doing: 'graze' },
      { kind: 'goat', x: ROADSIDE_WELL.x - 1, z: ROADSIDE_WELL.z + 4.4, r: 1.8, count: 3, free: awake },
      { kind: 'donkey', x: 39.6, z: -152.4, heading: 0.9, doing: 'graze' },
      { kind: 'dog', x: 32.6, z: -158.6, heading: 2.2, doing: 'lie' },
      { kind: 'goat', x: -47.6, z: -113.6, r: 1.6, count: 3, free: awake },
      { kind: 'dog', x: -36.8, z: -103.2, r: 2, free: awake },
      { kind: 'donkey', x: -13.2, z: -177.6, heading: 2.7, doing: 'stand' },
      { kind: 'donkey', x: 13.4, z: -174.8, heading: -2.6, doing: 'graze' },
      { kind: 'sheep', x: (pen.x0 + pen.x1) / 2, z: (pen.z0 + pen.z1) / 2, r: 3.2, count: 6, free: inPen },
      { kind: 'goat', x: (pen.x0 + pen.x1) / 2 + 2, z: (pen.z0 + pen.z1) / 2, r: 2.6, count: 4, free: inPen },
      { kind: 'dog', x: 3.8, z: -176.2, heading: 0.6, doing: 'lie' },
      { kind: 'cat', x: 9.4, z: -192.7, r: 1.6, free: (x, z) => inCourt(x, z, 0.5) },
      { kind: 'dog', x: -10.6, z: -200.8, heading: 0.4, doing: 'lie' },
      { kind: 'donkey', x: 20.4, z: -227.2, heading: -1.2, doing: 'graze' },
      { kind: 'donkey', x: 20.2, z: -225.4, heading: -1.4, doing: 'stand' },
      { kind: 'cat', x: STAR_BED.x + 2.6, z: STAR_BED.z - 0.6, heading: -1.2, doing: 'lie' },
      { kind: 'cat', x: COURT.south - NICHE.depth - 3.9, z: -206.9, heading: 0.9, doing: 'sit' },
      // must stay last: event.js lets this one loose
      { kind: 'goat', x: KITCHEN.x + 2.9, z: KITCHEN.z + 1.6, heading: -2.4, doing: 'stand' },
    ],
  };
}
/** The dormitory floor is not part of the ground, but the cat that lives there stands on it. */
const onFloors = (heightAt) => (x, z) =>
  x < COURT.south - NICHE.depth && x > INN.south + 1.4 && z < COURT.east && z > COURT.west ? SUFA + 0.02 : heightAt(x, z);

/** The leaves of late August under a coat of dust; at night the eye sees little of their green anyway. */
const dusty = (colour) => mix(vec3(luminance(colour)), colour, 0.5).mul(vec3(0.96, 1, 1.02));

/** Everything that grows and breathes around the inn. */
export async function plant(ctx, { heightAt, light, clumps }) {
  const nature = await createNature(ctx, { light: light.at().r, tint: dusty }),
    share = [0.35, 0.65, 1][ctx.quality.detail ?? 2];
  const r = random(1420),
    list = [];
  r.around = (reach) => r.range(-reach, reach);
  const put = (kind, x, z, size = 1, tint) => list.push({ kind, x, z, y: heightAt(x, z), size, tint, turn: r() * TAU });
  steppe(r, share, put);
  litter(r, share, put);
  edges(r, share, put);
  garden(r, share, put);
  thickets(r, clumps, put);
  const trees = nature.trees(TREES.map((t) => ({ ...t, y: heightAt(t.x, t.z) }))),
    cover = nature.cover(list);
  const animals = await nature.animals(animalPlan(onFloors(heightAt)));
  return {
    objects: [trees.object, cover.object, animals.object],
    colliders: [...trees.colliders, { type: 'circle', x: 14.6, z: -11.6, r: 0.6 }, { type: 'circle', x: 12.4, z: -101.8, r: 0.6 }],
    thief: animals.beasts.at(-1),
    update: (dt) => nature.update(dt),
  };
}
