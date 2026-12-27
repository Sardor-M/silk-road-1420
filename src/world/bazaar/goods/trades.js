import { archFill, box, heap, lathe, panel, pole, tube } from '../kit/shapes.js';
import { log } from '../kit/joinery.js';
import * as P from './pieces.js';
import { FLOOR } from '../plan.js';

/**
 * One function per trade. Each fills a "stage", the same for street shops and square stalls:
 *   w      width to use
 *   deck   main surface   { y, z0, z1 }     low  front step  { y, z0, z1 }
 *   back   rear wall      { z, y0, y1 }     bar  rail for hanging goods { y, z }
 */
const row = (w, n, fn) => {
  for (let i = 0; i < n; i++) fn(n > 1 ? (i / (n - 1) - 0.5) * w : 0, i);
};
const mid = (s, t = 0.5) => s.z0 + (s.z1 - s.z0) * t;
const PLANK = { layer: 'planks', tint: 0xe8d0b0 };

/** Runs fn for the rear wall and for the side wall that faces the rider. fn gets a kit and a stage for that wall. */
function walls(k, S, fn) {
  if (S.back) fn(k, S);
  if (S.side) fn(S.side, { w: 2.35, back: { ...S.back, z: 0.0 } });
}
/** Shelves on a wall; calls put(x, y, z) along each one. */
function shelves(k, S, ys, step, put) {
  for (const h of ys) {
    k.detail(box(S.w, 0.035, 0.3, { bevel: 0.006 }), { ...PLANK, shift: [k.rnd.next(), k.rnd.next()] }, 0, h - 0.035, S.back.z + 0.16);
    for (const s of [-1, 1]) k.detail(box(0.04, 0.16, 0.22), PLANK, s * S.w * 0.4, h - 0.19, S.back.z + 0.12);
    for (let x = -S.w / 2 + step * 0.6; x < S.w / 2 - step * 0.4; x += step * k.rnd.range(0.9, 1.15)) put(x, h, S.back.z + 0.17);
  }
}
/** A stepped stand so that every bowl can be seen from the saddle. */
function steps(k, S, n = 3, rise = 0.13) {
  const d = (S.deck.z1 - S.deck.z0) / n,
    out = [];
  for (let i = 0; i < n; i++) {
    const z = S.deck.z1 - d * (i + 0.5),
      y = S.deck.y + i * rise;
    if (i) {
      k.detail(box(S.w - 0.05, i * rise, d * 0.98, { bevel: 0.008 }), { ...PLANK, tint: 0xd8bc98, shift: [i * 0.3, 0.1] }, 0, S.deck.y, z);
    }
    out.push({ y, z, d });
  }
  return out;
}

