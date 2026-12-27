import { at, BOOTHS, MARKET, PITCHES, PLATFORMS, POOL } from '../plan.js';

const SCHOLARS = ['scholar', 'scholar', 'chapan'],
  DEALING = ['merchant', 'guard', 'merchant'];
const MOTHERS = ['woman', 'woman', 'child'],
  MASONS = ['worker', 'worker', 'chapan'];
/** Groups who stand and talk: x, z, how many, and who they are if not just anybody. */
const COMPANIES = [
  [-32, 94, 4],
  [-21, 84.5, 3, MOTHERS],
  [5.6, 78, 3],
  [7, 95, 4, MASONS],
  [30, 87, 3, MOTHERS],
  [33.5, 73, 4],
  [-2, 70, 3, ['merchant', 'child', 'woman']],
  [29, 56, 3],
  [7, 53, 3, MOTHERS],
  [40, 44, 3],
  [-18, 30, 3, SCHOLARS],
  [10, 18, 4, SCHOLARS],
  [-34, 18, 3, SCHOLARS],
  [-15, 85, 4],
  [-1, 66, 4],
  [1, 62, 3, MOTHERS],
  [12, 60, 4],
  [22, 60, 3],
  [34, 62, 3],
  [-30, 62, 4],
  [-20, 37, 4],
  [-1, 34, 4, SCHOLARS],
  [13, 36.2, 3],
  [26, 45, 4],
  [-40, 46, 3, MOTHERS],
  [24, 18, 3, SCHOLARS],
  [-44, 80, 3],
  [46, 60, 3],
  [-48, 38, 3],
  [-53, 64, 4],
  [-50, 90, 3, DEALING],
  [41.5, 67, 3, ['chapan', 'merchant']],
];
const WAYS = ['talk', 'listen', 'talk_both', 'laugh', 'stand_clasped'];

/** Round the farmers' heaps, from the middle of their corner: x, z, heading, kind, and what they do. */
const FARMERS = [
  [-3.4, -0.9, 3.1, 'seller'],
  [1.6, -1.9, 3.3, 'seller'],
  [-4.2, -4.4, 0.1, 'buyer'],
  [2, -5, 0, 'buyer'],
  [3.6, 2.6, -1.2, 'buyer'],
  [0.1, -0.6, 0.9, 'worker', { outfit: 'worker', clip: 'heave' }],
  [-4.2, 4.2, 3.1, 'seller'],
];
/** Among the animals: x, z, heading, outfit, movement. */
const DEALERS = [
  [-5.2, -4.4, -1.6, 'merchant', 'talk'],
  [-6.8, 3.4, -1.2, 'worker', 'pour'],
  [-2.4, 7.6, 2.6, 'chapan', 'lean_staff'],
  [5.4, 1.2, -2, 'merchant', 'talk_both'],
  [4.3, 0.6, 1.1, 'chapan', 'listen'],
  [-1.4, -8.4, 0.3, 'merchant', 'stand_behind'],
];

/** Everybody on the open square who is not at a covered stall. They come on top of the bazaar's own spots. */
export function makeCrowd() {
  const sellers = [],
    others = [];
  const put = (list, kind, p, heading, y = 0, extra = {}) => list.push({ kind, x: p.x, z: p.z, heading, y, ...extra });

  [...PITCHES, ...BOOTHS].forEach((p, i) => {
    put(sellers, 'sit', at(p, -1.15, i % 2 ? 0.6 : -0.5), p.heading, 0.02, { trade: 'goods' });
    put(others, 'buyer', at(p, 1.6, i % 3 ? -0.5 : 0.4), p.heading + Math.PI);
    if (i % 3 === 0) put(others, 'buyer', at(p, 1.7, 1.3), p.heading + Math.PI + 0.3);
  });
  for (const p of PLATFORMS) {
    const seats = Math.round(p.w * 1.1);
    for (let i = 0; i < seats; i++) {
      const across = ((i + 0.5) / seats - 0.5) * (p.w - 1),
        back = i % 2 ? -1 : 1;
      const facing = p.heading + (back > 0 ? Math.PI : 0);
      put(i % 2 ? sellers : others, 'sit', at(p, back * (p.d / 2 - 0.75), across), facing, p.high + 0.05);
    }
  }
  const { farmers, animals, drivers, tiles } = MARKET;
  for (const [dx, dz, heading, kind, extra] of FARMERS) put(others, kind, { x: farmers.x + dx, z: farmers.z + dz }, heading, 0, extra);
  for (const [dx, dz, heading, outfit, clip] of DEALERS) {
    put(others, 'watch', { x: animals.x + dx, z: animals.z + dz }, heading, 0, { outfit, clip });
  }
  for (let a = 0.4; a < 5.8; a += 1.05) {
    const x = animals.x + drivers.x + Math.sin(a) * 1.35,
      z = animals.z + drivers.z + Math.cos(a) * 1.1;
    put(others, 'sit', { x, z }, a - Math.PI, 0.02);
  }
  put(others, 'worker', at(tiles, 0.6, -3.9), tiles.heading + Math.PI / 2);
  put(others, 'worker', at(tiles, -3.4, 1.4), tiles.heading);
  for (const a of [0.5, 1.2, 2.6, 4.4]) {
    const away = POOL.r + 2.1;
    put(others, 'watch', { x: POOL.x + Math.sin(a) * away, z: POOL.z + Math.cos(a) * away }, a + Math.PI);
  }
  COMPANIES.forEach(([x, z, count, outfits], n) => {
    const r = 0.45 + count * 0.09;
    for (let i = 0; i < count; i++) {
      const a = ((n * 1.3) % 6) + (i / count) * Math.PI * 2,
        spot = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r };
      put(others, 'talk', spot, a - Math.PI, 0, outfits && { outfit: outfits[i % outfits.length], clip: WAYS[(n + i) % WAYS.length] });
    }
  });
  // with fewer people the crowd thins out evenly, but nobody's goods lie there unwatched
  const mixed = others.map((spot, i) => ({ spot, order: (i * 0.618) % 1 })).sort((a, b) => a.order - b.order);
  return [...sellers, ...mixed.map(({ spot }) => spot)];
}
