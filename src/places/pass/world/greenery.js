import { vec3 } from 'three/tsl';
import { createNature } from '../../../nature/index.js';
import { createScrub } from './scrub.js';
import { fbm, random, clamp01, smoothstep } from '../../../world/landscape/noise.js';

/** Clearings: x, z and radius of the places where people camp or drink and sheep graze. */
const CLEARINGS = [
  [60, -247, 13],
  [34, -227, 9],
  [3.4, -57.5, 6.5],
  [66, -239, 5],
];
const HEIGHTS = { willow: [5, 8], sallow: [1.8, 6.5], poplar: [6, 11], apricot: [1.8, 4.2], juniper: [1.1, 4.8] };
/** Junipers and wild apricots on the hills that only a flying visitor sees. */
const ON_HILLS = 760;
/** The part of the hills where a flying visitor comes near enough to see leaves. */
const FLOWN_OVER = { minX: -78, maxX: 86, minZ: -440, maxZ: -12 };

const away = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function placeTrees({ maps, layout, ledges, keepOut, isRock }) {
  const { heightAt, hillAt, hollowAt, near, wide, edge, road, brookAt, soil } = maps,
    { playable, spring, ibex } = layout,
    r = random(77);
  // the old willow that shades the spring
  const trees = [{ kind: 'willow', x: spring.x - 1.0, z: spring.z + 6.4, height: 7.6 }];
  trees[0].y = heightAt(trees[0].x, trees[0].z) - 0.05;

  const steepness = (x, z) => Math.hypot(heightAt(x + 0.5, z) - heightAt(x - 0.5, z), heightAt(x, z + 0.5) - heightAt(x, z - 0.5));
  const isFree = (p, apart, among) =>
    CLEARINGS.every(([x, z, radius]) => Math.hypot(p.x - x, p.z - z) > radius) &&
    keepOut.every((spot) => away(p, spot) > spot.r) &&
    among.every((tree) => away(p, tree) > apart);

  /** Plants groups of up to `most`: an old tree first, younger ones round it. */
  function spread(kind, count, apart, suits, { most = 1, area = playable, groundAt = heightAt, into = trees } = {}) {
    const [low, high] = HEIGHTS[kind];
    for (let i = 0, tries = 0; i < count && tries < 6000; tries++) {
      const first = { x: r.range(area.minX, area.maxX), z: r.range(area.minZ, area.maxZ) };
      if (r() > suits(first.x, first.z) || !isFree(first, apart * 1.8, into)) continue;
      for (let n = Math.ceil(r() * most), member = 0; n > 0; n--, member++) {
        const turn = r() * 6.3,
          out = member && apart * r.range(0.5, 1.4),
          p = { x: first.x + Math.cos(turn) * out, z: first.z + Math.sin(turn) * out };
        if (member && (suits(p.x, p.z) === 0 || !isFree(p, apart * 0.45, into))) continue;
        const height = low + (high - low) * (member ? r() * 0.55 : r.range(0.35, 1) ** 1.3);
        into.push({ ...p, kind, height, y: groundAt(p.x, p.z) - 0.05, tint: r.range(-0.75, 0.85) });
        i++;
      }
    }
  }
  const onBank = (x, z) => {
    const bank = brookAt(x, z);
    if (bank < 0.3 || bank > 3.2 || road(x, z) < 5.6 || edge(x, z) < 1.5) return 0;
    return z > -190 ? 0.8 : x > 4 ? 0.9 : 0.25;
  };
  spread('poplar', 9, 3, (x, z) => (z > -150 ? onBank(x, z) : 0), { most: 4 });
  spread('willow', 3, 9, (x, z) => (z < -190 ? onBank(x, z) : 0));
  spread('sallow', 26, 3.4, onBank, { most: 4 });
  // away from the brook, trees find water only where gullies gather it
  const inGully = (x, z) => smoothstep(0.02, 0.4, hollowAt(x, z));
  const onSlope = (x, z, fromRoad) => road(x, z) > fromRoad && brookAt(x, z) > 3 && steepness(x, z) < 0.95;
  const slopes = { minX: playable.minX, maxX: playable.maxX + 14, minZ: playable.minZ - 6, maxZ: 14 };
  spread('apricot', 26, 4, (x, z) => (onSlope(x, z, 6) && edge(x, z) > -12 ? inGully(x, z) * soil(x, z) : 0), {
    most: 4,
    area: slopes,
  });
  spread('juniper', 40, 3.2, (x, z) => (onSlope(x, z, 7) && edge(x, z) > -12 && soil(x, z) > 0.5 ? inGully(x, z) : 0), {
    most: 6,
    area: slopes,
  });
  const onHills = [];
  const hills = {
    minX: near.x0 - 60,
    maxX: near.x0 + near.nx * near.step + 70,
    minZ: near.z0 + 40,
    maxZ: wide.z0 + wide.nz * wide.step - 20,
  };
  const isHill = (x, z) => x < near.x0 + 2 || x > near.x0 + near.nx * near.step - 2 || edge(x, z) < -12.6;
  const slopeOf = (x, z) => Math.hypot(hillAt(x + 1.5, z) - hillAt(x - 1.5, z), hillAt(x, z + 1.5) - hillAt(x, z - 1.5)) / 3;
  spread('juniper', ON_HILLS, 3.6, (x, z) => (isHill(x, z) && !isRock(x, z, hillAt(x, z) - 3) && slopeOf(x, z) < 0.8 ? inGully(x, z) : 0), {
    most: 7,
    area: hills,
    groundAt: (x, z) => hillAt(x, z) - 0.25,
    into: onHills,
  });

  const isDistant = ({ x, z }) => x < FLOWN_OVER.minX || x > FLOWN_OVER.maxX || z < FLOWN_OVER.minZ || z > FLOWN_OVER.maxZ;

  // small twisted ones hold on in the cracks of the cliffs
  const clinging = [],
    tooNear = (list, p, d) => list.some((o) => Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z) < d);
  for (const { x, y, z } of ledges) {
    if (clinging.length >= 50) break;
    if (r() > 0.25 || tooNear(clinging, { x, y, z }, 9) || tooNear(ibex, { x, y, z }, 3)) continue;
    clinging.push({ kind: r() < 0.75 ? 'juniper' : 'apricot', x, y: y - 0.1, z, height: r.range(1.1, 2.6) });
  }
  return { standing: [...trees, ...onHills.filter((t) => !isDistant(t))], clinging, onHills };
}

