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

export function lantern(k, x, y, z, { size = 1, kind = k.rnd.int(0, 1), rope = 0.5, lit = true } = {}) {
  const m = k.within(x, y, z, k.rnd.next() * 6, size),
    sway = rope ? 0.16 : 0.004,
    brass = { layer: 'hammered', tint: 0xd8a860, metal: 1, rough: 1.1, glow: 0.008, sway };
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
  if (kind === 0) {
    // pierced brass
    m.detail(
      lathe(
        [
          [0.05, 0],
          [0.13, 0.05],
          [0.16, 0.13],
          [0.13, 0.21],
          [0.06, 0.26],
        ],
        18,
      ),
      { layer: 'lattice', tint: 0xffe0a0, metal: 0.7, rough: 0.8, glow: lit ? 1 : 0, sway },
    );
    m.detail(
      lathe(
        [
          [0, -0.06],
          [0.02, -0.04],
          [0.055, 0],
          [0.04, 0.01],
        ],
        12,
      ),
      brass,
    );
    m.detail(
      lathe(
        [
          [0.075, 0.25],
          [0.07, 0.27],
          [0.03, 0.31],
          [0.012, 0.35],
          [0, 0.36],
        ],
        14,
      ),
      brass,
    );
  } else {
    // glass mosque lamp on three chains
    m.detail(
      lathe(
        [
          [0, 0],
          [0.05, 0],
          [0.04, 0.03],
          [0.1, 0.08],
          [0.115, 0.14],
          [0.07, 0.2],
          [0.13, 0.3],
          [0.125, 0.3],
          [0.062, 0.2],
          [0, 0.19],
        ],
        18,
      ),
      { layer: 'clay', tint: k.rnd.pick([0xd8741c, 0xe0a040, 0x3f9f98]), rough: 0.15, glow: lit ? 0.06 : 0, sway },
    );
    m.detail(
      lathe(
        [
          [0.062, 0.195],
          [0.076, 0.2],
          [0.062, 0.206],
        ],
        18,
      ),
      { layer: 'clay', tint: 0x2050a0, rough: 0.2, sway },
    );
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094;
      m.detail(
        tube(
          [
            [Math.sin(a) * 0.11, 0.16, Math.cos(a) * 0.11],
            [Math.sin(a) * 0.05, 0.36, Math.cos(a) * 0.05],
            [0, 0.46, 0],
          ],
          0.0035,
          3,
        ),
        brass,
      );
    }
  }
}

/** Large pierced-brass lantern on a low brick stand with a stone cap. The light sits inside, a little above the brass. */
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
  m.lamp(0, 0.88 + 0.5 * size, 0, { intensity: light, range: 10, color: 0xffa858 });
  m.collideBox(0, 0, 0.74, 0.74);
}
