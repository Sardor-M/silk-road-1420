import * as THREE from 'three/webgpu';
import { LAYOUT } from '../../layout.js';
import { box, empty, lathe, pole, quad, tube } from '../../../../world/bazaar/kit/shapes.js';
import { plank, shift } from '../../../../world/bazaar/kit/joinery.js';
import { createWorkshop, strands } from '../making/workshop.js';
import { furnish } from './fittings.js';

const { ferry: F } = LAYOUT,
  HALF = F.length / 2,
  WIDE = F.width / 2,
  DECK = F.deck;
/** A raised ramp only just clears the water, so that the view stays open. */
const RAISED = 0.3;
const TARRED = [0x7a6c5c, 0x6c5f52, 0x8a7c6a],
  WORN = [0xf0e6d2, 0xdcd2be, 0xfcf2de, 0xccc2ae];
const IRON = { layer: 'hammered', tint: 0x6a5a4e, metal: 1, rough: 1.8 },
  TAR = { layer: 'clay', tint: 0x2a211b, rough: 0.55 };
const NAIL = [
  [0, 0],
  [0.013, 0],
  [0.011, 0.006],
  [0, 0.008],
];

/** Height of the bottom: it turns up toward both ends. */
const bottom = (x) => -0.36 + 0.62 * Math.max(0, (Math.abs(x) - HALF + 1.7) / 1.7) ** 1.6;

/** Deck planks across the boat, each a little different, worn pale where the camels walk. */
function deck(k) {
  const { rnd } = k;
  for (let x = -HALF + 0.13; x < HALF - 0.05; x += 0.258) {
    const turn = [rnd.around(0, 0.002), rnd.around(0, 0.004), rnd.around(0, 0.008)];
    const y = DECK - 0.055 + rnd.around(0, 0.004);
    plank(k, 0.25, 0.055, F.width - 0.22, x, y, rnd.around(0, 0.02), { tint: rnd.pick(WORN), turn, bevel: 0.01 });
    k.solid(box(0.012, 0.03, F.width - 0.26), TAR, x + 0.129, DECK - 0.048, 0);
    for (const z of [-1.9, -0.65, 0.65, 1.9]) {
      for (const side of [-0.07, 0.07]) {
        k.solid(lathe(NAIL, 7), IRON, x + side + rnd.around(0, 0.01), DECK - 0.001, z + rnd.around(0, 0.03));
      }
    }
  }
}

/** Three wide planks a side, lapped and tarred, rising to a low gunwale. */
function sides(k) {
  const N = 22,
    along = (i) => -HALF + (i / N) * F.length;
  for (const s of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      const g = empty(),
        z = s * (WIDE - 0.02 + row * 0.012),
        out = z + s * 0.05,
        inner = z - s * 0.03;
      const y = (x, q) => bottom(x) + (DECK + 0.2 - bottom(x)) * ((row + q) / 3);
      for (let i = 0; i < N; i++) {
        const [a, b] = s > 0 ? [along(i), along(i + 1)] : [along(i + 1), along(i)];
        const wall = (from, to, at) =>
          quad(
            g,
            [from, y(from, 0), at],
            [to, y(to, 0), at],
            [to, y(to, 1.02), at],
            [from, y(from, 1.02), at],
            [from, 0, to, 0, to, 0.3, from, 0.3],
          );
        wall(a, b, out);
        wall(b, a, inner);
        const top = (x, at) => [x, y(x, 1.02), at];
        quad(g, top(a, out), top(b, out), top(b, inner), top(a, inner), [a, 0, b, 0, b, 0.08, a, 0.08]);
      }
      k.solid(g, { layer: 'planks', tint: TARRED[row], shift: shift(k) });
      const seam = Array.from({ length: 23 }, (_, i) => {
        const x = along(i);
        return [x, y(x, 0.02), out];
      });
      if (row) k.solid(tube(seam, 0.009, 6), TAR);
      for (let x = -HALF + 0.4; x < HALF; x += 0.62) {
        k.solid(lathe(NAIL, 7), IRON, x, y(x, 0.16), out, [(s * Math.PI) / 2, 0, 0]);
      }
    }
    plank(k, F.length + 0.1, 0.07, 0.17, 0, DECK + 0.19, s * WIDE, { tint: 0xd8ccb6, bevel: 0.02 });
    for (let x = -HALF + 0.5; x < HALF; x += 1.25) {
      plank(k, 0.1, 0.34, 0.09, x, DECK - 0.02, s * (WIDE - 0.1), { tint: 0xc4b8a4, bevel: 0.015 });
    }
  }
}

