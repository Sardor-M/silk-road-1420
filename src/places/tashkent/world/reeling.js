import { ball, lathe, pole, rod } from '../../../world/bazaar/kit/shapes.js';
import { plank } from '../../../world/bazaar/kit/joinery.js';
import * as P from '../../../world/bazaar/goods/pieces.js';
import { HALL } from './silkhall.js';

/** Axle of the reel, the basin with the cocoons, and the tray from which one may be taken. */
export const REEL = { x: 1.55, y: 0.98, z: -6.75, r: 0.52 };
export const BASIN = { x: 0.15, z: -6.7 };
export const TRAY = { x: -0.72, y: 0.64, z: -6.1 };
const COCOON = [0xf8f0dc, 0xf4e4b8, 0xfff8ea, 0xf0d898];

/** A mud hearth with the basin of hot water, and the frame that carries the reel. */
export function buildReeling(k) {
  const { x, z } = BASIN,
    { floor } = HALL,
    r = k.rnd,
    wood = { layer: 'log', tint: 0xb89a78 };
  const hearth = k.within(x, floor, z);
  hearth.solid(
    lathe(
      [
        [0.42, -0.05],
        [0.42, 0.25],
        [0.36, 0.4],
        [0.27, 0.41],
        [0.26, 0.3],
      ],
      22,
      { wobble: 0.03 },
    ),
    { layer: 'mud', tint: 0xe8d4bc, warp: 0.03 },
  );
  hearth.solid(ball(0.13, 0.11, 10, 6), { layer: 'clay', tint: 0x15100c, rough: 1.7 }, 0, 0.04, 0.395, 0, [1.1, 1, 0.3]);
  hearth.mark('soot', 0, 0.24, 0.43, { size: 0.36 });
  P.cauldron(hearth, 0, 0.3, 0, { r: 0.3, h: 0.55, style: { layer: 'hammered', tint: 0xb87a4c, metal: 1, rough: 1.3 } });
  hearth.solid(
    lathe(
      [
        [0.27, 0],
        [0, 0.001],
      ],
      22,
    ),
    { layer: 'clay', tint: 0x9a9478, rough: 0.12 },
    0,
    0.44,
    0,
  );
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4,
      q = 0.22 * Math.sqrt((i + 0.5) / 24);
    cocoon(hearth, Math.cos(a) * q, 0.442, Math.sin(a) * q, r.pick(COCOON));
  }
  hearth.collideCircle(0, 0, 0.42);
  // three threads run from the basin through an eye to the reel
  const frame = k.within(REEL.x, 0, REEL.z);
  for (const s of [-1, 1]) {
    for (const q of [-1, 1]) frame.solid(rod([q * 0.3, floor, s * 0.34], [0, REEL.y, s * 0.3], 0.03, 7), wood);
    frame.solid(rod([-0.34, floor + 0.05, s * 0.35], [0.34, floor + 0.05, s * 0.35], 0.026, 6), wood);
  }
  frame.solid(rod([-0.75, floor, 0], [-0.75, 1.2, 0], 0.022, 6), wood);
  frame.solid(rod([-0.75, 1.18, -0.2], [-0.75, 1.18, 0.2], 0.016, 6), wood);
  for (const q of [-0.1, 0, 0.1]) {
    k.detail(rod([x + 0.08, floor + 0.45, z + q * 0.6], [REEL.x - 0.75, 1.2, REEL.z + q], 0.0011, 3), {
      layer: 'cloth',
      tint: 0xfff8e4,
    });
    k.detail(rod([REEL.x - 0.75, 1.2, REEL.z + q], [REEL.x - 0.1, REEL.y + REEL.r, REEL.z + q], 0.0011, 3), {
      layer: 'cloth',
      tint: 0xfff8e4,
    });
  }
  frame.collideBox(0, 0, 1.0, 0.8);

  const low = k.within(TRAY.x, floor, TRAY.z, 0.1);
  for (const a of [-1, 1]) for (const b of [-1, 1]) low.solid(pole(0.026, 0.022, 0.4, 6), wood, a * 0.28, 0, b * 0.2);
  plank(low, 0.72, 0.03, 0.54, 0, 0.39, 0, { tint: 0xc8a888 });
  low.detail(
    lathe(
      [
        [0, 0],
        [0.24, 0.002],
        [0.265, 0.035],
        [0.25, 0.036],
        [0.235, 0.012],
        [0, 0.01],
      ],
      26,
    ),
    { layer: 'wicker', tint: 0xf0dcb8 },
    0,
    0.42,
    0,
  );
  for (let i = 0; i < 95; i++) {
    const a = i * 2.4,
      q = 0.21 * Math.sqrt((i + 0.5) / 95);
    cocoon(low, Math.cos(a) * q, 0.432 + (i < 34 ? 0.014 : 0), Math.sin(a) * q, r.pick(COCOON));
  }
  low.collideBox(0, 0, 0.72, 0.54);
  const sack = k.within(TRAY.x - 0.62, floor, TRAY.z - 0.62);
  P.basket(sack, 0, 0, 0, { r: 0.27, h: 0.36 });
  sack.detail(
    lathe(
      [
        [0.27, 0],
        [0.2, 0.08],
        [0, 0.12],
      ],
      18,
    ),
    { layer: 'lumpy', tint: 0xf0e4c4 },
    0,
    0.3,
    0,
  );
  for (let i = 0; i < 90; i++) {
    const a = i * 2.4,
      t = Math.sqrt((i + 0.5) / 90);
    cocoon(sack, Math.cos(a) * t * 0.27, 0.42 - t * t * 0.1, Math.sin(a) * t * 0.27, r.pick(COCOON));
  }
  sack.collideCircle(0, 0, 0.3);
}
function cocoon(k, x, y, z, tint) {
  const r = k.rnd;
  k.detail(ball(0.0105, 0.016, 7, 5), { layer: 'cloth', tint }, x, y, z, [1.35 + r.around(0, 0.3), r.next() * 6, 0], r.range(0.9, 1.15));
}

