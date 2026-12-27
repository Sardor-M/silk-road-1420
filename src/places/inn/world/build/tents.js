import { STYLES } from '../../../../surfaces/styles.js';
import { rod } from '../../../../world/bazaar/kit/shapes.js';
import { box, sheet, tube } from './parts.js';
import { rope } from './bedding.js';

const { PI, sin, cos, max, abs } = Math;
const TAU = PI * 2;
const COTTON = { layer: 'sack', tint: 0xf6ead2 };
const POLE = { layer: 'log', tint: 0xe0c8a8 };
const RED = { layer: 'log', tint: 0xb04a30 };

/** Wooden peg driven in at a slant, away from the tent. */
function peg(k, x, z, away) {
  k.detail(rod([x + sin(away) * 0.05, 0.13, z + cos(away) * 0.05], [x - sin(away) * 0.02, -0.03, z - cos(away) * 0.02], 0.015, 6), POLE);
}

/** Guy rope from a point of the tent down to its peg. */
function guy(k, from, x, z) {
  rope(k, from, [x, 0.09, z], { sag: 0.04, r: 0.007, fine: false });
  peg(k, x, z, Math.atan2(x - from[0], z - from[2]));
}

/**
 * Travellers' tent of cotton cloth over a ridge pole, open toward +z. The lamp inside shines through the cloth.
 */
export function ridgeTent(k, x, z, { turn = 0, w = 2.9, h = 2.05, d = 3.2, tint = COTTON.tint, light = 9 } = {}) {
  const m = k.within(x, 0, z, turn),
    W = w / 2,
    cloth = { ...COTTON, tint, shift: [k.rnd.next(), k.rnd.next()] };
  const hem = 0.05,
    eave = 0.42;
  const slope = (side) => (u, v) => {
    const t = v,
      across = W * (t < 0.86 ? t / 0.86 : 1) * 0.98 + (t > 0.86 ? 0.04 : 0);
    const y = t < 0.86 ? h - (h - eave) * (t / 0.86) ** 0.92 : eave - (eave - hem) * ((t - 0.86) / 0.14);
    const sag = 0.055 * sin(u * 3 * PI) ** 2 * sin(t * PI) + 0.02 * sin(u * 17 + t * 5) * t,
      ridge = 0.05 * sin(u * PI) * (1 - t);
    return [side * (across - sag * 0.5), y - sag - ridge, (u - 0.5) * d * -side];
  };
  for (const s of [-1, 1]) {
    m.cloth(sheet(slope(s), 26, 16, d, 2.4), { ...cloth, sway: 0.03 });
    const band = (u, v) => {
      const p = slope(s)(u, 0.66 + v * 0.1);
      return [p[0] + s * 0.008, p[1] + 0.006, p[2]];
    };
    m.cloth(sheet(band, 26, 2, d, 0.2), { layer: 'stripes', tint: 0xc05a48, sway: 0.03 });
  }
  const gable = (u, v) => {
    const top = h - (h - eave) * abs(u * 2 - 1) ** 0.95;
    return [(0.5 - u) * w, hem + (top - hem) * v, -d / 2 - 0.02 - 0.05 * sin(v * PI) * sin(u * PI)];
  };
  m.cloth(sheet(gable, 14, 8, w, h), cloth);
  // front flaps, tied back to the poles
  for (const s of [-1, 1]) {
    const flap = (u, v) => {
      const y = hem + (h - 0.12 - hem) * v,
        room = W * (1 - v) ** 0.95,
        tied = 1 - 0.55 * sin(Math.min(1, v * 1.4) * PI);
      const reach = room * (0.72 * tied + 0.05);
      return [s * (room - reach * u) * 0.99, y, d / 2 + 0.03 + 0.05 * sin(u * 14) * (1 - v)];
    };
    m.cloth(sheet(flap, 14, 12, 1, h), { ...cloth, sway: 0.12 });
  }
  for (const q of [-1, 1])
    m.solid(
      tube(
        [
          [0, -0.05, q * (d / 2 - 0.06)],
          [0, h + 0.16, q * (d / 2 - 0.06)],
        ],
        0.034,
        9,
      ),
      POLE,
    );
  m.solid(
    tube(
      [
        [0, h - 0.02, -d / 2 - 0.12],
        [0, h - 0.02, d / 2 + 0.12],
      ],
      0.028,
      8,
    ),
    POLE,
  );
  for (const s of [-1, 1]) {
    for (const q of [-0.48, 0, 0.48]) guy(m, [s * W * 0.99, eave, q * d], s * (W + 0.85), q * d * 1.06);
    m.collideBox(s * W, 0, 0.35, d);
  }
  for (const q of [-1, 1]) guy(m, [0, h + 0.05, q * (d / 2 + 0.05)], 0.05, q * (d / 2 + 1.5));
  m.collideBox(0, -d / 2, w, 0.3);
  m.lamp(0.35, 0.95, -d * 0.12, { color: 0xffa858, intensity: light, range: 9, flicker: 0.14 });
  return m;
}

