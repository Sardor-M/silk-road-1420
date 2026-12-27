import {
  basket,
  bowl,
  bread,
  carpetRoll,
  cups,
  drape,
  ewer,
  jar,
  melon,
  oilLamp,
  saddle,
  sack,
  tray,
} from '../../../../world/bazaar/goods/pieces.js';
import { cart } from '../../../../world/bazaar/square/carts.js';
import { FORECOURT, HALT, MERCHANTS, ROADSIDE_WELL, TENTS } from '../camps.js';
import { bolster, quiltPile, rope, rug, sleeper } from './bedding.js';
import { firewood, hearth } from './hearth.js';
import { fodder, packs, waterSkin, well } from './loads.js';
import { block, box, mudBox, sheet, tube } from './parts.js';
import { pack } from './pack.js';
import { canopy, ridgeTent, yurt } from './tents.js';
import { waymarks } from './waymarks.js';
import { yurtRoom } from './home.js';
import { FLAME } from './lamps.js';

const POLE = { layer: 'log', tint: 0xd8bf9e };

/** Two drivers and their animals, a stone's throw from where the ride begins. */
function halt(k) {
  hearth(k, HALT.hearth.x, HALT.hearth.z, { pot: 'cauldron', light: 15 });
  packs(k, HALT.packs.x, HALT.packs.z, HALT.packs.turn, 13);
  rug(k, 9.7, 0, -14.5, { w: 1.2, d: 1.7, turn: 0.5, layer: 'carpetB' });
  rug(k, 6.9, 0, -14.9, { w: 1.1, d: 1.5, turn: -0.8 });
  sleeper(k, 12.6, 0, -13.6, { turn: 0.5 });
  saddle(k, 5.9, 0.2, -12.7, { turn: 0.7 });
  k.solid(box(0.5, 0.2, 0.34), { layer: 'planks' }, 5.9, 0, -12.7, 0.7);
  rug(k, 6.95, 0, -12.1, { w: 0.7, d: 0.6, turn: 0.3, layer: 'carpetB' });
  firewood(k, 10.6, -11.7, { turn: 0.7 });
  waterSkin(k, 5.6, -14.9);
  bowl(k, 9.05, 0.02, -13.3, { r: 0.1, h: 0.055 });
  bowl(k, 7.35, 0.02, -14.25, { r: 0.1, h: 0.055, what: 'salt' });
  bread(k, 7.55, 0.03, -14.6, { r: 0.13 });
  bread(k, 7.6, 0.07, -14.58, { r: 0.12, turn: 1 });
  sack(k, 10.9, 0, -15.0, { r: 0.21, h: 0.36, what: 'ginger' });
  fodder(k, 13.3, -17.3, 0.6);
}

/** Stakes and ropes around the sheep; brushwood is planted along them by ../growth.js. */
function sheepfold(k, { x, z, r }) {
  const n = 18,
    stake = (i) => [x + Math.sin((i / n) * Math.PI * 2) * r, z + Math.cos((i / n) * Math.PI * 2) * r];
  for (let i = 0; i < n; i++) {
    const [ax, az] = stake(i),
      [bx, bz] = stake(i + 1),
      tall = k.rnd.range(0.95, 1.2),
      lean = k.rnd.around(0, 0.06);
    k.solid(
      tube(
        [
          [ax, -0.05, az],
          [ax + lean, tall, az - lean],
        ],
        0.028,
        7,
      ),
      POLE,
    );
    if (i === 4) continue;
    for (const y of [0.42, 0.8]) rope(k, [ax, y, az], [bx, y, bz], { sag: 0.05, r: 0.01, fine: false });
    k.collideCircle((ax + bx) / 2, (az + bz) / 2, 0.75);
  }
}

function washing(k, [[ax, az], [bx, bz]]) {
  for (const [px, pz] of [
    [ax, az],
    [bx, bz],
  ])
    k.solid(
      tube(
        [
          [px, -0.05, pz],
          [px, 1.95, pz],
        ],
        0.03,
        8,
      ),
      POLE,
    );
  rope(k, [ax, 1.9, az], [bx, 1.9, bz], { sag: 0.12, r: 0.008, fine: false });
  const turn = Math.atan2(-(bz - az), bx - ax);
  for (const [t, w, h] of [
    [0.2, 0.75, 0.95],
    [0.46, 0.5, 0.7],
    [0.76, 0.9, 1.1],
  ]) {
    drape(k, ax + (bx - ax) * t, 1.88 - 0.12 * 4 * t * (1 - t), az + (bz - az) * t, { w, h, folds: 3, deep: 0.03, turn });
  }
}

