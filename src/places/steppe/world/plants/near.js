import { LAYOUT } from '../../layout.js';
import { random } from '../../../../world/landscape/noise.js';
import { inCistern } from '../cistern/plan.js';
import { beltAt, bedAt, saltAt } from '../forms.js';
import { ROAD_LENGTH, roadPoint } from '../plan.js';

/** A bare place in the feather grass, as long as a person. */
export const NEST = roadPoint(46, 8.5);

const { playable, camp, cistern, cairn, windbreak } = LAYOUT;
/** One plant at most in every square of this many metres. */
const STEP = 0.72;
/** Beyond this many metres beside the road plants stand thinner, because few people walk there. */
const VISITED = 38;
/** Places where nothing grows through a floor or a thing: x, z, radius. */
const KEPT_CLEAR = [
  [camp.x, camp.z, camp.radius + 1.2],
  [cairn.x, cairn.z, 1.3],
  [windbreak.x, windbreak.z, 5.2],
  [NEST.x, NEST.z, 1.0],
];
const isClear = (x, z) => !inCistern(x, z, 0.4) && KEPT_CLEAR.every(([cx, cz, r]) => Math.hypot(x - cx, z - cz) > r);

/** What stands here: old and young plants of the kind that the field asks for, or nothing. */
function choose(r, { thick, worm, plumes, salt, yard }) {
  if (r() < plumes) return ['featherGrass', r.range(0.7, 1.35)];
  if (r() > thick) return salt > 0.08 && salt < 0.6 && r() < 0.12 ? ['camelThorn', r.range(0.35, 0.7), 0.6] : null;
  const age = 0.45 + 0.8 * r() ** 0.7,
    pick = r();
  if (r() < worm) return pick < 0.72 ? ['wormwood', age] : pick < 0.86 ? ['camelThorn', age * 1.05] : ['dryGrass', r.range(0.8, 1.3)];
  if (pick < 0.4) return ['tussock', age * 1.15, r.range(-0.2, 0.9)];
  if (pick < 0.86) return ['dryGrass', r.range(0.7, 1.45), r.range(0, 0.9)];
  return yard < 0.2 && pick < 0.93 ? ['camelThorn', age] : ['herbs', r.range(0.5, 0.9), 0.8];
}

/** Everything that grows or lies on the ground within reach of somebody on foot. */
export function plantList(field, heightAt) {
  const r = random(41),
    list = [];
  const put = (kind, x, z, size, tint) => list.push({ kind, x, z, y: heightAt(x, z), size, tint });
  for (let z = playable.minZ - 40; z < playable.maxZ + 40; z += STEP) {
    for (let x = playable.minX - 40; x < playable.maxX + 40; x += STEP) {
      const px = x + r() * STEP,
        pz = z + r() * STEP,
        chance = r();
      if (Math.abs(px) > VISITED + 20 && chance > 0.16) continue;
      const here = field(px, pz);
      if (Math.abs(here.side) > VISITED && chance > 0.3) continue;
      const found = isClear(px, pz) && choose(r, here);
      if (found) put(found[0], px, pz, found[1], found[2]);
    }
  }
  scatter(r, put);
  return list;
}

/** Gravel, stones, straw and droppings, thickest where the caravans walk. */
function scatter(r, put) {
  const along = (count, kind, spread, low, high) => {
    for (let i = 0; i < count; i++) {
      const side = (r() + r() + r() - 1.5) * spread,
        { x, z } = roadPoint(r.range(-14, ROAD_LENGTH + 30), side);
      if (isClear(x, z)) put(kind, x, z, r.range(low, high));
    }
  };
  along(2600, 'pebbles', 22, 0.5, 1.3);
  along(260, 'stones', 34, 0.35, 0.9);
  along(420, 'dung', 5, 0.8, 1.3);
  along(500, 'straw', 8, 0.5, 1.1);
  const round = (count, kind, [cx, cz], reach, low, high) => {
    for (let i = 0; i < count; i++) {
      const turn = r() * 6.283,
        out = Math.sqrt(r()) * reach,
        x = cx + Math.cos(turn) * out,
        z = cz + Math.sin(turn) * out;
      if (isClear(x, z)) put(kind, x, z, r.range(low, high));
    }
  };
  for (const [place, reach] of [
    [[camp.x - 4, camp.z], 14],
    [[cistern.x - 9, cistern.z + 4], 17],
    [[windbreak.x, windbreak.z], 10],
  ]) {
    round(90, 'dung', place, reach, 0.7, 1.3);
    round(80, 'straw', place, reach, 0.6, 1.3);
    round(70, 'pebbles', place, reach, 0.5, 1.2);
  }
}

/** Shrubs in the belts that cross the plain. */
const THICKETS = 150;

/** Saxaul: stands of a few shrubs, an old one with its young, and whole belts further out. */
export function saxaulList(heightAt) {
  const r = random(19);
  const stands = [
    [128, 15, 5, 7],
    [146, -34, 3, 8],
    [318, 26, 4, 7],
    [420, -30, 4, 9],
    [560, 21, 5, 8],
    [598, -14, 3, 5],
    [648, 24, 4, 9],
  ];
  const thickets = [];
  for (let tries = 0; thickets.length < THICKETS && tries < 9000; tries++) {
    const x = r.range(-172, 172),
      z = r.range(playable.minZ, playable.maxZ);
    if (beltAt(x, z) < r.range(0.35, 1) || saltAt(x, z) > 0.05 || bedAt(x, z).bed > 0.2) continue;
    if (thickets.some((o) => Math.hypot(o.x - x, o.z - z) < 4)) continue;
    thickets.push({ kind: 'saxaul', x, z, y: heightAt(x, z) - 0.05, height: r.range(1.2, 3.3), tint: r.range(-0.1, 0.5) });
  }
  const singles = stands.flatMap(([along, side, count, spread]) =>
    Array.from({ length: count }, (_, i) => {
      const { x, z } = roadPoint(along + (i ? r.range(-spread, spread) : 0), side + (i ? r.range(-spread, spread) : 0));
      return {
        kind: 'saxaul',
        x,
        z,
        y: heightAt(x, z) - 0.05,
        height: i ? r.range(0.9, 2.2) : r.range(2.7, 3.4),
        tint: r.range(-0.1, 0.5),
      };
    }),
  );
  return [...singles, ...thickets];
}
