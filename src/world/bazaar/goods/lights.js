import { box, lathe, pole, tube } from '../kit/shapes.js';
import { candleStand } from './metalware.js';

export function candlestick(k, x, y, z, { h = 0.3, style, lit = false } = {}) {
  candleStand(k, x, y, z, { h, style });
  if (!lit) return;
  k.detail(pole(0.012, 0.012, 0.09, 7, 0), { layer: 'clay', tint: 0xf0e0b8 }, x, y + h, z);
  flame(k, x, y + h + 0.085, z);
}

function flame(k, x, y, z, size = 1) {
  k.detail(
    lathe(
      [
        [0, 0],
        [0.011, 0.012],
        [0.014, 0.026],
        [0.008, 0.05],
        [0, 0.075],
      ],
      7,
    ),
    { layer: 'clay', tint: 0xffb45a, glow: 1, sway: (px, py) => py * 1.4 },
    x,
    y,
    z,
    0,
    size,
  );
}

/** Oil lamp in a clay saucer. */
export function oilLamp(k, x, y, z) {
  k.detail(
    lathe(
      [
        [0, 0],
        [0.035, 0],
        [0.055, 0.02],
        [0.062, 0.034],
        [0.052, 0.03],
        [0, 0.018],
      ],
      12,
    ),
    { layer: 'clay', tint: 0x2f8f92, rough: 0.35 },
    x,
    y,
    z,
  );
  flame(k, x + 0.045, y + 0.024, z);
}

/** Folding lantern (fanus): waxed cloth on hoops between a brass tray and a brass lid. `kind` 0 is tall, 1 is short and wide. */
export function lantern(k, x, y, z, { size = 1, kind = k.rnd.int(0, 1), rope = 0.5, lit = true } = {}) {
  const m = k.within(x, y, z, k.rnd.next() * 6, size),
    sway = rope ? 0.16 : 0.004,
    brass = { layer: 'hammered', tint: 0xc89a58, metal: 1, rough: 1.2, glow: 0.008, sway },
    hoop = { layer: 'log', tint: 0x8a6a48, sway };
  if (rope)
    m.detail(
      tube(
        [
          [0, 0.34, 0],
          [0, 0.34 + rope / size, 0],
        ],
        0.006,
        4,
      ),
      { layer: 'sack', tint: 0xa08060, sway: (px, py) => Math.max(0, 1 - (py - 0.34) / (rope / size)) * sway },
    );
  const r = kind ? 0.112 : 0.086,
    top = kind ? 0.2 : 0.25,
    folds = kind ? 4 : 6,
    side = [];
  for (let i = 0; i <= folds * 2; i++) side.push([r - (i % 2 ? 0.006 : 0), 0.02 + ((top - 0.02) * i) / (folds * 2)]);
  m.detail(lathe(side, 20), { layer: 'cloth', tint: 0xf2c888, rough: 1, glow: lit ? 0.14 : 0, sway });
  for (let i = 0; i <= folds; i += 2) {
    const h = side[i * 2][1];
    m.detail(
      lathe(
        [
          [r, h - 0.003],
          [r + 0.004, h],
          [r, h + 0.003],
        ],
        20,
      ),
      hoop,
    );
  }
  m.detail(
    lathe(
      [
        [0, -0.012],
        [r + 0.004, -0.012],
        [r + 0.012, 0],
        [r + 0.006, 0.022],
        [r - 0.004, 0.022],
      ],
      20,
    ),
    brass,
  );
  m.detail(
    lathe(
      [
        [r - 0.004, top - 0.002],
        [r + 0.008, top],
        [r + 0.006, top + 0.014],
        [r * 0.62, top + 0.036],
        [r * 0.3, top + 0.046],
        [0.014, 0.33],
        [0, 0.345],
      ],
      20,
    ),
    brass,
  );
}

/** Large lantern on a low brick stand with a stone cap. The light sits inside, a little above the tray. */
export function lanternStand(k, x, y, z, { size = 2, light = 14 } = {}) {
  const m = k.within(x, y, z),
    brass = { layer: 'hammered', tint: 0xd8a860, metal: 1, rough: 1.1, glow: 0.008 };
  m.tile('brick_plain', box(0.72, 0.14, 0.72, { bevel: 0.015 }));
  m.tile('brick_plain', box(0.56, 0.64, 0.56, { bevel: 0.015 }), 0, 0.14, 0);
  m.solid(box(0.68, 0.1, 0.68, { bevel: 0.025 }), { layer: 'ground', tint: 0xf0e8dc }, 0, 0.78, 0);
  m.detail(
    lathe(
      [
        [0.075, 0],
        [0.085, 0.012],
        [0.05, 0.03],
        [0.05, 0.05],
      ],
      18,
    ),
    brass,
    0,
    0.88,
    0,
    0,
    size,
  );
  lantern(m, 0, 0.88 + 0.045 * size, 0, { size, kind: 0, rope: 0 });
  m.lamp(0, 0.88 + 0.5 * size, 0, { intensity: light, range: 10, color: 0xffbe88 });
  m.collideBox(0, 0, 0.74, 0.74);
}