function tents(k) {
  const { yurt: home, ridge, hearth: fire, fold } = TENTS;
  yurtRoom(yurt(k, home.x, home.z, home));
  for (const plan of ridge) {
    const m = ridgeTent(k, plan.x, plan.z, plan);
    rug(m, 0, 0, -0.1, { w: 1.9, d: 2.4, layer: 'carpetB' });
    bolster(m, -0.7, 0.03, -1.1);
    quiltPile(m, 0.6, 0.02, -1.15, { count: 3, w: 0.8 });
    oilLamp(m, 0.35, 0.03, -0.5);
  }
  hearth(k, fire.x, fire.z, { light: 16, range: 15 });
  for (const [x, z, turn] of [
    [-20.2, -65.2, 0.9],
    [-22.2, -62.6, 1.7],
    [-23.1, -65.4, 0.3],
  ])
    rug(k, x, 0, z, { w: 1.1, d: 1.6, turn, layer: 'carpetB' });
  sheepfold(k, fold);
  washing(k, TENTS.washing);
  firewood(k, -24.6, -67.3, { n: 25, turn: 1.4 });
  cart(k, -33.4, 0, -72.6, 0.6, {
    load: (m, y) => {
      for (let i = 0; i < 4; i++) sack(m, ((i % 2) - 0.5) * 0.55, y, -0.7 + (i >> 1) * 0.6, { r: 0.23, h: 0.4, what: 'coriander' });
    },
  });
  waterSkin(k, -24.2, -59.6);
  jar(k, -25.1, 0, -63.2, { h: 0.6, kind: 0 });
  basket(k, -20.6, 0, -66.6, { r: 0.24, h: 0.2, what: 'walnut' });
  bowl(k, -21.0, 0.02, -65.3, { r: 0.12, h: 0.06, what: 'salt' });
  for (let i = 0; i < 4; i++) bread(k, -22.5, 0.03 + i * 0.042, -62.9, { r: 0.14, turn: i });
  fodder(k, -36.4, -60.4, 0.55);
}

function merchants(k) {
  const { canopy: tent, hearth: fire, ridge } = MERCHANTS,
    m = canopy(k, tent.x, tent.z, tent);
  rug(m, -1.1, 0, 0, { w: 2.0, d: 2.9 });
  rug(m, 1.15, 0, 0, { w: 2.0, d: 2.9, layer: 'carpetB' });
  for (const [x, turn] of [
    [-1.7, 0.1],
    [1.75, -0.1],
  ])
    bolster(m, x, 0.03, -1.0, { turn, len: 0.85, r: 0.13 });
  m.solid(box(0.9, 0.26, 0.5, { bevel: 0.015 }), { layer: 'carved', tint: 0xd8b088 }, 0, 0.02, -0.15);
  oilLamp(m, 0.3, 0.28, -0.1);
  m.lamp(0.3, 0.75, 0.05, { color: FLAME, intensity: 13, range: 11, flicker: 0.16 });
  for (let i = 0; i < 4; i++)
    carpetRoll(m, -1.9 + i * 0.32, 0.03, -1.35 + (i % 2) * 0.05, { len: 1.4, r: 0.11, turn: Math.PI / 2 + 0.04 * i });
  tray(m, -0.9, 0.03, 0.75, { r: 0.24 });
  cups(m, -0.85, 0.045, 0.78, 3);
  ewer(m, -1.3, 0.03, 0.6, { h: 0.3 });
  melon(m, 1.0, 0.03, 0.8, { r: 0.11 });

  hearth(k, fire.x, fire.z, { light: 16, range: 15 });
  for (const [x, z, turn] of [
    [8.4, -109.0, 0.6],
    [11.2, -108.2, -1.2],
    [9.9, -105.9, 1.5],
  ])
    rug(k, x, 0, z, { w: 1.1, d: 1.6, turn, layer: 'carpetB' });
  for (const [x, z, turn, n] of MERCHANTS.packs) packs(k, x, z, turn, n);
  const inside = ridgeTent(k, ridge.x, ridge.z, { ...ridge, tint: 0xd8c0a0 });
  sleeper(inside, -0.65, 0, 0, { turn: Math.PI });
  sleeper(inside, 0.6, 0, -0.1, { turn: Math.PI, boots: false });
  cart(k, 14.4, 0, -100.6, 2.3, {
    load: (c, y) => {
      for (let i = 0; i < 5; i++) pack(c, ((i % 2) - 0.5) * 0.56, y + (i > 3 ? 0.4 : 0), -0.7 + (i >> 1) * 0.95, { turn: Math.PI / 2 });
    },
  });
  fodder(k, 21.8, -111.2, 0.7);
  fodder(k, 21.0, -115.2, 0.6);
  firewood(k, 7.4, -106.4, { turn: 0.4 });
  waterSkin(k, 12.4, -110.6);
}