export const TRADES = {
  spice(k, S) {
    const names = [
      'turmeric',
      'sumac',
      'cumin',
      'saffron',
      'coriander',
      'cinnamon',
      'pepper',
      'ginger',
      'madder',
      'henna',
      'indigo',
      'rose',
      'salt',
    ];
    let n = k.rnd.int(0, 12);
    const next = () => names[n++ % names.length];
    row(S.w - 0.5, 6, (x) =>
      P.sack(k, x + k.rnd.around(0, 0.02), S.low.y, mid(S.low), {
        r: k.rnd.range(0.235, 0.27),
        h: k.rnd.range(0.36, 0.44),
        what: next(),
      }),
    );
    for (const s of steps(k, S)) {
      row(S.w - 0.4, 8, (x) =>
        P.bowl(k, x + k.rnd.around(0, 0.01), s.y, s.z, { r: 0.165, h: 0.08, what: next(), peak: k.rnd.range(0.7, 0.95) }),
      );
    }
    walls(k, S, (k, S) =>
      shelves(k, S, [S.back.y0 + 0.55, S.back.y0 + 1.0, S.back.y0 + 1.45], 0.25, (x, y, z) =>
        P.jar(k, x, y, z, { h: k.rnd.range(0.2, 0.3), kind: 1, style: k.rnd.pick(P.GLAZES) }),
      ),
    );
    row(S.w - 0.7, 6, (x, i) =>
      i % 2 ? P.herbs(k, x, S.bar.y, S.bar.z) : P.garland(k, x, S.bar.y, S.bar.z, { h: 0.5, what: i % 4 ? 'fig' : 'garlic' }),
    );
    scales(k, k.rnd.around(0, 0.8), S.bar.y, S.bar.z - 0.25);
  },
  fruit(k, S) {
    const names = ['apricot', 'almond', 'raisin', 'pistachio', 'goldraisin', 'walnut', 'fig', 'date', 'mulberry'];
    let n = k.rnd.int(0, 8);
    const next = () => names[n++ % names.length];
    row(S.w - 0.5, 5, (x) => P.basket(k, x, S.low.y, mid(S.low), { r: 0.235, h: 0.22, what: next(), dense: 0.8 }));
    for (const s of steps(k, S)) row(S.w - 0.45, 6, (x) => tray(k, x, s.y, s.z, next()));
    walls(k, S, (k, S) =>
      shelves(k, S, [S.back.y0 + 0.6, S.back.y0 + 1.15], 0.42, (x, y, z) =>
        k.rnd.chance(0.5)
          ? P.lidBasket(k, x, y, z, { r: 0.15, h: 0.3 })
          : P.basket(k, x, y, z, { r: 0.16, h: 0.16, what: next(), dense: 0.4 }),
      ),
    );
    row(S.w - 0.7, 5, (x, i) => P.garland(k, x, S.bar.y, S.bar.z, { h: k.rnd.range(0.4, 0.7), what: i % 2 ? 'fig' : 'apricot' }));
    scales(k, 0.5, S.bar.y, S.bar.z - 0.25);
  },
  melon(k, S) {
    const r = 0.125,
      pile = (x0, z0, y, across, deep) => {
        for (let l = 0; l < 3; l++) {
          for (let j = 0; j < deep - l; j++) {
            for (let i = 0; i < across - l; i++) {
              P.melon(k, x0 + (i - (across - l - 1) / 2) * r * 2.2, y + l * r * 1.6, z0 + (j - (deep - l - 1) / 2) * r * 2.5, {
                r: r * k.rnd.range(0.88, 1.08),
                long: k.rnd.pick([1.1, 1.4, 1.5]),
              });
            }
          }
        }
      };
    pile(-S.w * 0.2, mid(S.low, 0.45), S.low.y, 6, 2);
    pile(S.w * 0.24, mid(S.deck, 0.45), S.deck.y, 5, 3);
    // a cut one to show how sweet it is
    k.detail(
      lathe(
        [
          [0, 0],
          [0.07, 0.012],
          [0.125, 0.07],
          [0.135, 0.14],
        ],
        16,
        { uv: 'unit' },
      ),
      { layer: 'melon' },
      S.w * 0.36,
      S.low.y + 0.02,
      mid(S.low),
      [0.4, 0, 0.1],
    );
    k.detail(
      lathe(
        [
          [0.135, 0],
          [0.1, -0.004],
          [0.075, -0.02],
          [0.04, -0.045],
          [0, -0.05],
        ],
        16,
      ),
      { layer: 'clay', tint: 0xf2b060, rough: 0.35 },
      S.w * 0.36,
      S.low.y + 0.16,
      mid(S.low) + 0.055,
      [0.4, 0, 0.1],
    );
    for (const [x, w] of [
      [-S.w * 0.3, 0.8],
      [-S.w * 0.06, 0.5],
    ]) {
      k.detail(box(w, 0.16, 0.6, { bevel: 0.01 }), { layer: 'wicker' }, x, S.deck.y, mid(S.deck));
      for (let i = 0; i < w * 95; i++) {
        const u = k.rnd.around(0, 1),
          v = k.rnd.around(0, 1);
        P.pomegranate(k, x + u * w * 0.43, S.deck.y + 0.15 + (1 - Math.max(Math.abs(u), Math.abs(v))) * 0.15, mid(S.deck) + v * 0.25, {
          r: k.rnd.range(0.042, 0.055),
        });
      }
    }
    for (let i = 0; i < 3; i++) {
      P.pomegranate(k, -S.w * 0.3 + (i - 1) * 0.16, S.deck.y + 0.27, S.deck.z1 - 0.2 - (i % 2) * 0.08, { r: 0.055, cut: true });
    }
    walls(k, S, (k, S) => row(S.w - 0.8, 6, (x) => netted(k, x, S.back.y1 - 0.1, S.back.z + 0.25)));
    row(S.w - 1, 4, (x) => netted(k, x, S.bar.y, S.bar.z - 0.1));
  },
  bread(k, S) {
    for (const s of steps(k, S, 2, 0.16)) {
      row(S.w - 0.4, 9, (x) => {
        const n = k.rnd.int(2, 6);
        for (let i = 0; i < n; i++) {
          P.bread(k, x + k.rnd.around(0, 0.012), s.y + i * 0.036, s.z, { r: k.rnd.range(0.14, 0.16), turn: k.rnd.next() * 6 });
        }
      });
    }
    row(S.w - 0.5, 9, (x) => P.bread(k, x, S.deck.y + 0.36, S.deck.z0 + 0.06, { r: 0.155, tilt: 1.15, turn: k.rnd.around(0, 0.1) }));
    k.detail(box(S.w - 0.4, 0.34, 0.05), { layer: 'planks' }, 0, S.deck.y + 0.0, S.deck.z0 - 0.01);
    row(S.w - 0.9, 3, (x) => {
      P.basket(k, x, S.low.y, mid(S.low), { r: 0.28, h: 0.26 });
      for (let i = 0; i < 6; i++) {
        P.bread(k, x + k.rnd.around(0, 0.05), S.low.y + 0.18 + i * 0.03, mid(S.low) + k.rnd.around(0, 0.05), {
          r: 0.15,
          tilt: k.rnd.around(0, 0.3),
          turn: k.rnd.next() * 6,
        });
      }
    });
    if (S.side) {
      shelves(S.side, { w: 2.35, back: { z: 0 } }, [FLOOR + 0.8, FLOOR + 1.3], 0.36, (x, y, z) => {
        for (let i = 0; i < 4; i++) P.bread(S.side, x, y + i * 0.036, z, { r: 0.14, turn: k.rnd.next() * 6 });
      });
    }
    if (S.back) oven(k, S.w * 0.24, S.back.y0, S.back.z + 0.62);
  },
  cook(k, S) {
    const z = mid(S.deck, 0.4);
    k.solid(box(1.7, 0.42, 0.95, { bevel: 0.06 }), { layer: 'mud', tint: 0xe0c8b0 }, -0.5, S.deck.y, z);
    for (const x of [-0.95, -0.08]) {
      P.cauldron(k, x, S.deck.y + 0.26, z, { r: 0.36, style: { layer: 'hammered', tint: 0x6a5a50, metal: 0.8, rough: 1.7 } });
      k.detail(
        lathe(
          [
            [0.33, 0],
            [0.2, 0.03],
            [0, 0.04],
          ],
          16,
        ),
        { layer: 'lumpy', tint: x < -0.5 ? 0xd8a040 : 0x8a4a24, rough: 0.5 },
        x,
        S.deck.y + 0.42,
        z,
      );
      k.detail(
        archFill({ aw: 0.26, sill: 0, spring: 0.1, rise: 0.12 }),
        { layer: 'lumpy', tint: 0xff4a06, glow: 0.09 },
        x,
        S.deck.y + 0.05,
        z + 0.482,
      );
    }
    row(1.1, 4, (x) => P.cups(k, x + 1.15, S.deck.y, S.deck.z1 - 0.16, k.rnd.int(3, 6), k.rnd.pick(P.GLAZES)));
    for (let i = 0; i < 9; i++) {
      k.detail(
        tube(
          [
            [0.7 + i * 0.09, 0.1, -0.3],
            [0.7 + i * 0.09, 0.1, 0.25],
          ],
          0.004,
          3,
        ),
        { layer: 'hammered', metal: 1, tint: 0x908880 },
        0,
        S.deck.y,
        z,
      );
    }
    for (let i = 0; i < 9; i++) {
      for (let j = 0; j < 5; j++) {
        k.detail(
          box(0.035, 0.03, 0.045, { bevel: 0.01 }),
          { layer: 'lumpy', tint: j % 3 ? 0x7a4024 : 0xc8a060 },
          0.7 + i * 0.09,
          S.deck.y + 0.085,
          z - 0.2 + j * 0.07,
        );
      }
    }
    k.detail(box(0.92, 0.07, 0.5), { layer: 'lumpy', tint: 0xff4206, glow: 0.05 }, 1.06, S.deck.y, z);
    row(S.w - 1, 4, (x) => P.jar(k, x, S.low.y, mid(S.low), { h: k.rnd.range(0.4, 0.55), kind: k.rnd.int(0, 1) }));
    walls(k, S, (k, S) =>
      shelves(k, S, [S.back.y0 + 0.9, S.back.y0 + 1.35], 0.24, (x, y, z2) => P.cups(k, x, y, z2, k.rnd.int(2, 5), k.rnd.pick(P.GLAZES))),
    );
    P.garland(k, 1.3, S.bar.y, S.bar.z, { h: 0.7 });
    P.garland(k, 1.0, S.bar.y, S.bar.z, { h: 0.55, what: 'onion' });
  },
  silk(k, S) {
    row(S.w - 0.7, 4, (x) => {
      for (let j = 0; j < 2; j++) P.bolt(k, x, S.low.y + j * 0.13, mid(S.low, 0.3 + j * 0.12), { len: 0.72, turn: k.rnd.around(0, 0.06) });
      P.bolt(k, x, S.low.y, mid(S.low, 0.72), { len: 0.72 });
    });
    row(S.w - 0.5, 6, (x) => P.pileOfCloth(k, x, S.deck.y, mid(S.deck, 0.72), k.rnd.int(4, 8), { w: 0.46, d: 0.34 }));
    row(S.w - 0.8, 4, (x) => {
      for (const [dx, dy] of [
        [-0.07, 0],
        [0.07, 0],
        [0, 0.12],
      ]) {
        P.bolt(k, x + dx * 0.2, S.deck.y + dy, mid(S.deck, 0.2) + dx, { len: 0.78 });
      }
    });
    walls(k, S, (k, S) =>
      shelves(k, S, [S.back.y0 + 0.45, S.back.y0 + 0.95, S.back.y0 + 1.45], 0.5, (x, y, z) =>
        P.pileOfCloth(k, x, y, z, k.rnd.int(3, 6), { w: 0.44, d: 0.26 }),
      ),
    );
    const n = 5;
    row(S.w - 0.55, n, (x, i) => {
      if (i !== 2) P.drape(k, x, S.bar.y, S.bar.z + k.rnd.around(0, 0.04), { w: 0.5, h: k.rnd.range(0.7, 1.25), folds: 3 });
    });
  },
  carpet(k, S) {
    walls(k, S, (k, S) =>
      row(S.w - 1.3, S.w > 2.6 ? 2 : 1, (x, i) =>
        P.carpet(k, x, S.back.y1 - 0.05, S.back.z + 0.08, { w: 1.4, h: 1.95, which: i ? 'carpetA' : 'carpetB' }),
      ),
    );
    P.carpet(k, -S.w * 0.36, S.bar.y + 0.1, S.bar.z + 0.1, { w: 0.95, h: 1.55, turn: 0.12 });
    P.carpet(k, S.w * 0.36, S.bar.y + 0.1, S.bar.z + 0.1, { w: 0.95, h: 1.55, turn: -0.12 });
    let y = S.deck.y;
    for (let i = 0; i < 9; i++) {
      const h = 0.035;
      k.detail(
        box(1.15 + k.rnd.around(0, 0.05), h, 0.8, { bevel: 0.012 }),
        {
          layer: i === 8 ? 'carpetA' : 'cloth',
          tint: i === 8 ? 0xffffff : k.rnd.pick([0x8a2420, 0x2a3f68, 0xa8752c, 0x6a2030, 0xd8c8a4]),
          shift: [0, 0],
        },
        0,
        y,
        mid(S.deck, 0.4),
        k.rnd.around(0, 0.04),
      );
      y += h;
    }
    const top = panel(1.05, 0.74, true);
    k.detail(top, { layer: 'carpetB' }, 0, y + 0.002, mid(S.deck, 0.4) + 0.37, [-Math.PI / 2, 0, 0]);
    for (let l = 0; l < 3; l++) {
      for (let i = 0; i < 3 - l; i++) {
        P.carpetRoll(k, 0, S.low.y + l * 0.2, mid(S.low, 0.25) + (i + l * 0.5) * 0.235 - 0.05, { r: 0.115, len: 1.7 });
      }
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        P.carpetRoll(k, s * (S.w * 0.42 - i * 0.26), S.low.y, mid(S.low, 0.3), {
          stand: true,
          turn: k.rnd.around(Math.PI, 0.3),
          r: 0.12,
          len: k.rnd.range(1.1, 1.4),
        });
      }
    }
  },
  porcelain(k, S) {
    for (const [i, s] of steps(k, S, 3, 0.15).entries()) {
      row(S.w - 0.4, 9 - i, (x, j) => {
        if (i === 0) P.cups(k, x, s.y, s.z, k.rnd.int(1, 4));
        else if ((i + j) % 3 === 0) P.dish(k, x, s.y + 0.13, s.z, { r: 0.13, lean: 1.2 });
        else P.vase(k, x, s.y, s.z, { h: k.rnd.range(0.2, 0.36) });
      });
    }
    row(S.w - 0.7, 5, (x, i) =>
      i % 2 ? P.vase(k, x, S.low.y, mid(S.low), { h: k.rnd.range(0.42, 0.55), kind: i % 3 }) : packedCrate(k, x, S.low.y, mid(S.low)),
    );
    walls(k, S, (k, S) =>
      shelves(k, S, [S.back.y0 + 0.5, S.back.y0 + 0.98, S.back.y0 + 1.46], 0.31, (x, y, z) =>
        k.rnd.chance(0.55) ? P.dish(k, x, y + 0.14, z - 0.04, { r: 0.145, lean: 1.3 }) : P.vase(k, x, y, z, { h: k.rnd.range(0.22, 0.33) }),
      ),
    );
  },
  copper(k, S) {
    row(S.w - 0.6, 6, (x, i) =>
      i % 2 ? P.ewer(k, x, S.low.y, mid(S.low), { h: k.rnd.range(0.36, 0.5) }) : P.cauldron(k, x, S.low.y, mid(S.low), { r: 0.2 }),
    );
    row(S.w - 0.5, 7, (x, i) =>
      i % 3 === 1
        ? P.candlestick(k, x, S.deck.y, S.deck.z1 - 0.18, { h: 0.3 })
        : P.ewer(k, x, S.deck.y, S.deck.z1 - 0.18, { h: k.rnd.range(0.25, 0.4) }),
    );
    // the smith's anvil, hammer and half-finished tray
    k.solid(pole(0.17, 0.15, 0.6, 9), { layer: 'log' }, 0.25, S.deck.y, S.deck.z0 - 0.15);
    k.detail(
      lathe(
        [
          [0.05, 0],
          [0.04, 0.08],
          [0.075, 0.12],
          [0.075, 0.15],
          [0, 0.16],
        ],
        10,
      ),
      { layer: 'hammered', tint: 0x807870, metal: 1, rough: 1.3 },
      0.25,
      S.deck.y + 0.6,
      S.deck.z0 - 0.15,
    );
    P.tray(k, 0.25, S.deck.y + 0.77, S.deck.z0 - 0.15, { r: 0.24, lean: 0.12 });
    walls(k, S, (k, S) => {
      shelves(k, S, [S.back.y0 + 0.5, S.back.y0 + 1.0], 0.33, (x, y, z) =>
        k.rnd.chance(0.5) ? P.ewer(k, x, y, z, { h: 0.33 }) : P.cauldron(k, x, y, z, { r: 0.14 }),
      );
      row(S.w - 0.7, 6, (x) => P.tray(k, x, S.back.y1 - 0.4, S.back.z + 0.06, { r: k.rnd.range(0.2, 0.28), lean: Math.PI / 2 }));
    });
    row(S.w - 0.5, 6, (x) => {
      const r = k.rnd.range(0.14, 0.24),
        y = S.bar.y - 0.12 - r;
      k.detail(
        tube(
          [
            [0, 0, 0],
            [0, -0.13, 0],
          ],
          0.004,
          3,
        ),
        { layer: 'sack' },
        x,
        S.bar.y,
        S.bar.z,
      );
      P.tray(k, x, y, S.bar.z, { r, lean: Math.PI / 2, turn: k.rnd.around(0, 0.5) });
    });
  },
  saddle(k, S) {
    row(S.w - 1, 3, (x) => {
      k.detail(box(0.12, 0.34, 0.66), { layer: 'log' }, x, S.deck.y, mid(S.deck, 0.5));
      P.saddle(k, x, S.deck.y + 0.24, mid(S.deck, 0.5), { turn: k.rnd.around(0, 0.2) });
    });
    row(S.w - 0.9, 2, (x) => {
      trestle(k, x, S.low.y, mid(S.low));
      P.saddle(k, x, S.low.y + 0.36, mid(S.low), { turn: Math.PI / 2 + k.rnd.around(0, 0.1) });
    });
    walls(k, S, (k, S) => {
      row(S.w - 0.6, 8, (x) => P.straps(k, x, S.back.y1 - 0.15, S.back.z + 0.1, { h: 1.0 }));
      shelves(k, S, [S.back.y0 + 0.6], 0.9, (x, y, z) => P.pileOfCloth(k, x, y, z, 4, { w: 0.6, d: 0.28 }));
    });
    row(S.w - 0.4, 8, (x) => P.straps(k, x, S.bar.y, S.bar.z, { h: k.rnd.range(0.45, 0.8), n: 3 }));
  },
  glass(k, S) {
    for (const s of steps(k, S, 4, 0.12)) {
      row(S.w - 0.3, 15, (x) => P.bottle(k, x + k.rnd.around(0, 0.02), s.y, s.z, { h: k.rnd.range(0.13, 0.24) }));
    }
    walls(k, S, (k, S) =>
      shelves(k, S, [S.back.y0 + 0.5, S.back.y0 + 0.9, S.back.y0 + 1.3], 0.17, (x, y, z) =>
        P.bottle(k, x, y, z, { h: k.rnd.range(0.14, 0.26) }),
      ),
    );
    row(S.w - 0.9, 4, (x) => packedCrate(k, x, S.low.y, mid(S.low), (q, a, b, c) => P.bottle(q, a, b, c, { h: 0.2 })));
    row(S.w - 0.8, 6, (x) => P.lantern(k, x, S.bar.y - 0.62, S.bar.z, { kind: 1, size: 0.8, rope: 0.28 }));
  },
  paper(k, S) {
    row(S.w - 0.5, 7, (x) => P.papers(k, x, S.deck.y, mid(S.deck, 0.75), { h: k.rnd.range(0.05, 0.2), turn: k.rnd.around(0, 0.1) }));
    row(S.w - 0.7, 7, (x) => {
      let y = S.deck.y;
      for (let i = k.rnd.int(2, 4); i--;) {
        P.book(k, x, y, mid(S.deck, 0.25), { turn: k.rnd.around(0, 0.2) });
        y += 0.052;
      }
    });
    walls(k, S, (k, S) =>
      shelves(k, S, [S.back.y0 + 0.5, S.back.y0 + 0.9, S.back.y0 + 1.3], 0.34, (x, y, z) =>
        k.rnd.chance(0.5) ? P.papers(k, x, y, z, { h: k.rnd.range(0.1, 0.24), w: 0.28, d: 0.22 }) : scrolls(k, x, y, z),
      ),
    );
    row(S.w - 0.8, 3, (x) => {
      k.detail(box(0.5, 0.3, 0.36, { bevel: 0.015 }), { layer: 'carved' }, x, S.low.y, mid(S.low));
      P.papers(k, x, S.low.y + 0.3, mid(S.low), { w: 0.4, d: 0.28, h: 0.1 });
    });
    k.detail(
      tube(
        [
          [-S.w / 2, S.bar.y - 0.05, S.bar.z],
          [0, S.bar.y - 0.1, S.bar.z],
          [S.w / 2, S.bar.y - 0.05, S.bar.z],
        ],
        0.004,
        3,
      ),
      { layer: 'sack' },
      0,
      0,
      0,
    );
    row(S.w - 0.5, 9, (x) =>
      P.drape(k, x, S.bar.y - 0.08, S.bar.z, {
        w: 0.26,
        h: 0.4,
        folds: 1,
        deep: 0.015,
        sway: 0.9,
        style: { layer: 'clay', tint: k.rnd.pick([0xf4ead0, 0xf0dcb8, 0xe8ecdc]), rough: 1.1 },
      }),
    );
  },
  baskets(k, S) {
    row(S.w - 0.7, 5, (x) => {
      for (let j = 0; j < 3; j++) P.basket(k, x, S.low.y + j * 0.08, mid(S.low), { r: 0.26, h: 0.24 });
    });
    row(S.w - 0.5, 7, (x, i) =>
      i % 2
        ? P.lidBasket(k, x, S.deck.y, mid(S.deck, 0.7), { r: 0.19, h: 0.42 })
        : P.basket(k, x, S.deck.y, mid(S.deck, 0.7), { r: 0.2, h: 0.3 }),
    );
    row(S.w - 0.6, 6, (x) => P.lidBasket(k, x, S.deck.y, mid(S.deck, 0.2), { r: 0.21, h: 0.62 }));
    walls(k, S, (k, S) => shelves(k, S, [S.back.y0 + 0.7, S.back.y0 + 1.3], 0.42, (x, y, z) => P.basket(k, x, y, z, { r: 0.16, h: 0.22 })));
    row(S.w - 0.5, 7, (x) =>
      P.basket(k.within(x, S.bar.y - 0.32, S.bar.z, [k.rnd.range(1.1, 1.7), k.rnd.around(0, 0.4), 0]), 0, 0, 0, {
        r: k.rnd.range(0.14, 0.2),
        h: 0.14,
      }),
    );
  },
  jars(k, S) {
    row(S.w - 0.8, 4, (x) => P.jar(k, x, S.low.y, mid(S.low), { h: k.rnd.range(0.62, 0.8), kind: 0 }));
    for (const [i, s] of steps(k, S, 3, 0.14).entries()) {
      row(S.w - 0.4, 8, (x, j) =>
        (i + j) % 2
          ? P.jar(k, x, s.y, s.z, {
              h: k.rnd.range(0.22, 0.34),
              kind: k.rnd.int(0, 2),
              style: k.rnd.chance(0.4) ? k.rnd.pick(P.GLAZES) : undefined,
            })
          : P.cups(k, x, s.y, s.z, k.rnd.int(2, 6), k.rnd.pick(P.GLAZES)),
      );
    }
    walls(k, S, (k, S) =>
      shelves(k, S, [S.back.y0 + 0.55, S.back.y0 + 1.1], 0.36, (x, y, z) =>
        k.rnd.chance(0.5)
          ? P.dish(k, x, y + 0.15, z, { r: 0.15, lean: 1.3, style: k.rnd.pick(P.GLAZES) })
          : P.jar(k, x, y, z, { h: 0.34, kind: k.rnd.int(0, 2) }),
      ),
    );
    row(S.w - 0.8, 6, (x) => {
      k.detail(
        tube(
          [
            [0, 0, 0],
            [0, -0.22, 0],
          ],
          0.005,
          3,
        ),
        { layer: 'sack' },
        x,
        S.bar.y,
        S.bar.z,
      );
      P.jar(k, x, S.bar.y - 0.44, S.bar.z, { h: 0.26, kind: 2 });
    });
  },
};

