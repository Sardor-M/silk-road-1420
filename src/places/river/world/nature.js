import { luminance, mix, vec3 } from 'three/tsl';
import { createNature } from '../../../nature/index.js';
import { random, smoothstep } from '../../../world/landscape/noise.js';
import { LAYOUT } from '../layout.js';
import { hull } from './ferry/hold.js';
import { CUT, HIDDEN_PATH, HIDE, POOL } from './paths.js';
import { height, inBerth, intoRiver, isNorth, reeds, toTrack } from './plan.js';

const { ferry: F, landing, playable: P } = LAYOUT;
/** Share of the ground cover, by quality.detail. */
const SHARE = [0.35, 0.7, 1];
/** Planted poplars, and round-headed elms beside the huts. The wild trees of the banks are in plants/place.js. */
const TREES = [
  ['elm', -158.6, -104.4, 7.6],
  ['elm', -106.2, -103.8, 6.4],
  ['poplar', -122.6, -109.4, 11],
  ['poplar', -126.8, -110.2, 12.5],
  ['poplar', -140.4, -107.6, 10.4],
  ['elm', -254.6, -103.4, 6.6],
];
/** Share of the leaves that are still on the trees. */
const LEAVES_LEFT = 0.5;

const NORTH_BANK = ['dryGrass', 'tussock', 'straw', 'grass'],
  SOUTH_BANK = ['wormwood', 'camelThorn', 'dryGrass', 'tussock', 'pebbles'];

/** Everything small that grows or lies on the ground: { kind, x, z, y, size, tint }. */
function cover(share) {
  const r = random(63),
    list = [];
  const put = (kind, x, z, size, h = height(x, z)) => {
    if (!inBerth(x, z, 0.6)) list.push({ kind, x, z, y: h, size, tint: r.range(-0.3, 0.9) });
  };
  const scatter = (step, fn) => {
    for (let z = P.minZ; z < P.maxZ; z += step) {
      for (let x = P.minX; x < P.maxX; x += step) fn(x + r() * step, z + r() * step);
    }
  };
  const near = (x, z, d) => Math.hypot(x - landing.x, (z - landing.z) * 1.4) < d;

  // at the feet of the reeds, where wind and hooves leave everything
  scatter(0.85 / share, (x, z) => {
    const track = toTrack(x, z);
    if (track > 24) return;
    const h = height(x, z);
    if (h < 0.05) return;
    const k = reeds(x, z, h, track),
      bare = near(x, z, 30),
      edge = smoothstep(0.02, 0.3, k) * smoothstep(1, 0.6, k);
    if (r() < edge) put(r.pick(['straw', 'leaves', 'dryGrass', 'tussock', 'dryGrass', 'herbs']), x, z, r.range(0.6, 1.1), h);
    else if (k < 0.1 && track > 3.6 && !bare && r() < (isNorth(x, z) ? 0.28 : 0.5)) {
      put(r.pick(isNorth(x, z) ? NORTH_BANK : SOUTH_BANK), x, z, r.range(0.6, 1.1), h);
    } else if (track < 3.4 && r() < 0.12) put(r.pick(['pebbles', 'straw', 'dung', 'clods', 'leaves']), x, z, r.range(0.6, 1), h);
    else if (bare && r() < 0.2) put(r.pick(['straw', 'straw', 'pebbles', 'dung', 'leaves', 'clods']), x, z, r.range(0.6, 1.1), h);
  });
  // what the falling river left behind, in two lines along its edge
  scatter(0.8 / share, (x, z) => {
    if (intoRiver(x, z) < -14 && !(z < -88 && x > -110 && x < -26)) return;
    const h = height(x, z);
    if (h < 0.02 || h > 0.24 || toTrack(x, z) > 34) return;
    const line = Math.max(smoothstep(0.03, 0, Math.abs(h - 0.06)), smoothstep(0.03, 0, Math.abs(h - 0.17)));
    if (r() < line * 0.55) put(r.pick(['straw', 'pebbles', 'leaves', 'stones', 'straw', 'pebbles']), x, z, r.range(0.5, 1), h);
  });
  // cut stubble and litter in the clearings and along the hidden path
  const strew = (x0, z0, radius, n, kinds) => {
    for (let i = 0; i < n * share; i++) {
      const a = r() * 6.3,
        d = radius * Math.sqrt(r()),
        x = x0 + Math.cos(a) * d,
        z = z0 + Math.sin(a) * d,
        h = height(x, z);
      if (h > 0.03) put(r.pick(kinds), x, z, r.range(0.6, 1.1), h);
    }
  };
  strew(CUT.x, CUT.z, CUT.r + 0.6, 70, ['straw', 'straw', 'dryGrass', 'leaves', 'clods']);
  strew(HIDE.x, HIDE.z, HIDE.r + 0.6, 46, ['straw', 'leaves', 'dryGrass', 'grass']);
  strew(POOL.x, POOL.z, POOL.r + 1.6, 110, ['grass', 'grass', 'tussock', 'herbs', 'straw']);
  for (const [x, z] of HIDDEN_PATH) strew(x, z, 4, 30, ['straw', 'leaves', 'dryGrass', 'straw']);
  return list;
}

