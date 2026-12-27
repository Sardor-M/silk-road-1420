import { ball, box, lathe, pole, rod, sheet, tube } from '../../../../world/bazaar/kit/shapes.js';
import { plank } from '../../../../world/bazaar/kit/joinery.js';
import { bale, basket, carpetRoll, folded, jar, saddle } from '../../../../world/bazaar/goods/pieces.js';
import { STYLES } from '../../../../surfaces/styles.js';
import { C, HALF, LEDGE, PORTAL, ROOF } from './plan.js';

const WOOD = { layer: 'log', tint: 0xc4a880 },
  HIDE = { layer: 'clay', tint: 0x4c2c18, rough: 0.62 };
/** The ladder to the roof of the portal: metres beside the stairs and before the dome. */
export const LADDER = { aside: -PORTAL.half, out: 8.1, foot: 1.15 };

/** Things of travellers and of the keeper. Seen from the dome: +z toward the road, +x toward the start of the journey. */
export function buildYard(site) {
  const k = site.kit('well', C.x, C.z, -Math.PI / 2, 'well');
  trough(k.within(6.2, 0, 12.6, Math.PI / 2 - 0.25));
  jars(k);
  skins(k.within(-3.2, 0, 15.4));
  loads(k.within(13.9, 0, 10.2));
  ladder(k);
  roof(k.within(0, ROOF, 0));
  ledge(k);
}

/** A drinking trough hollowed from one trunk. */
function trough(k) {
  const long = 2.8,
    shell = (r) =>
      sheet((u, v) => [(u - 0.5) * (long - (0.3 - r) * 4), 0.36 - Math.sin(v * Math.PI) * r, Math.cos(v * Math.PI) * r], 6, 10, long, 1);
  k.cloth(shell(0.3), WOOD);
  k.cloth(shell(0.235), { ...WOOD, tint: 0x8c7860 });
  for (const s of [-1, 1]) {
    k.solid(box(long, 0.025, 0.066, { bevel: 0.01 }), WOOD, 0, 0.345, s * 0.268);
    const end = lathe(
      [
        [0, 0],
        [0.3, 0.01],
        [0.3, 0.08],
        [0, 0.09],
      ],
      20,
    );
    k.solid(end, WOOD, s * (long / 2 - 0.045) + 0.045, 0.36, 0, [0, 0, Math.PI / 2]);
    k.solid(
      tube(
        [
          [s * 0.85, 0.05, -0.34],
          [s * 0.85, 0.05, 0.34],
        ],
        0.07,
        8,
      ),
      WOOD,
    );
  }
  k.solid(box(2.6, 0.01, 0.44, { bevel: 0 }), { layer: 'clay', tint: 0x23261e, rough: 0.07 }, 0, 0.27, 0);
  k.collideBox(0, 0, long, 0.8);
}

function jars(k) {
  for (const [x, z, h] of [
    [2.6, 14.7, 0.68],
    [3.15, 15.2, 0.55],
    [3.4, 14.4, 0.46],
    [-2.45, 11.5, 0.6],
  ]) {
    jar(k, x, 0, z, { h, kind: 0 });
    for (const s of [-1, 1]) {
      const grip = [
        [s * 0.18 * h, 0.9 * h, 0],
        [s * 0.36 * h, 0.88 * h, 0],
        [s * 0.38 * h, 0.66 * h, 0],
      ];
      k.detail(tube(grip, 0.024 * h, 6), { layer: 'clay', tint: 0xc98a62 }, x, 0, z);
    }
  }
  k.stop(3.0, 14.8, 0.6);
}

/** Goatskins full of water lie against each other, tied at the neck. */
function skins(k) {
  for (const [x, z, turn] of [
    [0, 0, 0.4],
    [-0.45, 0.35, 0.9],
    [-0.6, -0.3, -0.2],
  ]) {
    const m = k.within(x, 0, z, turn);
    m.detail(ball(0.24, 0.17, 18, 10, { wobble: 0.1, seed: x * 9 }), HIDE, 0, -0.01, 0, 0, [1.65, 1, 0.95]);
    m.detail(
      tube(
        [
          [0.34, 0.16, 0],
          [0.46, 0.21, 0.02],
          [0.53, 0.22, 0.03],
        ],
        (t) => 0.075 - 0.05 * Math.sin(t * 2.6),
        8,
      ),
      HIDE,
    );
    m.detail(
      tube(
        [
          [0.44, 0.24, 0.05],
          [0.46, 0.16, 0.05],
          [0.47, 0.17, -0.03],
          [0.45, 0.25, 0],
        ],
        0.007,
        5,
      ),
      STYLES.rope,
    );
    for (const [a, b] of [
      [-0.3, 0.15],
      [-0.3, -0.15],
      [0.22, 0.18],
      [0.22, -0.18],
    ]) {
      m.detail(
        tube(
          [
            [a, 0.1, b],
            [a * 1.15, 0.04, b * 1.4],
            [a * 1.2, 0.025, b * 1.65],
          ],
          (t) => 0.045 - 0.022 * t,
          6,
        ),
        HIDE,
      );
    }
  }
  k.stop(-0.3, 0, 0.75);
}