/** The flat bottom and the raked ends. */
function under(k) {
  const g = empty(),
    N = 22;
  for (let i = 0; i < N; i++) {
    const a = -HALF + (i / N) * F.length,
      b = a + F.length / N;
    const corners = [
      [a, bottom(a), -WIDE],
      [b, bottom(b), -WIDE],
      [b, bottom(b), WIDE],
      [a, bottom(a), WIDE],
    ];
    quad(g, ...corners, [a, -WIDE, b, -WIDE, b, WIDE, a, WIDE]);
  }
  k.solid(g, { layer: 'planks', tint: TARRED[1] });
  for (const s of [-1, 1]) {
    plank(k, 0.14, DECK - bottom(HALF) - 0.03, F.width, s * (HALF - 0.05), bottom(HALF), 0, { tint: TARRED[2], bevel: 0.02 });
    const roller = pole(0.055, 0.055, F.width - 0.2, 12);
    k.solid(roller, { layer: 'log', tint: 0xd8bc96 }, s * (HALF + 0.03), DECK - 0.07, -WIDE + 0.1, [Math.PI / 2, 0, 0]);
  }
}

/** Straw spread for the animals' feet. */
function straw(k) {
  const { rnd } = k;
  for (let i = 0; i < 70; i++) {
    const x = rnd.range(-4.9, 4.9),
      z = rnd.range(-2.2, 1.3),
      a = rnd.next() * 6.3;
    const end = [x + Math.cos(a) * 0.3, DECK + 0.01, z + Math.sin(a) * 0.3];
    strands(k, [x, DECK + 0.006, z], end, 4, { width: 0.007, spread: 0.07, sway: 0 });
  }
}

/** A gangway hinged at one end of the deck. */
function ramp(materials, side) {
  const shop = createWorkshop(() => 0, `ramp${side}`),
    k = shop.kit(0, 0),
    wide = 3.75,
    mid = -0.42;
  for (let i = 0; i < 9; i++) {
    plank(k, 0.262, 0.05, wide, side * (0.13 + i * 0.268), -0.05, mid, { tint: shop.rnd.pick(WORN), bevel: 0.01 });
  }
  for (const z of [-1.55, 0, 1.55]) plank(k, F.ramp, 0.09, 0.12, (side * F.ramp) / 2, -0.14, mid + z, { tint: 0xb4a894, bevel: 0.015 });
  // cleats, so that hooves hold
  for (let i = 1; i < 6; i++) plank(k, 0.035, 0.022, wide - 0.5, side * i * 0.42, 0, mid, { tint: 0xd0b48e, bevel: 0.006 });
  const object = new THREE.Group();
  object.add(...shop.meshes(materials));
  object.position.set(side * (HALF - 0.02), DECK, 0);
  return object;
}

/**
 * A plain flat river ferry of poplar planks: straight sides, both ends raked up and open, deck beams across.
 * Nobody drew the Syr Darya's ferries in 1420; this is the simplest boat that could carry laden camels.
 */
export function createHull(materials) {
  const shop = createWorkshop(() => 0, 'ferry'),
    k = shop.kit(0, 0),
    object = new THREE.Group();
  for (const build of [deck, sides, under, furnish, straw]) build(k);
  const ramps = { north: ramp(materials, 1), south: ramp(materials, -1) },
    adrift = new THREE.Vector3();
  object.name = 'ferry';
  object.add(...shop.meshes(materials), ramps.north, ramps.south);
  object.traverse((o) => {
    o.userData.adrift = adrift;
  });
  return {
    object,
    /** heightAt: ground under the ramps' feet. */
    update(state, heightAt, t) {
      object.position.set(state.x, state.bob, F.z);
      object.rotation.set(0.0022 * Math.sin(t * 0.8), 0, 0.0016 * Math.sin(t * 0.63 + 1) - state.speed * 0.0011);
      adrift.set(state.x - F.north, state.bob, 0);
      for (const [name, side] of [
        ['north', 1],
        ['south', -1],
      ]) {
        const end = state.x + side * (HALF + F.ramp),
          foot = Math.max(heightAt(end, F.z), -0.05) + 0.03;
        const down = Math.atan2(DECK + state.bob - foot, F.ramp);
        ramps[name].rotation.z = side * (RAISED - (RAISED + down) * state.ramps[name]);
      }
    },
  };
}
