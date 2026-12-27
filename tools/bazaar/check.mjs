/** Checks that no person, path or lane runs into something solid, and prints the size of every part.   node tools/bazaar/check.mjs */
import { Site } from '../../src/world/bazaar/kit/site.js';
import { build } from '../../src/world/bazaar/build.js';
import { bays } from '../../src/world/bazaar/plan.js';
import { makeSpots, makePaths } from '../../src/world/bazaar/life/spots.js';
import { makeCrowd } from '../../src/world/bazaar/life/crowd.js';
import { createCollision } from '../../src/ride/collision.js';
import { LAYOUT } from '../../src/world/layout.js';
import { TREES } from '../../src/world/landscape/plan.js';

const site = build(new Site(() => 0)),
  world = createCollision(LAYOUT.playable);
world.add(site.colliders);
world.add(TREES.map((t) => ({ type: 'circle', x: t.x, z: t.z, r: 0.4 })));
const hits = (x, z, r) => {
  const p = { x, z };
  world.resolve(p, r);
  return Math.hypot(p.x - x, p.z - z);
};

let bad = 0;
for (const s of makeCrowd()) {
  if (s.kind === 'sit' || hits(s.x, s.z, 0.25) < 0.02) continue;
  bad++;
  console.log('crowd in something:', JSON.stringify(s));
}
for (const b of bays) {
  const at = site.bays.get(b.id);
  if (Math.hypot(at.x - b.x, at.z - b.z) > 0.1) {
    bad++;
    console.log('shop not where the plan says', b.id, at.z, b.z);
  }
}
for (const s of makeSpots())
  if (!s.trade && !s.y && hits(s.x, s.z, 0.25) > 0.02) {
    bad++;
    console.log('spot in something:', JSON.stringify(s));
  }
for (const s of makeSpots())
  if (s.kind === 'buyer' && hits(s.x, s.z, 0.2) > 0.02) {
    bad++;
    console.log('buyer in something:', JSON.stringify(s));
  }
makePaths().forEach((line, n) => {
  for (let i = 1; i < line.length; i++)
    for (let t = 0; t <= 1; t += 0.05) {
      const x = line[i - 1].x + (line[i].x - line[i - 1].x) * t,
        z = line[i - 1].z + (line[i].z - line[i - 1].z) * t;
      if (hits(x, z, 0.35) > 0.02) {
        bad++;
        console.log('path', n, 'blocked at', x.toFixed(1), z.toFixed(1));
        break;
      }
    }
});
for (let z = 104; z < 235; z += 0.5)
  for (const x of [-1.4, 0, 1.4])
    if (hits(LAYOUT.street.x + x, z, 0.85) > 0.01) {
      bad++;
      console.log('lane too narrow at z', z, 'x', x);
    }

// headroom over the lane: 4.5 m wide, 4.2 m high
for (const c of [...site.chunks.values()].flatMap((c) => [c.solid, c.cloth, ...c.tiles.values()]).concat([...site.goods.values()]))
  for (let i = 0; i < c.v; i++) {
    const [x, y, z] = [c.pos[i * 3], c.pos[i * 3 + 1], c.pos[i * 3 + 2]];
    if (Math.abs(x + 42) < 2.2 && z > 102 && z < 235 && y > 0.15 && y < 4.2) {
      bad++;
      if (bad < 40) console.log('hangs in the lane', x.toFixed(2), y.toFixed(2), z.toFixed(2));
    }
  }
let total = 0;
for (const c of site.chunks.values()) {
  const t = [...c.tiles].map(([n, b]) => `${n} ${b.t}`).join(', ');
  total += c.solid.t + c.cloth.t;
  console.log(c.name.padEnd(14), 'solid', c.solid.t, 'cloth', c.cloth.t, t);
}
for (const [n, b] of site.goods) {
  total += b.t;
  console.log('goods', n.padEnd(14), b.t);
}
console.log({
  total,
  lamps: site.lamps.length,
  colliders: site.colliders.length,
  spots: makeSpots().length,
  crowd: makeCrowd().length,
  bad,
});