/** What was taken off the camels for the hours of rest. */
function loads(k) {
  for (const [x, z, turn, tint] of [
    [0, 0, 0.2, 0xffffff],
    [0.75, 0.25, 0.7, 0xd8b890],
    [0.2, 0.8, -0.3, 0xf0dcc0],
  ]) {
    bale(k, x, 0, z, { r: 0.34, h: 0.82, turn, tint });
    const belt = Array.from({ length: 15 }, (_, i) => [Math.sin(i * 0.449) * 0.375 + x, 0.36, Math.cos(i * 0.449) * 0.375 + z]);
    k.detail(tube(belt, 0.011, 5), STYLES.rope);
  }
  saddle(k, -1.0, 0.03, 0.35, { turn: 0.9 });
  carpetRoll(k, -0.4, 0, 1.45, { len: 1.5, turn: 0.4 });
  folded(k, -1.35, 0, 1.2, { w: 0.6, d: 0.44, h: 0.13, style: { layer: 'stripes' } });
  k.collideCircle(0.2, 0.4, 0.95);
  k.stop(-0.9, 0.9, 0.55);
}

function ladder(k) {
  const { aside, out, foot } = LADDER,
    low = aside - foot,
    top = ROOF + 0.9,
    lean = (y) => low + (foot * y) / ROOF;
  for (const s of [-0.24, 0.24])
    k.solid(
      tube(
        [
          [low, -0.05, out + s],
          [lean(top), top, out + s * 0.9],
        ],
        (t) => 0.042 - 0.01 * t,
        8,
      ),
      WOOD,
    );
  for (let y = 0.3; y < top - 0.1; y += 0.31) {
    k.solid(rod([lean(y), y, out - 0.3], [lean(y), y + 0.012, out + 0.3], 0.02, 6), WOOD);
    for (const s of [-0.24, 0.24]) {
      const knot = [
        [0.05, -0.03, 0],
        [0, 0.04, 0.045],
        [-0.05, -0.03, 0],
        [0, 0.03, -0.045],
        [0.05, 0.03, 0],
      ];
      k.detail(tube(knot, 0.007, 4), STYLES.rope, lean(y), y, out + s * 0.98);
    }
  }
  k.stop(low, out, 0.2);
}

/** The keeper sleeps up here in summer and looks out for caravans. */
function roof(k) {
  const mat = (u, v) => [(u - 0.5) * 1.9, 0.014 + 0.006 * Math.sin(u * 17), (0.5 - v) * 0.95];
  k.cloth(sheet(mat, 16, 3, 1.9, 0.95), { layer: 'mat', tint: 0xe6d2a6 }, 1.2, 0, 7.1, 0.1);
  folded(k, 1.95, 0.02, 7.1, { w: 0.36, d: 0.6, h: 0.14, turn: 0.1, style: { layer: 'cloth', tint: 0x8a3428 } });
  jar(k, 0.1, 0, 6.4, { h: 0.34, kind: 2 });
  basket(k, 2.35, 0, 8.4, { r: 0.17, h: 0.14 });
  // a pole with a rag shows from far away that there is water
  k.solid(pole(0.04, 0.026, 3.1, 8), WOOD, -2.45, -0.1, 6.0);
  const flag = (u, v) => [u * 0.9, 2.95 - v * 0.42 - u * u * 0.2, 0.05 * Math.sin(u * 7)];
  k.cloth(sheet(flag, 10, 3, 0.9, 0.42), { layer: 'cloth', tint: 0xa83c28, sway: (x) => Math.max(0, x + 2.45) * 0.9 }, -2.45, 0, 6.0, -2.2);
}

/** At the water: a rope worn into the kerb, a jar and a wooden scoop. */
function ledge(k) {
  const m = k.within(0, LEDGE.y, 0);
  jar(m, HALF - 0.24, 0, 5.75, { h: 0.42, kind: 1 });
  m.solid(rod([-HALF + 0.12, 0.42, 5.1], [HALF - 0.5, 0.42, 5.1], 0.028, 8), WOOD);
  for (const x of [-HALF + 0.16, HALF - 0.54]) plank(m, 0.09, 0.46, 0.09, x, 0, 5.1, { layer: 'log' });
  const coil = Array.from({ length: 46 }, (_, i) => [
    -HALF + 0.42 + Math.cos(i * 0.52) * (0.13 + 0.012 * Math.sin(i)),
    0.012 + i * 0.0017,
    5.72 + Math.sin(i * 0.52) * 0.13,
  ]);
  m.detail(tube(coil, 0.0095, 5), STYLES.rope);
}
