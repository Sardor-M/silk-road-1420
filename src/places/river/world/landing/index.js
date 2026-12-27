import { basket, jar, lidBasket } from '../../../../world/bazaar/goods/pieces.js';
import { rod } from '../../../../world/bazaar/kit/shapes.js';
import { POSTS } from '../ferry/rope.js';
import { reedPile, sheaves } from '../making/reed.js';
import { coil, createWorkshop } from '../making/workshop.js';
import { boatGear, boatyard, skiff } from './boats.js';
import { breakfast, coldHearth, mat } from './camp.js';
import { cleaningBoard, fishRack, ropePost, washing } from './frames.js';
import { driftwood, STRANDED } from './driftwood.js';
import { FAR_HUT, farBank } from './farBank.js';
import { hide, pathMark } from './hide.js';
import { hut } from './hut.js';
import { pile } from './loads.js';
import { netHeap, netRack, seine } from './nets.js';
import { oven } from './oven.js';
import { FISHERS } from './people.js';

/** x, z, heading of what is built or set down more than once. The road runs between the huts, near enough to look in at the doors. */
const HUTS = [
  [-117.5, -103.2, 0.1, { w: 3.6, d: 4.6 }],
  [-131.5, -102, -0.16, { w: 3, d: 3.8, wall: 1.45, ridge: 2.5 }],
  [-149.5, -99.6, 0.3, {}],
  [-124, -82.2, Math.PI + 0.1, { w: 3, d: 3.6, wall: 1.45, ridge: 2.45 }],
  [-262, -111, 0.9, { w: 2.9, d: 3.4, wall: 1.4, ridge: 2.4 }],
];
const OVENS = [
  [-125.2, -97.4, 0.1],
  [-136.2, -84.8, Math.PI + 0.1],
];
const RACKS = [
  [-141, -99.4, 0.08, 4],
  [-111.5, -86.6, 0.32, 3],
  [-160.5, -96.5, 1.05, 3],
];
const MATS = [
  [-120.4, -98.9, 0.1],
  [-134.6, -98.6, -0.1],
  [-151.6, -95.6, 0.4],
];
const SHEAVES = [
  [-111.4, -100.6, 5],
  [-154.8, -101.6, 4],
  [-119.4, -83.6, 4],
  [-266.8, -109.6, 4],
];
const COILS = [
  [POSTS.north.x + 0.5, POSTS.north.z + 0.9],
  [-159.6, -89.6],
  [POSTS.south.x - 0.4, POSTS.south.z + 0.8],
  [-139.4, -86.3],
  [-145.8, -97],
];
/** The boat that visitors can step into: where it floats, and how deep. */
export const AFLOAT = { x: -170.6, z: -93.5, heading: 0.5, y: -0.07, floor: 0.12 };
/** The pile whose top load does not stay where it is. */
export const LOOSE_PILE = { x: -163.8, z: -77, heading: 1.9 };

/** What the reed cutter has cut since sunrise. */
export const CUT_REEDS = { x: 0.1, z: -14.2, high: 0.4 };

/** One mesh for each part of the landing, so that those out of view cost nothing. */
const partOf = (x) => (x > -60 ? 'reeds' : x > -106 ? 'channel' : x > -128 ? 'east' : x > -147 ? 'middle' : x > -200 ? 'west' : 'far bank');

function boats(kit) {
  const afloat = kit(AFLOAT.x, AFLOAT.z, AFLOAT.heading).within(0, 0, 0);
  afloat.f.matrix.elements[13] = AFLOAT.y;
  skiff(afloat, AFLOAT);
  boatGear(afloat, AFLOAT);
  const beached = kit(-161.4, -91.6, 1.9).within(0, 0.03, 0, [0, 0, 0.13]);
  skiff(beached, { long: 4 });
  boatGear(beached, { long: 4 });
  beached.collideBox(0, 0, 1.2, 3.8);
  const yard = kit(-141.5, -84.6, 1.35),
    mended = yard.within(0, 0.72, 0, [0, 0, Math.PI]);
  skiff(mended, { long: 4.2 });
  mended.collideBox(0, 0, 1.3, 4);
  for (const z of [-1.1, 1.1]) yard.solid(rod([-0.8, 0.1, z], [0.8, 0.1, z], 0.09, 12), { layer: 'log' });
  boatyard(kit(-140.4, -82.6, 1.3));
  const far = kit(-252.5, -91.5, -1.2).within(0, 0.03, 0, [0, 0, -0.1]);
  skiff(far);
  boatGear(far);
  far.collideBox(0, 0, 1.2, 4.2);
}

