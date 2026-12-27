import { rod, sheet, tube, lathe } from '../../../../world/bazaar/kit/shapes.js';
import { noise3 } from '../../../../world/bazaar/kit/random.js';
import { GAP, TENT, onRoof, onWall } from './shape.js';

const FELT = { layer: 'powder', tint: 0xd9cbb0 },
  ROPE = { layer: 'wicker', tint: 0x9c8258 },
  BAND = { layer: 'carpetB', tint: 0xf4dcc8 };
const TAU = Math.PI * 2;

/** Reed screens, felts, woven bands and ropes, from the inside out. */
export function buildCovers(k) {
  screens(k);
  wallFelts(k);
  roofFelts(k);
  bands(k);
  ropes(k);
  doorFelt(k);
}

/** Reeds stand between lattice and felt, and show where the felt is rolled up to let the air through. */
function screens(k) {
  const point = (u, v) => onWall(u, 0.03 + v * 1.5, 0.018);
  k.cloth(sheet(point, 72, 2, TENT.radius * 5.8, 1.5), { layer: 'mat', tint: 0xe8d2a4 });
}

/** Share of the wall, counted from the door, along which the felt is rolled up. */
const OPEN = [0.62, 0.79];
const uneven = (x, y, z, by) => noise3(x * 1.7, y * 1.7, z * 1.7) * by;

function wallFelts(k) {
  const felt = (from, to, foot, tint) => {
    const point = (u, v) => {
      const share = from + (to - from) * u,
        y = foot + v * (TENT.wall + 0.05 - foot),
        [x, , z] = onWall(share, y),
        sag = 0.055 + 0.028 * Math.sin(v * 3.1) + uneven(x, y, z, 0.022);
      return onWall(share, y, sag);
    };
    const wide = (to - from) * TENT.radius * 5.8;
    k.cloth(sheet(point, Math.ceil(wide * 5), 8, wide, 1.7), { ...FELT, tint, shift: [from * 3, 0.2] });
  };
  felt(0, 0.34, 0.03, 0xd9cbb0);
  felt(0.33, OPEN[0], 0.02, 0xcdbd9f);
  felt(OPEN[0], OPEN[1], 0.86, 0xd2c3a6);
  felt(OPEN[1], 1, 0.03, 0xddd0b8);
  const roll = Array.from({ length: 13 }, (_, i) =>
    onWall(OPEN[0] + (OPEN[1] - OPEN[0]) * (i / 12), 0.85 + 0.012 * Math.sin(i * 2.1), 0.11),
  );
  k.solid(tube(roll, 0.062, 9), { ...FELT, tint: 0xc9b896 });
  for (const share of [0.655, 0.705, 0.76]) {
    k.detail(rod(onWall(share, 1.62, 0.12), onWall(share, 0.78, 0.19), 0.006, 4), ROPE);
  }
}

function roofFelts(k) {
  // two great felts that overlap at the sides, darker where rain and smoke have been at them
  for (const [from, wide, lift, tint] of [
    [0.1, Math.PI + 0.35, 0.03, 0xd6c8ac],
    [Math.PI + 0.02, Math.PI + 0.3, 0.05, 0xcabb9c],
  ]) {
    const point = (u, v) => {
      const [x, y, z] = onRoof(from + u * wide, v * 0.985, lift);
      const eave = v < 0.02 ? 0.16 : 0,
        fold = 0.012 * Math.sin((from + u * wide) * 27) * (1 - v) + uneven(x, y, z, 0.03);
      return [x * (1 + eave * 0.25), y + fold - eave, z * (1 + eave * 0.25)];
    };
    k.cloth(sheet(point, 64, 12, wide * TENT.radius, 2.7), { ...FELT, tint, shift: [from, 0.4] });
  }
  // the cover of the crown is pulled half aside, so that daylight falls in
  const cap = (u, v) => {
    const x = (u - 0.5) * 2.0,
      z = -0.95 + v * 1.12,
      over = Math.max(0, Math.hypot(x, z) - TENT.crown);
    return [x, TENT.top + 0.27 - 0.27 * Math.min(1, (x * x + z * z) / 0.55) - over * 0.62 + uneven(x, 0, z, 0.03), z];
  };
  k.cloth(sheet(cap, 18, 12, 2, 1.1), { ...FELT, tint: 0xd8c8aa });
}

