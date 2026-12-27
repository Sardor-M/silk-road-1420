import { box, heap, lathe, rod, tube } from '../kit/shapes.js';
import { plank, shift } from '../kit/joinery.js';

const TAU = Math.PI * 2;
/** The Samarkand cart: two wheels as tall as a man, made to cross rivers. Shafts point along +z. */
export function cart(k, x, y, z, turn, { load = null } = {}) {
  const m = k.within(x, y, z, turn),
    R = 0.98,
    wood = { layer: 'log', tint: 0xe8d4b8, shift: shift(k) },
    hub = 0.98;
  for (const s of [-1, 1]) {
    const rim = [];
    for (let i = 0; i <= 32; i++) {
      const a = (i / 32) * TAU;
      rim.push([s * 0.86, hub + Math.sin(a) * (R - 0.05), Math.cos(a) * (R - 0.05)]);
    }
    m.solid(tube(rim, 0.052, 6), wood);
    m.solid(
      lathe(
        [
          [0.05, -0.17],
          [0.13, -0.15],
          [0.16, 0],
          [0.13, 0.15],
          [0.05, 0.17],
        ],
        12,
      ),
      wood,
      s * 0.86,
      hub,
      0,
      [0, 0, Math.PI / 2],
    );
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + 0.1;
      m.solid(
        rod(
          [s * 0.86, hub + Math.sin(a) * 0.12, Math.cos(a) * 0.12],
          [s * 0.86, hub + Math.sin(a) * (R - 0.08), Math.cos(a) * (R - 0.08)],
          0.024,
          5,
        ),
        wood,
      );
    }
  }
  m.solid(rod([-1.05, hub, 0], [1.05, hub, 0], 0.05, 7), wood);
  for (const s of [-1, 1]) {
    m.solid(
      tube(
        [
          [s * 0.55, hub + 0.09, -1.35],
          [s * 0.55, hub + 0.09, 1.1],
          [s * 0.42, hub - 0.35, 3.1],
        ],
        0.045,
        7,
      ),
      wood,
    );
  }
  plank(m, 1.24, 0.045, 2.3, 0, hub + 0.13, -0.15);
  for (const s of [-1, 1]) {
    plank(m, 0.05, 0.05, 2.3, s * 0.6, hub + 0.5, -0.15);
    for (let q = -1.2; q < 1; q += 0.42) m.solid(rod([s * 0.6, hub + 0.13, q], [s * 0.62, hub + 0.53, q], 0.018, 5), wood);
  }
  if (load) load(m, hub + 0.17);
  k.site.collideBox(m.f, 0, 0.1, 2.0, 2.7);
}

/** Stone trough. Its water goes to `site.water`, which the place draws. */
export function trough(k, x, y, z, turn, long = 4) {
  const m = k.within(x, y, z, turn),
    stone = { layer: 'ground', tint: 0xe8dfd0, shift: shift(k) };
  for (const s of [-1, 1]) {
    m.solid(box(long, 0.55, 0.16, { bevel: 0.03 }), stone, 0, -0.03, s * 0.36);
    m.solid(box(0.16, 0.55, 0.6, { bevel: 0.03 }), stone, s * (long / 2 - 0.08), -0.03, 0);
  }
  m.water(box(long - 0.2, 0.02, 0.6, { bevel: 0 }), 0, 0.4, 0);
  m.collideBox(0, 0, long, 0.9);
}

/** Haystack and loose straw for the animals. */
export function fodder(k, x, y, z, r = 0.9) {
  k.solid(heap(r, r * 0.85, 16, 6, k.rnd.range(0, 40)), { layer: 'mat', tint: 0xe8d090, shift: shift(k) }, x, y - 0.03, z);
  for (let i = 0; i < 70; i++) {
    const a = k.rnd.next() * TAU,
      q = r * k.rnd.range(0.4, 1.35),
      h = Math.max(0.01, (1 - q / r) * r * 0.85);
    k.detail(
      rod([0, 0, 0], [k.rnd.around(0, 0.16), k.rnd.range(0, 0.06), k.rnd.around(0, 0.16)], 0.006, 3),
      { layer: 'mat', tint: 0xf0dc9c },
      x + Math.cos(a) * q,
      y + h,
      z + Math.sin(a) * q,
    );
  }
  k.collideCircle(x, z, r * 0.8);
}