/** The reel itself, turning on the axle at its middle: six arms, the bars that carry the thread, a crank. */
export function reel(k) {
  const { r } = REEL,
    wood = { layer: 'log', tint: 0xc8a884 },
    wide = 0.24;
  k.solid(rod([0, 0, -0.42], [0, 0, 0.52], 0.02, 8), wood);
  for (const s of [-1, 1])
    k.solid(
      lathe(
        [
          [0, -0.03],
          [0.075, -0.026],
          [0.085, 0],
          [0.075, 0.026],
          [0, 0.03],
        ],
        14,
      ),
      wood,
      0,
      0,
      s * (wide - 0.03),
      [Math.PI / 2, 0, 0],
    );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2,
      x = Math.cos(a) * r,
      y = Math.sin(a) * r;
    for (const s of [-1, 1]) k.solid(rod([0, 0, s * (wide - 0.03)], [x, y, s * (wide - 0.03)], 0.014, 6), wood);
    k.solid(rod([x, y, -wide], [x, y, wide], 0.016, 6), wood);
    const b = ((i + 1) / 6) * Math.PI * 2;
    for (const q of [-0.1, 0, 0.1])
      for (let t = -4; t <= 4; t++)
        k.solid(
          rod([x * 1.034, y * 1.034, q + t * 0.0065], [Math.cos(b) * r * 1.034, Math.sin(b) * r * 1.034, q + t * 0.0065], 0.0036, 4),
          {
            layer: 'cloth',
            tint: t % 2 ? 0xfff2cc : 0xf4e2b0,
            rough: 0.6,
          },
        );
  }
  k.solid(rod([0, 0, 0.5], [0.17, 0, 0.52], 0.013, 6), wood);
  k.solid(rod([0.17, 0, 0.5], [0.17, 0, 0.64], 0.016, 7), wood);
}