/** The border of the painted carpet, laid along a strip: `along` says which way of the sheet is its length. */
function asBand(g, laps, along = 0) {
  const uv = g.uv.map((_, i) => (i % 2 ? g.uv[i - 1 + along] * laps : 0.01 + g.uv[i + 1 - along] * 0.115));
  return { ...g, uv };
}

/** Woven bands: a broad one under the eave outside and inside, narrow ones down the roof. */
function bands(k) {
  for (const [y, out, high] of [
    [1.42, 0.125, 0.2],
    [1.5, -0.045, 0.14],
  ]) {
    k.cloth(
      asBand(
        sheet((u, v) => onWall(u, y + v * high, out + 0.01 * Math.sin(u * 40)), 80, 1),
        9,
      ),
      BAND,
    );
  }
  for (let i = 0; i < 8; i++) {
    const angle = GAP + 0.32 + i * 0.77;
    const strip = sheet((u, v) => onRoof(angle + ((u - 0.5) * 0.11) / (2.9 - 2 * v), v * 0.97, 0.085), 1, 14);
    k.cloth(asBand(strip, 1.6, 1), BAND);
  }
}

function ropes(k) {
  for (const y of [0.52, 1.02, 1.36]) {
    const line = Array.from({ length: 49 }, (_, i) => onWall(i / 48, y + 0.012 * Math.sin(i * 0.9), 0.13));
    k.solid(tube(line, 0.011, 5), ROPE);
  }
  // from the crown down to pegs, against the storm
  for (let i = 0; i < 9; i++) {
    const angle = GAP + 0.5 + i * 0.66,
      over = [0.95, 0.6, 0.25, 0].map((t) => onRoof(angle, t, 0.1)),
      out = TENT.radius + 0.95,
      peg = [Math.sin(angle) * out, 0.1, Math.cos(angle) * out];
    k.solid(tube([...over, peg], 0.0095, 5), ROPE);
    k.detail(rod([peg[0] * 1.02, 0.17, peg[2] * 1.02], [peg[0] * 0.97, -0.1, peg[2] * 0.97], 0.02, 6), { layer: 'log' });
  }
  // earth and snow cloth packed against the foot of the wall
  const foot = Array.from({ length: 41 }, (_, i) => onWall(i / 40, 0, 0.14));
  k.solid(tube(foot, 0.085, 6), { layer: 'ground', tint: 0xd8c0a0 });
}

/** A felt curtain with a reed back, rolled up over the door. */
function doorFelt(k) {
  const z = Math.cos(GAP) * TENT.radius + 0.17,
    { half, high } = TENT.door,
    wide = half * 2 + 0.3;
  const spiral = lathe(
    [
      [0.02, 0],
      [0.115, 0.004],
      [0.118, wide / 2],
      [0.115, wide - 0.004],
      [0.02, wide],
    ],
    16,
  );
  k.solid(spiral, { ...FELT, tint: 0xc8542e }, wide / 2, high + 0.3, z, [0, 0, Math.PI / 2]);
  for (const x of [-0.4, 0, 0.4]) {
    const loop = Array.from({ length: 13 }, (_, i) => {
      const a = (i / 12) * TAU;
      return [x, high + 0.3 + Math.cos(a) * 0.128, z + Math.sin(a) * 0.128];
    });
    k.detail(tube(loop, 0.008, 4), ROPE);
  }
  // what hangs below the roll: a strip of appliqué and its tassels
  k.cloth(
    sheet((u, v) => [(u - 0.5) * wide, high + 0.22 - v * 0.17, z + 0.09], 8, 1, 1, 0.12),
    {
      layer: 'carpetA',
      sway: (x, y) => Math.max(0, high + 0.22 - y) * 2,
    },
  );
}
