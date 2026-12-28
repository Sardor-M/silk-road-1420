import { box, lathe, pole } from '../kit/shapes.js';
import { Kit } from '../kit/site.js';
import { rng } from '../kit/random.js';
import { awning, shift } from '../kit/joinery.js';
import { candlestick, carpet, ewer, jar, oilLamp, tray } from '../goods/pieces.js';
import { PLATFORMS, POOL } from '../plan.js';

const LYING = [-Math.PI / 2, 0, 0];

/** A knee-high platform of brick, spread with carpets, for sitting together. */
function platform(site, chunk, { x, z, heading, w, d, high, shade }, i) {
  const k = new Kit(site, chunk, site.frame(x, z, heading), rng(`platform${i}`)),
    across = Math.round(w / 2.3);
  k.solid(box(w, high + 0.1, d, { bevel: 0.03 }), { layer: 'brickmud', tint: 0xe8c8a0, shift: shift(k) }, 0, -0.1, 0);
  k.solid(box(w + 0.16, 0.08, d + 0.16, { bevel: 0.02 }), { layer: 'brickmud', tint: 0xf0d8b4, shift: shift(k) }, 0, high - 0.07, 0);
  k.solid(box(1.4, high * 0.5, 0.45, { bevel: 0.02 }), { layer: 'brickmud', tint: 0xf0d8b4 }, 0, 0, d / 2 + 0.22);
  for (let c = 0; c < across; c++) {
    const m = k.within((c - (across - 1) / 2) * (w / across), high + 0.045, 0, LYING);
    carpet(m, 0, d * 0.45, 0, { w: w / across - 0.15, h: d - 0.35, sway: 0 });
  }
  tray(k, 0.1, high + 0.05, 0.1, { r: 0.3 });
  ewer(k, -0.45, high + 0.05, 0.3, { h: 0.34 });
  candlestick(k, 0.55, high + 0.05, -0.1, { h: 0.45, lit: true });
  k.lamp(0.5, high + 1.2, 0.2, { intensity: 13, range: 9, color: 0xffbe88 });
  if (shade) {
    const wood = { layer: 'log', shift: shift(k) };
    awning(k, { w: w - 0.3, y0: high + 2.9, y1: high + 2.45, z0: -d / 2 + 0.1, z1: d / 2 - 0.1, style: shade, ground: high });
    for (const s of [-1, 1]) k.solid(pole(0.05, 0.04, 2.95, 7), wood, s * (w / 2 - 0.2), high, -d / 2 + 0.12);
  }
  k.collideBox(0, 0, w, d);
}

/** The pool under the elms: eight sides and a kerb of brick wide enough to sit on. */
function pool(site, chunk) {
  const { x, z, r } = POOL,
    k = new Kit(site, chunk, site.frame(x, z, Math.PI / 8), rng('pool'));
  const brick = { layer: 'brickmud', tint: 0xecd0a8, shift: shift(k) };
  k.solid(
    lathe(
      [
        [r + 1.5, -0.1],
        [r + 1.5, 0.05],
        [r + 0.55, 0.06],
      ],
      8,
    ),
    { ...brick, tint: 0xd8b48c },
    0,
    0,
    0,
  );
  k.solid(
    lathe(
      [
        [r + 0.55, 0],
        [r + 0.55, 0.42],
        [r + 0.5, 0.46],
        [r, 0.46],
        [r - 0.04, 0.42],
        [r - 0.04, 0.1],
      ],
      8,
    ),
    brick,
    0,
    0,
    0,
  );
  k.water(
    lathe(
      [
        [r, 0.3],
        [0, 0.3],
      ],
      8,
    ),
    0,
    0,
    0,
  );
  for (const [a, h] of [
    [0.7, 0.5],
    [0.95, 0.42],
    [3.4, 0.55],
  ])
    jar(k, Math.sin(a) * (r + 0.95), 0.05, Math.cos(a) * (r + 0.95), { h });
  for (let a = 0; a < 6; a += Math.PI / 2) oilLamp(k, Math.sin(a) * (r + 0.24), 0.46, Math.cos(a) * (r + 0.24));
  k.lamp(0, 1.6, r * 0.6, { intensity: 11, range: 11, color: 0xffbe88 });
  k.collideCircle(0, 0, r + 0.55);
}

/** Places to sit in company: brick platforms with carpets, and the pool. */
export function buildRest(site) {
  const chunk = site.chunk('square-pitches');
  PLATFORMS.forEach((spot, i) => platform(site, chunk, spot, i));
  pool(site, chunk);
}