/** Radius and heights of the round felt tent. */
const YURT = { r: 2.75, wall: 1.42, top: 2.85, ring: 0.52, door: 0.1 };

/** The round felt tent of the steppe, its door toward +z: willow lattice, bent roof poles, felt, woven bands. */
export function yurt(k, x, z, { turn = 0 } = {}) {
  const m = k.within(x, 0, z, turn),
    { r, wall, top, ring, door } = YURT,
    open = door * PI;
  const at = (a, q, y) => [sin(a) * q, y, cos(a) * q],
    span = TAU - open * 2;
  const roofLine = (t) => [r + 0.02 - (r - ring) * t, wall + (top - wall) * (t < 0 ? t : sin((t ** 0.85 * PI) / 2))];
  const loose = (a, t) => 0.018 * sin(a * 9 + t * 4) + 0.012 * sin(a * 23 + t * 9);

  const felt = { ...STYLES.felt, tint: 0xcdbb9c };
  m.cloth(
    sheet((u, v) => at(open + u * span, r + 0.05 + loose(u * span, v) - 0.03 * v, v * (wall + 0.06)), 90, 6, span * r, wall),
    felt,
  );
  const roof = (from, to, lift) => (u, v) => {
    const a = u * TAU,
      t = from + (to - from) * v,
      [q, y] = roofLine(t);
    return at(a, q + 0.02, y + lift + loose(a, t) * 0.7);
  };
  m.cloth(sheet(roof(-0.035, 1, 0.045), 72, 14, TAU * 2, 2.6), { ...felt, tint: 0xd8c8aa });
  // the upper felts overlap the lower ones like tiles; one is thrown back from the smoke ring
  m.cloth(sheet(roof(0.5, 1.02, 0.085), 72, 8, TAU * 1.4, 1.4), { ...felt, tint: 0xc2ae8c });
  const flap = (u, v) => {
    const a = PI + (u - 0.5) * 2.4,
      [q, y] = roofLine(1 - v * 0.42);
    return at(a, q + 0.02, y + 0.13 + 0.02 * sin(u * 11));
  };
  m.cloth(sheet(flap, 18, 6, 1, 1), { ...felt, tint: 0xb8a482 });

  for (const [y, h, layer, tint] of [
    [wall - 0.17, 0.19, 'stripes', 0xb84a38],
    [0.62, 0.1, 'stripes', 0x8a5a40],
  ]) {
    m.cloth(
      sheet((u, v) => at(open + u * span, r + 0.075 + loose(u * span, 0.5), y + v * h), 90, 1, span * r, h),
      { layer, tint },
    );
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.13,
      line = [];
    for (let j = 0; j <= 9; j++) {
      const [q, y] = roofLine(j / 9.5);
      line.push(at(a + (i % 2 ? 1 : -1) * 0.012 * j, q + 0.05, y + 0.1));
    }
    line.unshift(at(a, r + 0.08, 0.7));
    m.solid(tube(line, 0.011, 5), STYLES.rope);
  }

  yurtFrame(m, { at, open, span, roofLine });
  for (let i = 0; i < 18; i++) {
    const a = open + 0.2 + ((i + 0.5) / 18) * (span - 0.4);
    m.collideCircle(sin(a) * (r + 0.02), cos(a) * (r + 0.02), 0.5);
  }
  return m;
}

