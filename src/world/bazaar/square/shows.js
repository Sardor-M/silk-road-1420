import { box, lathe, pole, rod, sheet, tube } from '../kit/shapes.js';
import { Kit } from '../kit/site.js';
import { rng } from '../kit/random.js';
import { plank, shift } from '../kit/joinery.js';
import { basket, bowl, candlestick, carpet, drape, jar } from '../goods/pieces.js';
import { ROPE, ropeAt, STORY, WATER } from '../plan.js';

const FLAGS = [0xc8452c, 0x2f8f94, 0xe0a83c, 0xf0e4cc, 0x35568c];
const LYING = [-Math.PI / 2, 0, 0];
const kitAt = (site, name, x, z, heading) => new Kit(site, site.chunk('square-east'), site.frame(x, z, heading), rng(name));

/** Two poles crossed under the rope, tied where they meet, their feet on either side. */
function trestle(k, x, lean) {
  const wood = { layer: 'log', tint: 0xe8d4b8, shift: shift(k) },
    y = ROPE.high;
  for (const s of [-1, 1]) {
    k.solid(
      tube(
        [
          [x - lean * 0.5, -0.1, s * 1.55],
          [x, y, s * -0.02],
          [x + lean * 0.06, y + 0.75, s * -0.26],
        ],
        0.062,
        8,
      ),
      wood,
    );
    k.collideCircle(x - lean * 0.5, s * 1.5, 0.12);
    drape(k, x + lean * 0.06, y + 0.8, s * -0.3, {
      w: 0.34,
      h: 0.8,
      folds: 2,
      turn: Math.PI / 2,
      style: { layer: 'cloth', tint: FLAGS[s + 1] },
    });
  }
  for (const [dy, r] of [
    [-0.09, 0.1],
    [-0.03, 0.115],
    [0.03, 0.105],
  ]) {
    k.solid(
      lathe(
        [
          [r - 0.03, -0.03],
          [r, 0],
          [r - 0.03, 0.03],
        ],
        10,
      ),
      { layer: 'sack', tint: 0xe8d8b0 },
      x,
      y + dy,
      0,
    );
  }
}

/** Small flags along the ropes that hold the trestle up. */
function guy(k, from, to) {
  k.solid(rod(from, to, 0.018, 6), { layer: 'sack', tint: 0xf0e0bc });
  k.solid(pole(0.05, 0.035, 0.42, 6), { layer: 'log' }, to[0], -0.06, to[2]);
  for (let i = 1; i < 9; i++) {
    const at = from.map((v, axis) => v + (to[axis] - v) * (i / 9.5));
    const flag = (u, v) => [(u - 0.5) * 0.3 * (1 - v * 0.96), -v * 0.38, 0];
    k.cloth(sheet(flag, 2, 3, 0.3, 0.38), { layer: 'cloth', tint: FLAGS[i % 5], sway: (x, y) => -y * 1.6 }, at[0], at[1], at[2]);
  }
}

/** A kettle drum: a clay pot with a skin laced over it. */
function kettleDrum(k, x, z, r) {
  k.solid(
    lathe(
      [
        [r * 0.35, 0],
        [r * 0.8, r * 0.35],
        [r, r * 0.95],
        [r * 1.03, r * 1.1],
      ],
      18,
    ),
    { layer: 'clay', tint: 0xb06a44 },
    x,
    0.02,
    z,
  );
  k.solid(
    lathe(
      [
        [r * 1.03, r * 1.02],
        [r * 1.05, r * 1.12],
        [r * 0.9, r * 1.15],
        [0, r * 1.15],
      ],
      18,
    ),
    { layer: 'clay', tint: 0xf0dfba },
    x,
    0.02,
    z,
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2,
      c = Math.cos(a),
      s = Math.sin(a);
    k.detail(rod([c * r * 1.05, r * 1.06, s * r * 1.05], [c * r * 0.75, r * 0.3, s * r * 0.75], 0.004, 3), { layer: 'sack' }, x, 0.02, z);
  }
}

function buildRopewalk(site) {
  const middle = (ROPE.from + ROPE.to) / 2,
    half = (ROPE.to - ROPE.from) / 2,
    k = kitAt(site, 'rope', middle, ROPE.z, 0);
  const line = Array.from({ length: 15 }, (_, i) => [ropeAt(i / 14).x - middle, ropeAt(i / 14).y, 0]);
  k.solid(tube(line, 0.024, 7), { layer: 'sack', tint: 0xf6e8c8 });
  for (const s of [-1, 1]) {
    trestle(k, s * half, s);
    for (const z of [-1.3, 1.3]) guy(k, [s * half, ROPE.high, 0], [s * (half + ROPE.guy), 0.18, z]);
    k.collideCircle(s * (half + ROPE.guy), 0, 0.3);
  }
  // the musicians' carpet, and the basket for whoever liked it
  carpet(k.within(0, 0.045, -2.6, LYING), 0, 0.95, 0, { w: 3.2, h: 1.9, sway: 0 });
  for (const [x, z, r] of [
    [-1.02, -1.98, 0.17],
    [-0.62, -1.96, 0.13],
  ])
    kettleDrum(k, x, z, r);
  basket(k, 0.4, 0, -1.2, { r: 0.24, h: 0.12 });
  candlestick(k, 0.05, 0.03, -2.0, { h: 0.42, lit: true });
  k.lamp(0.05, 1.1, -1.5, { intensity: 8, range: 8, color: 0xffa858 });
  k.collideCircle(-0.8, -2, 0.45);
}

function buildStory(site) {
  const k = kitAt(site, 'story', STORY.x, STORY.z, STORY.heading);
  carpet(k.within(0, 0.045, -0.2, LYING), 0, 0.8, 0, { w: 2.3, h: 1.6, sway: 0 });
  k.solid(box(3.6, 0.012, 2.1, { bevel: 0.004 }), { layer: 'mat', shift: shift(k) }, 0, 0.004, 2.5);
  for (const s of [-1, 1]) candlestick(k, s * 1.35, 0.01, 0.25, { h: 0.45, lit: true });
  k.lamp(0, 1.5, 1.7, { intensity: 7, range: 8, color: 0xffa858 });
  jar(k, 0.85, 0.02, -0.65, { h: 0.42 });
  bowl(k, 0.6, 0.03, -0.3, { r: 0.1 });
  k.collideCircle(0.85, -0.65, 0.25);
}

/** Cold water in tall jars, sunk in a bench so that they stay cool. */
function buildWater(site) {
  const k = kitAt(site, 'water', WATER.x, WATER.z, WATER.heading),
    r = k.rnd;
  for (const x of [-0.85, 0.85]) plank(k, 0.08, 0.6, 0.55, x, 0, 0);
  for (const z of [-0.24, 0.24]) plank(k, 1.9, 0.07, 0.1, 0, 0.55, z);
  for (const x of [-0.6, 0, 0.6]) jar(k, x, 0.2, 0, { h: 0.78, kind: 0 });
  plank(k, 0.9, 0.05, 0.3, 0, 0.42, 0.62);
  for (const x of [-0.06, 0.06]) plank(k, 0.05, 0.42, 0.24, x * 6, 0, 0.62);
  for (let i = 0; i < 4; i++) bowl(k, -0.3 + i * 0.2, 0.47, 0.62 + r.around(0, 0.04), { r: 0.075, h: 0.05 });
  k.collideBox(0, 0.2, 2.0, 1.3);
}

/** What draws a crowd on an evening: a rope dancer, a teller of old stories, and cold water. */
export function buildShows(site) {
  buildRopewalk(site);
  buildStory(site);
  buildWater(site);
}