/** What gathers before a gate that closes at night: a seller, waiting animals, a pen, fodder, brushwood. */
function forecourt(k) {
  const { seller, fold, shed, hearth: fire } = FORECOURT;
  rug(k, seller.x, 0, seller.z, { w: 1.7, d: 1.3, layer: 'carpetB' });
  for (let i = 0; i < 9; i++) {
    const row = i < 5 ? 0 : 1;
    melon(k, seller.x + 1.15 + (i % 5) * 0.27 + row * 0.13, row * 0.2, seller.z + 0.3 + (i % 2) * 0.03, { r: 0.115 });
  }
  basket(k, seller.x - 0.4, 0.02, seller.z + 0.85, { r: 0.22, h: 0.14, what: 'raisin' });
  basket(k, seller.x + 0.35, 0.02, seller.z + 0.95, { r: 0.2, h: 0.14, what: 'apricot' });
  oilLamp(k, seller.x + 0.8, 0.02, seller.z + 0.85);
  k.lamp(seller.x + 0.8, 0.5, seller.z + 0.95, { color: FLAME, intensity: 6, range: 8, flicker: 0.2 });
  k.collideBox(seller.x + 0.6, seller.z + 0.5, 3.0, 1.3);

  hearth(k, fire.x, fire.z, { pot: 'ewer', light: 11, range: 12 });
  for (const [x, z, turn] of [
    [-11.0, -172.6, 0.2],
    [-9.6, -173.7, 1.5],
  ])
    rug(k, x, 0, z, { w: 1.0, d: 1.5, turn, layer: 'carpetB' });
  packs(k, -12.2, -175.6, 0.2, 8);
  saddle(k, -7.9, 0.02, -174.3, { turn: 0.5 });

  const wall = (w, h, d, x, z, turn = 0) => {
    k.solid(mudBox(w, h, d, 0.5, false), { layer: 'mud', care: 0.25, warp: 0.09, tint: 0xf0e0c8, shift: [x, z] }, x, 0, z, turn);
    k.collideBox(x, z, turn ? d : w, turn ? w : d);
  };
  const wide = fold.x1 - fold.x0,
    deep = fold.z1 - fold.z0,
    mid = (fold.x0 + fold.x1) / 2;
  wall(wide * 0.36, 1.05, 0.42, fold.x0 + wide * 0.18, fold.z1);
  wall(wide * 0.5, 0.98, 0.42, fold.x1 - wide * 0.25, fold.z1);
  wall(deep, 1.02, 0.42, fold.x0, (fold.z0 + fold.z1) / 2, Math.PI / 2);
  wall(deep, 0.94, 0.42, fold.x1, (fold.z0 + fold.z1) / 2, Math.PI / 2);
  leanTo(k, mid, fold.z0, wide - 0.6, 2.6);
  fodder(k, mid - 3, fold.z0 + 1.6, 0.6);

  leanTo(k, (shed.x0 + shed.x1) / 2, shed.z, shed.x1 - shed.x0, shed.deep);
  for (let i = 0; i < 3; i++) fodder(k, shed.x0 + 1.6 + i * 1.7, shed.z + 1.3 + (i % 2) * 0.4, 0.95);
  firewood(k, shed.x0 + 7.2, shed.z + 1.5, { n: 36, long: 1.3, turn: 0.1 });
  firewood(k, shed.x0 + 8.3, shed.z + 1.7, { n: 25, long: 1.2, turn: -0.1 });
  sleeper(k, shed.x1 - 3.1, 0, shed.z + 1.6, { turn: 0.06 });
  sleeper(k, shed.x1 - 1.8, 0, shed.z + 1.7, { turn: -0.05 });
  cart(k, shed.x0 + 3.5, 0, shed.z + 6.6, -1.1);
}

/** Reed roof on crooked poles against the wall of the inn. The frame's wall side is -z. */
function leanTo(k, x, z, w, d) {
  const n = Math.max(2, Math.round(w / 2.7)),
    high = 2.75,
    low = 2.1;
  const reeds = (u, v) => [
    x + (u - 0.5) * w,
    high - (high - low) * v + 0.05 * Math.sin(u * 31) * v - 0.05 * Math.sin(u * n * Math.PI) ** 2,
    z + v * (d + 0.35),
  ];
  k.cloth(sheet(reeds, 40, 6, w, d), { layer: 'mat', tint: 0xd8c49c });
  for (let i = 0; i <= n; i++) {
    const px = x + (i / n - 0.5) * (w - 0.3),
      crook = k.rnd.around(0, 0.07);
    k.solid(
      tube(
        [
          [px, -0.05, z + d],
          [px + crook, 1.1, z + d + crook],
          [px, low + 0.02, z + d],
        ],
        0.055,
        8,
      ),
      POLE,
    );
    k.solid(
      tube(
        [
          [px, high - 0.06, z],
          [px, low - 0.04, z + d + 0.3],
        ],
        0.042,
        7,
      ),
      POLE,
    );
    k.collideCircle(px, z + d, 0.09);
  }
  k.solid(
    tube(
      [
        [x - w / 2, low + 0.02, z + d],
        [x + w / 2, low + 0.04, z + d],
      ],
      0.045,
      7,
    ),
    POLE,
  );
}

export function buildCamps(site, kit) {
  const at = (name) => kit(name, 0, 0, 0, name);
  halt(at('halt'));
  waymarks(at('halt'));
  tents(at('tents'));
  merchants(at('merchants'));
  const wellside = at('wellside');
  well(wellside, { ...ROADSIDE_WELL, trough: [2.6, 2.4] });
  jar(wellside, ROADSIDE_WELL.x + 1.1, 0, ROADSIDE_WELL.z + 1.7, { h: 0.5, kind: 0 });
  block(wellside, 'brick_plain', 1.4, 0.42, 0.6, ROADSIDE_WELL.x - 2.6, 0, ROADSIDE_WELL.z - 1.4);
  forecourt(at('forecourt'));
}
