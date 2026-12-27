import { carpet, drape, garland, jar, lanternStand, saddle } from '../../../../world/bazaar/goods/pieces.js';
import { cart } from '../../../../world/bazaar/square/carts.js';
import { STYLES } from '../../../../surfaces/styles.js';
import { CARPETS, CHESS, KITCHEN, MUSIC, RUGS, STANDS, STORY, WELL } from '../plan.js';
import { bolster, mattress, quiltPile, rope, rug, sleeper } from './bedding.js';

import { carpetCorner, chess, kitchen, music, supper } from './evening.js';
import { fodder, packs, well } from './loads.js';
import { box, lathe, tube } from './parts.js';
import { pack } from './pack.js';

const TAU = Math.PI * 2;
const POLE = { layer: 'log', tint: 0xd2b896 };

/** Those who found no room sleep along the wall, their loads at their heads. */
function sleepers(k) {
  for (const [x, turn] of [
    [-8.7, 0.1],
    [-7.4, -0.06],
    [-6.0, 0.04],
    [-3.2, -0.1],
  ])
    sleeper(k, x, 0, -228.7, { turn });
  mattress(k, -4.6, 0, -228.6, { w: 0.8 });
  quiltPile(k, -4.6, 0.07, -228.0, { count: 2, w: 0.7, d: 0.42 });
  k.collideBox(-6.0, -228.7, 6.8, 2.2);
  jar(k, -2.2, 0, -229.4, { h: 0.45, kind: 0 });
}

/** Saddles off the camels, over a pole on two trestles. */
function saddleRack(k, x, z) {
  const m = k.within(x, 0, z, 0.05);
  m.solid(
    tube(
      [
        [-1.5, 0.82, 0],
        [1.5, 0.82, 0],
      ],
      0.05,
      9,
    ),
    POLE,
  );
  for (const s of [-1.25, 1.25])
    for (const q of [-1, 1])
      m.solid(
        tube(
          [
            [s, -0.03, q * 0.38],
            [s, 0.92, -q * 0.05],
          ],
          0.034,
          8,
        ),
        POLE,
      );
  for (const [px, tint] of [
    [-0.8, 0x6a2c18],
    [0.05, 0x7a4420],
    [0.85, 0x4a2a1c],
  ])
    saddle(m, px, 0.74, 0, { turn: Math.PI / 2, tint });
  m.collideBox(0, 0, 3.1, 0.8);
}

/** A cart wheel off its axle and the tools beside it. */
function wheelwright(k, x, z) {
  const m = k.within(x, 0, z, 0.6),
    wood = { layer: 'log', tint: 0xe0c8a8 };
  const rim = Array.from({ length: 33 }, (_, i) => [Math.cos((i / 32) * TAU) * 0.92, 0.17, Math.sin((i / 32) * TAU) * 0.92]);
  m.solid(tube(rim, 0.05, 8), wood);
  m.solid(
    lathe(
      [
        [0.05, 0],
        [0.14, 0.03],
        [0.16, 0.17],
        [0.13, 0.31],
        [0.05, 0.33],
      ],
      14,
    ),
    wood,
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    if (i !== 3)
      m.solid(
        tube(
          [
            [Math.cos(a) * 0.12, 0.17, Math.sin(a) * 0.12],
            [Math.cos(a) * 0.9, 0.17, Math.sin(a) * 0.9],
          ],
          0.024,
          6,
        ),
        wood,
      );
  }
  m.solid(
    tube(
      [
        [1.15, 0.03, -0.3],
        [1.5, 0.05, 0.45],
      ],
      0.025,
      7,
    ),
    wood,
  );
  m.detail(
    tube(
      [
        [0.95, 0.02, 0.75],
        [1.22, 0.03, 0.9],
      ],
      0.016,
      7,
    ),
    POLE,
  );
  m.detail(box(0.16, 0.08, 0.07, { bevel: 0.01 }), { layer: 'log', tint: 0x9a7a58 }, 0.95, 0, 0.75, 0.5);
  m.detail(box(0.3, 0.006, 0.05, { bevel: 0.002 }), STYLES.iron, 1.3, 0, 0.1, 0.9);
  m.collideCircle(0, 0, 0.95);
}

export function buildYard(site, kit) {
  const k = kit('yard', 0, 0, 0);
  for (const [x, z] of STANDS) {
    lanternStand(k, x, 0, z, { size: 1.9, light: 17 });
    site.lamps.at(-1).pierced = true;
  }
  well(k, WELL);
  RUGS.forEach((plan, i) => supper(k, plan, i));
  packs(k, -10.8, -194.4, 0.1, 13);
  packs(k, 18.2, -206.6, 1.4, 10);
  packs(k, -19.6, -210.5, 1.5, 11);
  packs(k, 19.4, -219.6, 1.7, 8);
  packs(k, -6.4, -211.4, 0.5, 12);
  cart(k, 17.6, 0, -193.6, -1.75, {
    load: (m, y) => {
      for (let i = 0; i < 5; i++) pack(m, ((i % 2) - 0.5) * 0.56, y + (i > 3 ? 0.4 : 0), -0.7 + (i >> 1) * 0.95, { turn: Math.PI / 2 });
    },
  });
  fodder(k, -13.4, -199.4, 0.8);
  fodder(k, 14.6, -213.4, 0.75);
  fodder(k, -18.9, -217.2, 0.6);

  kitchen(k, KITCHEN);
  carpetCorner(k, CARPETS);
  music(k, MUSIC);
  chess(k, CHESS);
  sleepers(k);
  saddleRack(k, -16.6, -193.2);
  wheelwright(k, 14.2, -195.4);
  for (const [dx, dz] of [...STORY.listeners, STORY.free]) {
    rug(k, STORY.x + dx, 0, STORY.z + dz, { w: 0.85, d: 0.85, turn: dx, layer: dx > 0 ? 'carpetA' : 'carpetB' });
  }

  const line = [
    [-20.9, 1.95, -222.4],
    [-16.9, 1.95, -227.4],
  ];
  for (const [x, y, z] of line)
    k.solid(
      tube(
        [
          [x, -0.05, z],
          [x, y + 0.06, z],
        ],
        0.032,
        8,
      ),
      POLE,
    );
  rope(k, ...line, { sag: 0.13, fine: false });
  for (const t of [0.22, 0.5, 0.76]) {
    const at = (axis) => line[0][axis] + (line[1][axis] - line[0][axis]) * t;
    drape(k, at(0), 1.93 - 0.52 * t * (1 - t), at(2), { w: 0.7, h: 0.8 + t * 0.4, folds: 3, deep: 0.035, turn: 0.9 });
  }
  carpet(k, 21.6, 6.05, -210.5, { w: 1.5, h: 2.3, which: 'carpetA', turn: -Math.PI / 2 });
  bolster(k, -13.6, 0, -220.9, { len: 0.8 });
  garland(k, 9.75, 3.0, -190.9, { h: 0.8, what: 'garlic' });
}
