import { ball, box, lathe, mudBox, rod, tube } from '../kit/shapes.js';
import { Kit } from '../kit/site.js';
import { rng } from '../kit/random.js';
import { archWindow, awning, door, joists, MUD, plank, shift, wall, WOOD } from '../kit/joinery.js';
import { bale, basket, carpet, jar, oilLamp } from '../goods/pieces.js';

const FRONT = -68.6;
/** Houses along the south side: middle, width, height. The gaps hold the old trees and the lanes. */
const HOUSES = [
  { z: 92.3, w: 7.2, h: 4.6 },
  { z: 79.4, w: 7.6, h: 3.6, dome: true },
  { z: 66.2, w: 7.0, h: 5.4 },
  { z: 59.6, w: 5.6, h: 3.8 },
  { z: 48.6, w: 9.8, h: 4.4, dome: true },
  { z: 32.4, w: 6.6, h: 5.2 },
  { z: 26.2, w: 5.2, h: 3.7 },
  { z: 13.6, w: 8.4, h: 4.2 },
];
const BENCHES = [81, 65.4, 47, 12];

export function buildSouth(site) {
  for (const [i, spec] of HOUSES.entries()) {
    const k = new Kit(site, site.chunk('south-houses'), site.frame(FRONT, spec.z, Math.PI / 2), rng(`south${i}`)),
      r = k.rnd,
      { w, h } = spec,
      mud = r.pick(MUD),
      wood = r.pick(WOOD);
    k.solid(mudBox(w, h + 0.4, 6.5, 0.8), { layer: 'mud', tint: mud, warp: 0.09, shift: shift(k) }, 0, -0.4, -3.25);
    k.solid(mudBox(w + 0.12, 0.7, 6.7, 0.6), { layer: 'brickmud', tint: 0xe0d0bc, warp: 0.08, shift: shift(k) }, 0, -0.3, -3.25);
    k.solid(mudBox(w + 0.16, 0.34, 0.4, 0.5), { layer: 'mud', tint: mud, warp: 0.12, shift: shift(k) }, 0, h - 0.1, -0.12);
    joists(k, w - 0.4, h - 0.32, -0.3, 0.4, { gap: 0.62, r: 0.06, tint: wood });
    const doorAt = r.around(0, w * 0.22);
    door(k, doorAt, 0.04, 0.1, { w: 1.2, h: 2.15, tint: wood });
    plank(k, 1.6, 0.14, 0.14, doorAt, 2.2, 0.08, { layer: 'carved', tint: wood });
    for (const s of [-1, 1]) {
      const x = doorAt + s * r.range(1.7, 2.1);
      if (Math.abs(x) < w / 2 - 0.5) archWindow(k, 0.55, 0.85, x, 1.55, 0.07, { glow: r.pick([0.15, 0.6, 0.8]), tint: wood, mud });
    }
    if (h > 4.3) {
      for (let x = -w / 2 + 1.2; x < w / 2 - 0.8; x += 1.9) {
        archWindow(k, 0.6, 0.95, x, 2.95, 0.07, { glow: r.pick([0.1, 0.5, 0.8]), tint: wood, mud });
      }
    }
    if (spec.dome) {
      k.solid(
        lathe(
          [
            [2.1, 0],
            [2.08, 0.5],
            [1.9, 1.1],
            [1.5, 1.65],
            [0.9, 2.05],
            [0.3, 2.25],
            [0, 2.3],
          ],
          24,
          { wobble: 0.02 },
        ),
        { layer: 'mud', tint: 0xf0e0cc },
        r.around(0, w * 0.15),
        h - 0.1,
        -3.4,
      );
    }
    if (r.chance(0.5)) {
      awning(k, {
        x: doorAt,
        w: 2.6,
        y0: 2.75,
        y1: 2.35,
        z0: 0.1,
        z1: 1.5,
        style: { ...r.pick([{ layer: 'mat' }, { layer: 'cloth', tint: 0xb8603c }, { layer: 'sack', tint: 0xffe8c8 }]), shift: shift(k) },
        sag: 0.06,
      });
    }
    if (r.chance(0.6)) carpet(k, -doorAt * 0.6 + r.around(0, 1), h + 0.22, 0.13, { w: 1.1, h: 1.7 });
    for (let n = r.int(1, 3); n--;) {
      const x = r.around(0, w * 0.42);
      if (Math.abs(x - doorAt) > 1) {
        r.pick([
          () => jar(k, x, 0, 0.35, { h: r.range(0.5, 0.75) }),
          () => bale(k, x, 0, 0.4, { r: 0.25, h: 0.65 }),
          () => basket(k, x, 0, 0.4, { r: 0.24, h: 0.3 }),
        ])();
      }
    }
    k.solid(
      tube(
        [
          [w * 0.36, 0, 0.75],
          [w * 0.4, h + 0.7, 0.05],
        ],
        0.032,
        6,
      ),
      { layer: 'log' },
    );
    k.solid(
      tube(
        [
          [w * 0.36 + 0.42, 0, 0.75],
          [w * 0.4 + 0.4, h + 0.7, 0.05],
        ],
        0.032,
        6,
      ),
      { layer: 'log' },
    );
    for (let q = 1; q < (h + 0.5) / 0.34; q++) {
      const t = (q * 0.34) / (h + 0.7);
      k.detail(
        rod(
          [w * 0.36 + w * 0.04 * t, t * (h + 0.7), 0.75 - 0.7 * t],
          [w * 0.36 + 0.42 + (w * 0.04 - 0.02) * t, t * (h + 0.7), 0.75 - 0.7 * t],
          0.02,
          5,
        ),
        { layer: 'log' },
      );
    }
    k.collideBox(0, -3.1, w + 0.2, 6.9);
  }
  // the lane between the two middle houses ends in a small gate
  const lane = new Kit(site, site.chunk('south-houses'), site.frame(FRONT, 55.1, Math.PI / 2), rng('lane'));
  wall(lane, 3.6, 3.1, 0.6, 0, -0.3, -4.2, { block: false });
  door(lane, 0, 0, -3.86, { w: 1.4, h: 2.3 });
  lane.solid(ball(0.05, 0.05), { layer: 'clay' }, 0, 2.6, -3.8);
  oilLamp(lane, 0.95, 1.5, -3.8);
  lane.lamp(0.8, 1.9, -3.3, { intensity: 9, range: 7 });
  lane.collideBox(0, -4.2, 3.6, 0.8);

  for (const z of BENCHES) {
    const k = new Kit(site, site.chunk('south-houses'), site.frame(-67.0, z, Math.PI / 2), rng(`bench${z}`));
    k.solid(mudBox(3.4, 0.45, 1.5, 0.5), { layer: 'mud', tint: 0xf4e8d8, warp: 0.03 }, 0, -0.02, 0);
    k.solid(box(2.6, 0.02, 1.1, { bevel: 0.004 }), { layer: 'mat' }, 0, 0.43, 0.05);
    carpet(k.within(0.2, 0.46, 0.05, [-Math.PI / 2, 0, Math.PI / 2]), 0, 0.9, 0, { w: 0.95, h: 1.9, sway: 0 });
    k.collideBox(0, 0, 3.5, 1.6);
  }
}
