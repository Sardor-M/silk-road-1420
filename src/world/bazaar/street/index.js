import { archWall, box, lathe } from '../kit/shapes.js';
import { Frame, Kit } from '../kit/site.js';
import { rng } from '../kit/random.js';
import { archWindow, door, MUD, plank, wall, WOOD } from '../kit/joinery.js';
import { lantern } from '../goods/pieces.js';
import { BAY, bays, STREET } from '../plan.js';
import { house } from './houses.js';
import { braces, overhead } from './overhead.js';

const PART = 8; // bays per chunk
const chunkAt = (i) => `street-${Math.min(3, Math.floor(i / PART))}`;

/** Which upper floor each house gets, in order. */
const UPPERS = {
  '-1': [
    'ayvan',
    'framed',
    'plain',
    'ayvan',
    'framed',
    'terrace',
    'ayvan',
    'plain',
    'framed',
    'ayvan',
    'plain',
    'ayvan',
    'framed',
    'plain',
    'ayvan',
  ],
  1: [
    'framed',
    'plain',
    'ayvan',
    'framed',
    'ayvan',
    'plain',
    'framed',
    'terrace',
    'ayvan',
    'framed',
    'plain',
    'ayvan',
    'framed',
    'ayvan',
    'plain',
  ],
};

export function buildStreet(site) {
  for (const side of [-1, 1]) {
    const row = bays.filter((b) => b.side === side),
      r = rng(`houses${side}`);
    for (let i = 0, n = 0; i < row.length; n++) {
      let count = Math.min(r.pick([2, 2, 3, 1]), row.length - i, PART - (i % PART));
      if (row[i].trade === 'lane') count = 1;
      else for (let q = 1; q < count; q++) if (row[i + q].trade === 'lane') count = q;
      const list = row.slice(i, i + count),
        z = (list[0].z + list[count - 1].z) / 2,
        frame = site.frame(list[0].x, z, list[0].heading);
      house(new Kit(site, site.chunk(chunkAt(i)), frame, rng(`house${side}${i}`)), list, {
        upper: UPPERS[side][n % 15],
        mud: r.pick(MUD),
        wood: r.pick(WOOD),
      });
      i += count;
    }
  }
  // over the lane, x runs north and z runs east, as on the map
  const over = rng('over'),
    kits = new Map();
  const kitAt = (z) => {
    const name = chunkAt(Math.floor((STREET.startZ - z) / BAY));
    if (!kits.has(name)) kits.set(name, new Kit(site, site.chunk(name), Frame.at(STREET.x, site.heightAt(STREET.x, z), 0, 0), over));
    return kits.get(name);
  };
  overhead(kitAt);
  braces(kitAt);
  gates(kitAt);
}

/** The closed gate behind the rider and the open arch onto the square. */
function gates(kitAt) {
  const back = kitAt(STREET.startZ),
    z0 = STREET.startZ + 0.4;
  back.tile('brick_plain', archWall({ w: 9, h: 8, aw: 4.6, spring: 3.0, rise: 2.4, depth: 1.2, n: 22 }), 0, 0, z0, Math.PI);
  door(back, 0, 0, z0 + 0.7, { w: 4.6, h: 5.4, ring: false });
  door(back.within(0, 0, z0 + 0.6, Math.PI), 0, 0, 0, { w: 4.6, h: 5.4 });
  back.block(0, 0, z0 + 0.6, 9, 8, 1.2);
  back.collideBox(0, z0 + 0.7, 10, 1.6);
  for (const s of [-1, 1]) {
    lantern(back, s * 2.9, 2.9, z0 - 0.4, { size: 1.3, kind: 0, rope: 0.5 });
    back.lamp(s * 2.7, 2.9, z0 - 0.5, { intensity: 14, range: 8 });
  }

  const k = kitAt(STREET.endZ + 0.1),
    z = STREET.endZ - 0.05;
  k.tile('brick_plain', archWall({ w: 9.4, h: 8.3, aw: 5.9, spring: 3.3, rise: 3.2, depth: 1.3, n: 28 }), 0, 0, z);
  for (const s of [1, -1]) {
    // glazed bands on both faces
    const f = k.within(0, 0, s > 0 ? z + 0.04 : z - 1.34, s > 0 ? 0 : Math.PI);
    for (const x of [-1, 1]) f.tile('strap_border', box(0.42, 6.9, 0.07, { bevel: 0.006 }), x * 3.72, 0.6, 0);
    f.tile('strap_border', box(7.86, 0.42, 0.07, { bevel: 0.006 }), 0, 7.5, 0);
    f.tile('turquoise_glaze', box(9.5, 0.12, 0.14, { bevel: 0.02 }), 0, 8.05, 0);
  }
  k.block(0, 6.4, z - 0.65, 9.4, 2, 1.3);
  for (const s of [-1, 1]) {
    k.block(s * 3.85, 0, z - 0.65, 1.7, 8, 1.3);
    k.collideBox(s * 3.85, z - 0.65, 1.8, 1.3);
    k.tile(
      'brick_plain',
      lathe(
        [
          [0.75, 0],
          [0.7, 0.3],
          [0.55, 0.5],
          [0.5, 8.6],
          [0.62, 8.8],
          [0.6, 9.2],
          [0, 9.8],
        ],
        16,
      ),
      s * 4.7,
      0,
      z - 1.3,
    );
    k.collideCircle(s * 4.7, z - 1.3, 0.7);
    lantern(k, s * 2.05, 4.35, z - 0.65, { size: 1.5, kind: 0, rope: 0.5 });
    k.lamp(s * 1.9, 4.3, z - 0.65, { intensity: 11, range: 10 });
    // the end houses, seen from the square
    const e = k.within(s * 9.2, 0, z - 0.4, Math.PI);
    wall(e, 9.4, 6.9, 0.5, 0, 0, 0, { tint: MUD[1], block: false });
    for (const x of [-2.6, 0, 2.6]) archWindow(e, 0.75, 1.3, x, 4.0, 0.27, { glow: 0.6 });
    door(e, -1.2 * s, 0.1, 0.29, { w: 1.3, h: 2.3 });
    plank(e, 9.4, 0.12, 0.7, 0, 6.85, 0.1, { layer: 'mat' });
    k.collideBox(s * 9.2, z + 1, 9.6, 3.4);
  }
}