/** What one sees from inside: crossed willow rods, red roof poles, the smoke ring with its cross, the door frame. */
function yurtFrame(m, { at, open, span, roofLine }) {
  const { r, wall, top, ring } = YURT,
    rods = 46,
    lean = 0.34;
  for (let i = 0; i < rods; i++) {
    const a = open + (i / rods) * span;
    for (const s of [-1, 1]) {
      const end = Math.min(open + span, max(open, a + s * lean)),
        share = abs(end - a) / lean;
      if (share < 0.15) continue;
      const bent = [0, 0.5, 1].map((t) => at(a + (end - a) * t, r - 0.05 - (s > 0 ? 0.02 : 0), 0.02 + wall * share * t));
      m.detail(tube(bent, 0.011, 5), RED);
    }
  }
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * TAU,
      pts = [0, 0.3, 0.6, 1].map((t) => at(a, roofLine(t)[0] - 0.03, roofLine(t)[1] - 0.02));
    m.solid(tube(pts, 0.016, 5), RED);
  }
  const circle = (q, y) => Array.from({ length: 33 }, (_, i) => at((i / 32) * TAU, q, y));
  m.solid(tube(circle(ring, top), 0.045, 8), RED);
  m.solid(tube(circle(r - 0.06, wall), 0.014, 5), RED);
  for (const s of [-1, 0, 1]) {
    const bar = (turned) =>
      [-1, -0.5, 0, 0.5, 1].map((t) => {
        const p = [t * ring, top + 0.14 * (1 - t * t), s * 0.09];
        return turned ? [p[2], p[1], p[0]] : p;
      });
    m.solid(tube(bar(false), 0.013, 5), RED);
    m.solid(tube(bar(true), 0.013, 5), RED);
  }
  const half = sin(open) * r,
    z = cos(open) * r;
  for (const s of [-1, 1]) m.solid(box(0.09, wall + 0.1, 0.12), { layer: 'carved', tint: 0xb05a3a }, s * half, 0, z);
  m.solid(box(half * 2 + 0.2, 0.1, 0.14), { layer: 'carved', tint: 0xb05a3a }, 0, wall + 0.08, z);
  m.solid(box(half * 2, 0.09, 0.12), { layer: 'planks', tint: 0xb89878 }, 0, 0, z);
  // the felt door, rolled up over the lintel
  const roll = Array.from({ length: 9 }, (_, i) => [(i / 8 - 0.5) * half * 2.1, wall + 0.27 + 0.01 * sin(i * 2), z + 0.12]);
  m.solid(tube(roll, 0.095, 12), { ...STYLES.felt, tint: 0xb8a482 });
  for (const s of [-0.7, 0.7])
    m.detail(
      tube(
        [
          [s * half, wall + 0.15, z + 0.12],
          [s * half, wall + 0.27, z + 0.225],
          [s * half, wall + 0.38, z + 0.12],
        ],
        0.012,
        5,
      ),
      STYLES.rope,
    );
}

/** Merchants' canopy on poles, closed at the back. */
export function canopy(k, x, z, { turn = 0, w = 4.6, d = 3.2, h = 2.3, layer = 'stripes', tint = 0xe8c8a8 } = {}) {
  const m = k.within(x, 0, z, turn),
    W = w / 2,
    D = d / 2,
    folds = 5;
  const roof = (u, v) => {
    const sag = 0.16 * sin(u * PI) * sin(v * PI) + 0.03 * abs(sin(u * folds * PI));
    return [(u - 0.5) * w, h + 0.3 * sin(v * PI) - sag, (0.5 - v) * d];
  };
  m.cloth(sheet(roof, 40, 14, w, d), { layer, tint, sway: 0.08 });
  const edges = [
    [
      [-W, D],
      [W, D],
    ],
    [
      [W, D],
      [W, -D],
    ],
    [
      [W, -D],
      [-W, -D],
    ],
    [
      [-W, -D],
      [-W, D],
    ],
  ];
  for (const [[ax, az], [bx, bz]] of edges) {
    const long = Math.hypot(bx - ax, bz - az),
      points = Math.round(long / 0.28);
    const fringe = (u, v) => {
      const drop = 0.13 + 0.11 * abs(sin(u * points * PI));
      return [ax + (bx - ax) * u, h - v * drop, az + (bz - az) * u + 0.012 * sin(u * 40)];
    };
    m.cloth(sheet(fringe, points * 8, 2, long, 0.24), { layer: 'ikat', sway: 0.25 });
  }
  const curtain = (u, v) => [(0.5 - u) * w, h * v, -D + 0.05 * sin(u * 46) * (1 - v * 0.6)];
  m.cloth(sheet(curtain, 60, 8, w * 1.1, h), { ...COTTON, sway: 0.1 });
  for (const px of [-W, 0, W]) {
    for (const pz of [-D, D]) {
      if (px === 0 && pz > 0) continue;
      m.solid(
        tube(
          [
            [px, -0.05, pz],
            [px, h + 0.12, pz],
          ],
          0.036,
          9,
        ),
        POLE,
      );
      m.collideCircle(px, pz, 0.09);
      if (px) guy(m, [px, h, pz], px * 1.5, pz * 1.45);
    }
  }
  m.collideBox(0, -D, w, 0.3);
  return m;
}
