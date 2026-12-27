import { ball, box, mudBox, pole, rod, sheet, tube } from '../../../world/bazaar/kit/shapes.js';
import { plank, shift } from '../../../world/bazaar/kit/joinery.js';

/** Plain building parts of a small mud-brick town. Every function takes a kit first. */
export const EARTH = [0xffffff, 0xf0dfc8, 0xe4d2b8, 0xf8ead6, 0xdcc6a8, 0xecdcc0];
export const TIMBER = [0xe8dccb, 0xcfc0ac, 0xd8c2a4, 0xb8a894, 0xf0e2cc];
const GREY = { layer: 'log', tint: 0xcfc4b4 };

/** A mud wall with a damp brick foot and a rounded, rain-worn top. */
export function mudWall(k, w, h, x = 0, z = -0.25, { mud = 0xffffff, d = 0.5, layer = 'mud', foot = true, top = true } = {}) {
  k.solid(mudBox(w, h + 0.3, d, 0.8, false), { layer, tint: mud, warp: 0.075, shift: shift(k) }, x, -0.3, z);
  if (foot)
    k.solid(
      mudBox(w + 0.03, 0.62 + k.rnd.range(0, 0.25), d + 0.1, 0.6, false),
      { layer: 'brickmud', tint: 0xdccab0, warp: 0.06, shift: shift(k) },
      x,
      -0.25,
      z,
    );
  if (top)
    k.solid(
      sheet(
        (u, v) => {
          const a = (v - 0.5) * 3.5;
          return [x + (u - 0.5) * (w + 0.06), h - 0.09 + Math.cos(a) * 0.17, z + Math.sin(a) * -(d / 2 + 0.07)];
        },
        Math.max(2, Math.round(w / 0.7)),
        6,
        w,
        1,
      ),
      { layer: 'mud', tint: mud, warp: 0.13, shift: shift(k) },
    );
}

/** Double door of upright boards in a heavy frame, weathered grey. Stands in front of the wall line. */
export function boardDoor(k, x, y, z, { w = 1.35, h = 2.0, tint = 0xe0d0ba, open = 0 } = {}) {
  for (const s of [-1, 1]) plank(k, 0.14, h + 0.05, 0.2, x + s * (w / 2 + 0.07), y, z, { layer: 'log', tint, bevel: 0.02 });
  plank(k, w + 0.62, 0.18, 0.24, x, y + h + 0.03, z, { layer: 'log', tint, bevel: 0.03 });
  plank(k, w + 0.3, 0.09, 0.26, x, y - 0.02, z, { layer: 'log', tint });
  for (const s of [-1, 1]) {
    const m = k.within(x + (s * w) / 2, y + 0.07, z - 0.02, -s * open),
      n = 3,
      b = w / 2 / n;
    for (let i = 0; i < n; i++)
      m.solid(
        box(b - 0.008, h - 0.08, 0.042, { grain: 'v', bevel: 0.008 }),
        { layer: 'log', tint, shift: shift(k) },
        -s * (i + 0.5) * b,
        0,
        (i % 2) * 0.006,
      );
    for (const q of [0.32, h * 0.52, h - 0.42]) {
      m.solid(box(w / 2 - 0.05, 0.09, 0.03, { grain: 'u' }), { layer: 'log', tint, shift: shift(k) }, (-s * w) / 4, q, 0.035);
      for (let i = 0; i < n * 2; i++)
        m.detail(
          ball(0.013, 0.009, 6, 3),
          { layer: 'hammered', tint: 0x4a423a, metal: 1, rough: 1.7 },
          (-s * (i + 0.5) * b) / 2,
          q + 0.036,
          0.052,
        );
    }
    const ring = [];
    for (let i = 0; i <= 12; i++) ring.push([Math.cos((i / 6) * Math.PI) * 0.055, Math.sin((i / 6) * Math.PI) * 0.055 - 0.055, 0.02]);
    m.detail(tube(ring, 0.008, 5), { layer: 'hammered', tint: 0x5a5048, metal: 1, rough: 1.5 }, -s * (w / 2 - 0.09), h * 0.55, 0.045);
  }
}

/** Small high window: a dark opening with wooden bars, sometimes with a shutter. */
export function barWindow(k, x, y, z, { w = 0.5, h = 0.6, tint = 0xd8c8b0, shutter = false } = {}) {
  k.solid(box(w, h, 0.03, { bevel: 0 }), { layer: 'lattice', tint: 0x2a1e16, glow: 0.12, shift: shift(k) }, x, y, z - 0.01);
  for (const s of [-1, 1]) plank(k, 0.07, h + 0.12, 0.1, x + s * (w / 2 + 0.02), y - 0.06, z + 0.02, { layer: 'log', tint });
  for (const q of [-0.07, h]) plank(k, w + 0.26, 0.075, 0.11, x, y + q, z + 0.022, { layer: 'log', tint });
  for (let i = 1, n = Math.round(w / 0.12); i < n; i++)
    k.detail(pole(0.013, 0.013, h, 5), { layer: 'log', tint }, x + (i / n - 0.5) * w, y, z + 0.035);
  if (shutter)
    k.within(x - w / 2, y, z + 0.06, -2.1).solid(box(w, h, 0.03, { grain: 'v' }), { layer: 'log', tint, shift: shift(k) }, w / 2, 0, 0);
}

/** Ends of the roof beams, sticking out of a wall. */
export function beamEnds(k, w, y, z, { tint = 0xe0d0b8, gap = 0.62, out = 0.28, x = 0 } = {}) {
  for (let i = 0, n = Math.max(2, Math.round(w / gap)); i < n; i++)
    k.solid(
      rod(
        [x + ((i + 0.5) / n - 0.5) * w + k.rnd.around(0, 0.05), y + k.rnd.around(0, 0.025), z - 0.15],
        [x + ((i + 0.5) / n - 0.5) * w, y - 0.01, z + out * k.rnd.range(0.55, 1.2)],
        k.rnd.range(0.05, 0.068),
        7,
      ),
      { layer: 'log', tint, shift: shift(k) },
    );
}
/** Hollowed half log that throws the rain clear of the wall. */
export function spout(k, x, y, z) {
  k.solid(
    sheet(
      (u, v) => {
        const a = (u - 0.5) * 3;
        return [x + Math.sin(a) * 0.07, y - Math.cos(a) * 0.06 - v * 0.07, z - 0.1 + v * 0.75];
      },
      6,
      2,
      0.2,
      0.8,
    ),
    GREY,
  );
  k.solid(
    sheet(
      (u, v) => {
        const a = (0.5 - u) * 3;
        return [x + Math.sin(a) * 0.055, y - Math.cos(a) * 0.045 - v * 0.07, z - 0.1 + v * 0.75];
      },
      6,
      2,
      0.2,
      0.8,
    ),
    GREY,
  );
}
export function mudBench(k, x, z, w = 1.5, { h = 0.42, d = 0.55, mud = 0xf4e6d4, mat = true } = {}) {
  k.solid(mudBox(w, h + 0.1, d, 0.4, false), { layer: 'mud', tint: mud, warp: 0.05, shift: shift(k) }, x, -0.1, z);
  if (mat) k.solid(box(w * 0.8, 0.014, d * 0.85, { bevel: 0.004 }), { layer: 'mat', shift: shift(k) }, x, h + 0.004, z);
}