/** Grass, herbs, thorn bushes and small stones, as a list for the shared kit. */
function placeCover({ maps, ledges, stones, share, keepOut }) {
  const { heightAt, edge, road, brookAt, isTrodden, layer, near } = maps,
    r = random(5),
    list = [];
  const put = (kind, x, z, size, tint, y = heightAt(x, z)) => list.push({ kind, x, z, y: y - 0.01, size, tint });

  for (let j = 0; j < near.nz; j++) {
    for (let i = 0; i < near.nx; i++) {
      const k = j * near.nx + i;
      if (layer.edge[k] < 88 || layer.road[k] > 200 || r() > share) continue;
      const x = near.x0 + (i + r()) * near.step,
        z = near.z0 + (j + r()) * near.step;
      if (keepOut.some((spot) => Math.hypot(x - spot.x, z - spot.z) < spot.r) || isTrodden(x, z)) continue;
      const fromRoad = road(x, z),
        wet = brookAt(x, z),
        patch = fbm(x / 6.5, z / 6.5, 3, 21);
      const lush = smoothstep(0.05, 0.45, fbm(x / 9, z / 9, 2, 40));
      if (wet > -0.35 && wet < 0.7 && fromRoad > 3.4 && r() < 0.45 * lush) {
        put(r() < 0.6 ? 'grass' : 'tussock', x, z, r.range(1.3, 2.4), r.range(-0.5, 0.6));
        continue;
      }
      if (wet < 0.05) {
        if (wet > -0.6 && r() < 0.05) put('stones', x, z, r.range(0.6, 1.4), 1);
        continue;
      }
      const damp = smoothstep(4.5, 0.2, wet),
        trodden = smoothstep(1.4, 4.2, fromRoad + patch * 1.6);
      const mat = smoothstep(-0.05, 0.4, fbm(x / 1.9, z / 1.9, 2, 33) + damp * 0.25),
        dry = clamp01(0.06 + patch * 2.6),
        thorns = smoothstep(0.12, 0.42, fbm(x / 11, z / 11, 2, 71)),
        stony = smoothstep(0.05, 0.4, fbm(x / 7, z / 7, 2, 72));
      if (r() < damp * 0.9 * trodden * mat) put(r() < 0.72 ? 'grass' : 'herbs', x, z, r.range(0.7, 1.4), r.range(-0.5, 0.2));
      else if (r() < 0.42 * trodden * dry) put(r() < 0.8 ? 'dryGrass' : 'tussock', x, z, r.range(0.6, 1.2), r.range(0, 0.8));
      else if (r() < (0.012 + 0.06 * thorns) * trodden)
        put(r() < 0.45 ? 'wormwood' : 'camelThorn', x, z, r.range(0.5, 1.5), r.range(-0.5, 0.6));
      else if (r() < 0.05 * stony * trodden) put('stones', x, z, r.range(0.6, 2.1), r.range(0.4, 1));
      else if (r() < 0.11) put('pebbles', x, z, r.range(0.8, 1.5), 0.9);
      else if (edge(x, z) < 2.5 && r() < 0.12) put(r() < 0.6 ? 'stones' : 'dryGrass', x, z, r.range(0.5, 1.2), 0.9);
      else if (fromRoad < 2.2 && r() < 0.012) put('dung', x, z, 1, 0);
    }
  }
  // grass grows best where a stone keeps feet off it, and in the joints of the rock
  for (const { x, z, size } of stones) {
    for (let k = 0; k < 7; k++) {
      const turn = r() * 6.3,
        out = size * r.range(0.8, 1.25),
        a = x + Math.cos(turn) * out,
        b = z + Math.sin(turn) * out;
      if (road(a, b) > 3.2 && r() < share) put(r() < 0.6 ? 'dryGrass' : 'grass', a, b, r.range(0.8, 1.5), 0.2);
    }
  }
  for (const { x, y, z } of ledges)
    if (r() < 0.7 * share) put(r.pick(['dryGrass', 'tussock', 'wormwood', 'herbs']), x, z, r.range(0.7, 1.3), 0.3, y);
  return list;
}