const dry = (x, z) => height(x, z) > 0.12 && toTrack(x, z) > 2.2;
const ON_DECK = [
  { kind: 'donkey', x: F.north + 1.7, z: F.z - 2.02, heading: Math.PI / 2 },
  { kind: 'goat', x: F.north - 1.5, z: F.z - 2.0, heading: -Math.PI / 2 + 0.25 },
  { kind: 'goat', x: F.north - 0.3, z: F.z - 2.08, heading: Math.PI / 2 - 0.2, size: 0.88 },
];

function animals(heightAt) {
  return {
    heightAt,
    beasts: [
      ...ON_DECK.map((beast) => ({ ...beast, doing: 'stand' })),
      { kind: 'sheep', x: -110.5, z: -78.5, r: 6, count: 9, free: dry },
      { kind: 'goat', x: -106, z: -82, r: 5, count: 3, free: dry },
      { kind: 'donkey', x: -146.8, z: -103.6, heading: 0.8 },
      { kind: 'dog', x: -133.8, z: -94.9, r: 3, doing: 'lie', heading: 1.1 },
      { kind: 'dog', x: -156.4, z: -88.6, r: 7 },
      { kind: 'cat', x: -129.2, z: -97.6, heading: 2.9, doing: 'sit' },
      { kind: 'goat', x: -257.6, z: -101.6, r: 5, count: 4, free: (x, z) => height(x, z) > 0.2 },
    ],
    flocks: [
      { kind: 'hen', x: -128.4, z: -99.2, r: 3.4, count: 5, tame: true },
      { kind: 'rooster', x: -121.4, z: -96.8, r: 3, count: 1, tame: true },
      { kind: 'sparrow', x: -127.4, z: -94.2, r: 4, count: 9 },
      { kind: 'sparrow', x: -150.2, z: -93, r: 4, count: 8 },
      { kind: 'sparrow', x: 9.5, z: -26, r: 2.6, count: 9 },
      { kind: 'stork', x: POOL.x - 2, z: POOL.z - 1.4, r: 2.6, count: 3 },
      { kind: 'hoopoe', x: -262, z: -83, r: 4, count: 2 },
    ],
    fliers: [{ kind: 'swallow', x: -170, y: 3, z: -76, r: 24, count: 12 }],
    flies: [{ x: -130.2, y: 0.9, z: -96.8, r: 0.5, count: 14 }],
  };
}

/** Late October: green has gone to straw and gold. */
const autumn = (color) => mix(color, vec3(0.62, 0.43, 0.16).mul(luminance(color).mul(2.3)), 0.8);

/** Trees, ground cover and animals from the shared kit. */
export async function createLandLife(ctx, heightAt) {
  const { detail } = ctx.quality,
    nature = await createNature(ctx, { tint: autumn }),
    r = random(5);
  nature.material.throughNode = autumn(nature.material.throughNode);
  const trees = nature.trees(
    TREES.map(([kind, x, z, tall]) => ({ kind, x, z, y: height(x, z) - 0.05, height: tall, turn: r() * 6, tint: r.range(0.7, 1) })),
  );
  trees.fullness = LEAVES_LEFT;
  const plants = nature.cover(cover(SHARE[detail])),
    herd = await nature.animals(animals(heightAt));
  const passengers = herd.beasts.slice(0, ON_DECK.length);
  passengers.forEach(shiftWeight);
  let sailed = hull.x;
  return {
    trees: trees.object,
    cover: plants.object,
    animals: herd.object,
    colliders: trees.colliders ?? [],
    /** The donkey on the ferry. */
    donkey: passengers[0].animal,
    update(dt) {
      const dx = hull.x - sailed;
      sailed = hull.x;
      for (const beast of passengers) {
        beast.animal.x += dx;
        beast.x0 += dx;
      }
      nature.update(dt);
    },
  };
}

/** Animals on a moving deck lean against it, now with one side, now with the other. */
function shiftWeight(beast, i) {
  const { animal } = beast,
    stand = beast.pose.bind(beast);
  beast.pose = (dt) => {
    stand(dt);
    const t = beast.time * 0.42 + i * 2.1,
      side = Math.tanh(3 * Math.sin(t)) * 0.035;
    animal.roll += side + 0.008 * Math.sin(beast.time * 0.8);
    animal.y -= Math.abs(Math.cos(t)) * 0.006;
  };
}