/** Things put down between the huts by people who mean to come back for them. */
function household(kit) {
  const goods = kit(-137.4, -97.6, 0.3);
  basket(goods, 0, 0, 0.3, { r: 0.3, h: 0.26 });
  basket(goods, 0.72, 0, 0.1, { r: 0.24, h: 0.22 });
  lidBasket(goods, -0.6, 0, 0.2, { r: 0.24, h: 0.46 });
  jar(goods, -1.1, 0, -0.15, { h: 0.55 });
  const door = kit(-131.2, -99.6, -0.16);
  jar(door, 0.95, 0, 0.4, { h: 0.5 });
  jar(door, 1.25, 0, 0.75, { h: 0.36, kind: 1 });
  basket(door, -1.2, 0, 0.6, { r: 0.28, h: 0.2 });
  cleaningBoard(kit(-130.4, -96.9, 0.2));
  washing(kit(-155.6, -98.6, 0.7));
  washing(kit(-119.2, -79.6, 0.2), 2.7);
  breakfast(kit(-147.9, -83.4, 0.4));
  breakfast(kit(-262.2, -92.6, -0.6));
  coldHearth(kit(-150.4, -85.6));
  coldHearth(kit(-260.4, -94.2));
  reedPile(kit(-114.4, -98.2, 0.5));
  reedPile(kit(-157.6, -99.8, 1.2), 4);
  netHeap(kit(-158.2, -94.4));
  netHeap(kit(-143.9, -98.9), 0.45);
}

/** The landing on the north bank, the few things on the far one, and the reed cutter's heap near the start. */
export function buildLanding(heightAt, materials) {
  const shop = createWorkshop(heightAt, 'landing', partOf),
    { kit } = shop;
  for (const [x, z, turn, size] of HUTS) hut(kit(x, z, turn), size);
  for (const [x, z, turn] of OVENS) oven(kit(x, z, turn));
  for (const [x, z, turn, poles] of RACKS) netRack(kit(x, z, turn), { poles });
  for (const [x, z, turn] of MATS) mat(kit(x, z, turn));
  for (const [x, z, n] of SHEAVES) sheaves(kit(x, z), n);
  for (const [x, z] of COILS) coil(kit(x, z), 0, 0.01, 0, { r: 0.28, turns: 7, thick: 0.019 });
  fishRack(kit(-124.6, -100.6, 0.1));
  fishRack(kit(-131.4, -84.2, 0.15), { w: 2.2 });
  ropePost(kit(POSTS.north.x, POSTS.north.z), POSTS.high, 1);
  ropePost(kit(POSTS.south.x, POSTS.south.z), POSTS.high, -1);
  boats(kit);
  household(kit);
  farBank(kit, heightAt);
  for (const [x, z, turn, long] of STRANDED) driftwood(kit(x, z, turn), long);

  // tied to nothing but the water: the net between the fishermen
  const net = kit(FISHERS[0][0], FISHERS[0][1]);
  net.f.matrix.setPosition(0, 0, 0);
  seine(net, [FISHERS[0][0] + 0.25, FISHERS[0][1] + 0.55], [FISHERS[1][0] + 0.55, FISHERS[1][1] + 0.3], [5.5, 5]);

  // loads waiting to cross, set down beside the resting camels and the way to the ramp
  for (const [x, z, turn] of [
    [-150.6, -82, 0.35],
    [-145, -94.8, 1.75],
    [-256.4, -88.4, 1.2],
  ])
    pile(kit(x, z, turn));
  pile(kit(LOOSE_PILE.x, LOOSE_PILE.z, LOOSE_PILE.heading), { gap: true });

  sheaves(kit(1.5, -18.6), 5);
  reedPile(kit(CUT_REEDS.x, CUT_REEDS.z, 1.1), 6);
  hide(kit);
  pathMark(kit);

  const smoke = OVENS.map(([x, z]) => ({ x, y: heightAt(x, z) + 0.85, z }));
  smoke.push({ x: -149.5, y: heightAt(-149.5, -99.6) + 2.6, z: -99.6, size: 0.8 });
  smoke.push({ x: FAR_HUT.x, y: heightAt(FAR_HUT.x, FAR_HUT.z) + FAR_HUT.ridge, z: FAR_HUT.z, size: 1.1 });
  return { meshes: shop.meshes(materials), colliders: shop.colliders, smoke };
}