/** Everything that grows in the gorge, and the shared kit it comes from, which also makes the animals. */
export async function createGreenery(ctx, { maps, blots, light, shadeLight, ledges, stones, keepOut, isRock }) {
  const nature = await createNature(ctx, { light: light.leaves }),
    { detail } = ctx.quality;
  // the kit knows only the sky as a whole; the shade of a gorge is brighter where sunny rock stands opposite
  const { aoNode, throughNode } = nature.material;
  // leaves are thin: the underside of a bush glows green instead of turning black
  const colorNode = nature.material.colorNode.mul(aoNode.oneMinus().add(1)).mul(vec3(1.08, 0.94, 0.86));
  nature.material.colorNode = colorNode;
  nature.material.emissiveNode = colorNode
    .mul(shadeLight(light.leaves, aoNode.mul(0.75).add(0.25)))
    .mul(vec3(1.35, 1.2, 0.8))
    .add(throughNode.mul(shadeLight(light.leaves, 0.3)));
  const { standing, clinging, onHills } = placeTrees({ maps, layout: ctx.layout, ledges, keepOut, isRock });
  const isWillow = ({ kind }) => kind !== 'apricot' && kind !== 'juniper';
  const willows = nature.trees(standing.filter(isWillow)),
    others = nature.trees([...standing.filter((t) => !isWillow(t)), ...clinging]);
  willows.fullness = 0.8;
  others.fullness = 0.7;
  const cover = nature.cover(placeCover({ maps, ledges, stones, share: [0.35, 0.65, 1][detail], keepOut }));
  const open = [...willows.colliders, ...others.colliders].filter(({ x, z }) => maps.edge(x, z) > -1.5);
  return {
    nature,
    objects: [willows.object, others.object, cover.object, createScrub(onHills, blots, light, shadeLight)],
    colliders: open,
  };
}