function tray(k, x, y, z, what) {
  k.detail(box(0.5, 0.05, 0.3, { bevel: 0.008 }), { layer: 'planks', tint: 0xe0b890 }, x, y, z);
  for (const dx of [-0.125, 0.125]) P.fill(k, x + dx, y + 0.045, z, 0.13, what, { peak: 0.75, dense: 0.8 });
}
function scales(k, x, y, z) {
  const brass = { layer: 'hammered', tint: 0xf0cc80, metal: 1 };
  k.detail(
    tube(
      [
        [0, 0, 0],
        [0, -0.22, 0],
      ],
      0.004,
      3,
    ),
    { layer: 'sack' },
    x,
    y,
    z,
  );
  k.detail(
    tube(
      [
        [-0.24, -0.21, 0],
        [0, -0.225, 0],
        [0.24, -0.24, 0],
      ],
      0.007,
      5,
    ),
    brass,
    x,
    y,
    z,
  );
  for (const [s, h] of [
    [-0.24, -0.21],
    [0.24, -0.24],
  ]) {
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094;
      k.detail(
        tube(
          [
            [s, h, 0],
            [s + Math.cos(a) * 0.085, h - 0.3, Math.sin(a) * 0.085],
          ],
          0.002,
          3,
        ),
        brass,
        x,
        y,
        z,
      );
    }
    k.detail(
      lathe(
        [
          [0, 0],
          [0.05, 0.004],
          [0.09, 0.024],
          [0.086, 0.024],
          [0, 0.008],
        ],
        14,
      ),
      brass,
      x + s,
      y + h - 0.325,
      z,
    );
  }
}
function netted(k, x, y, z) {
  const l = k.rnd.range(0.25, 0.5),
    m = k.within(x, y - l - 0.3, z, k.rnd.next() * 6);
  k.detail(
    tube(
      [
        [0, 0, 0],
        [0, -l, 0],
      ],
      0.005,
      3,
    ),
    { layer: 'sack' },
    x,
    y,
    z,
  );
  m.detail(
    lathe(
      [
        [0, 0],
        [0.07, 0.03],
        [0.115, 0.11],
        [0.115, 0.2],
        [0.07, 0.28],
        [0, 0.31],
      ],
      14,
      { uv: 'unit' },
    ),
    { layer: 'melon' },
  );
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047;
    m.detail(
      tube(
        [
          [0, -0.006],
          [0.074, 0.028],
          [0.12, 0.11],
          [0.12, 0.2],
          [0.074, 0.285],
          [0, 0.32],
        ].map(([r, h]) => [Math.cos(a) * r, h, Math.sin(a) * r]),
        0.004,
        3,
      ),
      { layer: 'sack' },
    );
  }
}
function packedCrate(k, x, y, z, put = (q, a, b, c) => P.vase(q, a, b, c, { h: 0.2 })) {
  const wood = { layer: 'planks', shift: [k.rnd.next(), k.rnd.next()] };
  for (const s of [-1, 1]) {
    k.detail(box(0.52, 0.24, 0.022), wood, x, y, z + s * 0.2);
    k.detail(box(0.022, 0.24, 0.4), wood, x + s * 0.25, y, z);
  }
  k.detail(heap(0.3, 0.05, 10, 3), { layer: 'lumpy', tint: 0xd8b868 }, x, y + 0.14, z, 0, [0.85, 1, 0.65]);
  for (const [a, b] of [
    [-0.15, -0.09],
    [0, 0.08],
    [0.15, -0.06],
    [-0.13, 0.11],
    [0.14, 0.12],
  ]) {
    put(k, x + a, y + 0.13, z + b);
  }
}
function trestle(k, x, y, z) {
  log(k, x, y + 0.4, z, { len: 0.8, r: 0.055 });
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      k.detail(
        tube(
          [
            [s * 0.3, 0.4, 0],
            [s * 0.36, 0, t * 0.2],
          ],
          0.022,
          10,
        ),
        { layer: 'log' },
        x,
        y,
        z,
      );
    }
  }
}
function scrolls(k, x, y, z) {
  for (const [a, b] of [
    [-0.05, 0],
    [0.0, 0],
    [0.05, 0],
    [-0.025, 0.044],
    [0.025, 0.044],
  ]) {
    k.detail(
      tube(
        [
          [a, b + 0.025, -0.13],
          [a, b + 0.025, 0.13],
        ],
        0.024,
        9,
      ),
      { layer: 'clay', tint: k.rnd.pick([0xf0e4c4, 0xe8d8b0, 0xf6eeda]), rough: 1.1 },
      x,
      y,
      z,
    );
  }
}
/** Clay bread oven with fire inside. */
function oven(k, x, y, z) {
  k.solid(
    lathe(
      [
        [0.5, 0],
        [0.52, 0.3],
        [0.47, 0.62],
        [0.34, 0.86],
        [0.24, 0.94],
        [0.21, 0.9],
        [0.24, 0.7],
      ],
      18,
      { wobble: 0.04 },
    ),
    { layer: 'mud' },
    x,
    y,
    z,
  );
  k.detail(
    lathe(
      [
        [0.22, 0],
        [0, 0.001],
      ],
      14,
    ),
    { layer: 'lumpy', tint: 0xff4a08, glow: 0.1 },
    x,
    y + 0.8,
    z,
  );
}
