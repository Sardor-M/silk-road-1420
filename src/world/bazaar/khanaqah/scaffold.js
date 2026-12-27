import { box, lathe, pole, rod, tube } from '../kit/shapes.js';
import { plank, shift } from '../kit/joinery.js';
import { DOME, PORTAL } from './building.js';

const LIFT = 2.2; // height between scaffold floors
const wood = (k) => ({ layer: 'log', tint: k.rnd.pick([0xffffff, 0xf0dcc0, 0xdcc4a4]), shift: shift(k) });

/** Crooked pole made from one tree trunk. */
function trunk(k, x, y, z, h, r = 0.075) {
  const a = k.rnd.around(0, 0.1),
    b = k.rnd.around(0, 0.1);
  k.solid(
    tube(
      [
        [x, y, z],
        [x + a * 0.5, y + h * 0.35, z + b],
        [x + a, y + h * 0.7, z + b * 0.4],
        [x + k.rnd.around(0, 0.06), y + h, z],
      ],
      (t) => r * (1.1 - 0.45 * t),
      6,
    ),
    wood(k),
  );
}
const lashing = lathe(
  [
    [0.085, -0.09],
    [0.125, -0.05],
    [0.13, 0.05],
    [0.085, 0.09],
  ],
  7,
);
function lash(k, x, y, z) {
  k.detail(lashing, { layer: 'sack', tint: 0xd8bc88 }, x, y, z, [0.3, x * 3, 0.25]);
}
function deck(k, x0, x1, y, z0, z1) {
  const n = 5,
    w = (z1 - z0) / n;
  for (let i = 0; i < n; i++) {
    for (let x = x0; x < x1 - 0.2;) {
      const l = Math.min(k.rnd.range(2.6, 4.4), x1 - x + 0.3);
      plank(k, l, 0.05, w - 0.03, x + l / 2, y + k.rnd.range(0, 0.02), z0 + (i + 0.5) * w, { turn: k.rnd.around(0, 0.008) });
      x += l;
    }
  }
}
function ladder(k, a, b, w = 0.42) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    n = Math.floor(Math.hypot(...d) / 0.34),
    alongX = Math.abs(d[2]) > Math.abs(d[0]),
    o = alongX ? [w / 2, 0, 0] : [0, 0, w / 2];
  for (const s of [-1, 1])
    k.solid(
      rod(
        a.map((v, i) => v + o[i] * s),
        b.map((v, i) => v + o[i] * s),
        0.035,
        6,
      ),
      wood(k),
    );
  for (let i = 1; i < n; i++) {
    const p = a.map((v, j) => v + (d[j] * i) / n);
    k.solid(
      rod(
        p.map((v, j) => v - o[j] * 1.2),
        p.map((v, j) => v + o[j] * 1.2),
        0.02,
        5,
      ),
      wood(k),
    );
  }
}

/**
 * The scaffold before the front. The kit is the building's: z > 0 is the square.
 * People stand on the decks at 5.0 and 9.4 m (see life/spots.js), at z = 4.4.
 */
export function buildScaffold(k) {
  const rows = [1.75, 3.5, 5.3],
    step = 2.45,
    X0 = -14.7,
    X1 = 19.6;
  const top = (x) => (Math.abs(x) < PORTAL.w / 2 + 0.6 ? (x < 0 ? 19.5 : 17.2) : x > 0 ? 11.4 : 9.6);
  const open = (x) => Math.abs(x) < 3.6; // keep the doorway free
  for (let x = X0; x <= X1; x += step) {
    const h = top(x);
    for (const z of rows) {
      if (open(x)) {
        trunk(k, x, 5, z, h - 5 + k.rnd.range(0.2, 1.4));
        continue;
      }
      trunk(k, x + k.rnd.around(0, 0.08), -0.1, z, h + k.rnd.range(0.2, 1.8), 0.085);
      k.collideCircle(x, z, 0.12);
    }
    for (let y = 2.8; y < h; y += LIFT) {
      if (open(x) && y < 4.9) continue;
      k.solid(rod([x + 0.08, y - 0.08, 0.2], [x + 0.08, y - 0.08 + k.rnd.around(0, 0.04), 6.0 + k.rnd.range(0, 0.5)], 0.05, 6), wood(k));
      for (const z of rows) lash(k, x + 0.03, y - 0.05, z);
    }
  }
  for (let y = 2.8; y < 20; y += LIFT) {
    for (const z of rows) {
      const from = y < 9.6 ? X0 : y < 11.6 ? -PORTAL.w / 2 - 0.6 : -PORTAL.w / 2 - 0.6,
        to = y < 11.6 ? X1 : PORTAL.w / 2 + (y > 17 ? -8 : 0.6);
      for (let x = from; x < to; x += 4.9) {
        if (y < 4.9 && Math.abs(x + 2.45) < 5) continue;
        k.solid(rod([x - 0.35, y, z + 0.09], [Math.min(x + 5.2, to + 0.4), y + k.rnd.around(0, 0.06), z + 0.09], 0.05, 6), wood(k));
      }
    }
  }
  for (const [x, y] of [
    [-14.5, 0],
    [-9.6, 0],
    [5, 0],
    [9.9, 0],
    [14.8, 0],
    [-8, 5],
    [0, 5],
    [5.5, 9.4],
    [-7, 11.6],
    [2, 11.6],
    [-8.4, 14],
  ]) {
    const s = k.rnd.chance(0.5) ? 1 : -1;
    k.solid(rod([x + (s > 0 ? 0 : 4.7), y, 5.42], [x + (s > 0 ? 4.7 : 0), y + 4.6, 5.42], 0.05, 6), wood(k));
  }
  // floors
  deck(k, X0 - 0.3, X1 + 0.3, 4.95, 3.3, 5.45);
  deck(k, -10, X1 + 0.2, 9.35, 3.3, 5.45);
  deck(k, -9.6, 3.2, 13.75, 1.5, 3.5);
  deck(k, 4, 9.6, 11.55, 1.5, 3.5);
  deck(k, -9.6, -1, 18.15, 1.5, 3.4);
  // a long ramp for the porters, then ladders
  const a = [X1 + 1.2, 0, 6.6],
    b = [X1 - 12.2, 4.95, 6.6];
  for (let i = 0; i < 4; i++) {
    k.solid(rod([a[0], a[1], a[2] - 0.55 + i * 0.36], [b[0], b[1], b[2] - 0.55 + i * 0.36], 0.09, 5), { ...wood(k), layer: 'planks' });
  }
  for (let t = 0.03; t < 1; t += 0.035) {
    k.solid(box(0.05, 0.035, 1.35, { bevel: 0 }), wood(k), a[0] + (b[0] - a[0]) * t, 0.09 + b[1] * t, a[2]);
  }
  for (const t of [0.3, 0.6, 0.95]) {
    for (const z of [5.95, 7.25]) {
      const x = a[0] + (b[0] - a[0]) * t;
      trunk(k, x, -0.1, z, 5.4 * t + 0.9, 0.06);
      k.collideCircle(x, z, 0.1);
    }
  }
  k.collideBox(a[0] - 3.2, 6.6, 6.4, 1.5);
  ladder(k, [-12.6, 0, 6.3], [-12.6, 5.9, 5.5]);
  ladder(k, [-6.4, 4.95, 5.2], [-4.2, 10.3, 5.2]);
  ladder(k, [6.2, 4.95, 5.2], [8.2, 10.3, 5.2]);
  ladder(k, [-3, 9.35, 3.6], [-1, 14.6, 3.3]);
  ladder(k, [-7.6, 13.75, 2.6], [-6, 19, 2.6]);
  // round the drum of the dome
  for (let i = 0; i < 22; i++) {
    const t = (i / 22) * Math.PI * 2,
      r = DOME.r + 1.5,
      x = Math.sin(t) * r,
      z = DOME.z + Math.cos(t) * r,
      u = ((i + 1) / 22) * Math.PI * 2,
      x2 = Math.sin(u) * r,
      z2 = DOME.z + Math.cos(u) * r,
      h = 8.5 + k.rnd.range(0, 3);
    trunk(k, x, 9, z, h);
    for (const y of [12.4, 14.8, 17]) if (y < 9 + h) k.solid(rod([x, y, z], [x2, y + k.rnd.around(0, 0.05), z2], 0.045, 5), wood(k));
    if (i % 5 < 3) {
      plank(k, Math.hypot(x2 - x, z2 - z) + 0.3, 0.05, 0.9, ((x + x2) / 2) * 0.96, 12.5, DOME.z + ((z + z2) / 2 - DOME.z) * 0.96, {
        turn: (t + u) / 2,
      });
    }
  }
}

/** Great-wheel crane: men walk inside the wheel and the rope lifts a sling of bricks. */
export function buildCrane(k, x, z, turn) {
  const m = k.within(x, 0, z, turn),
    w = () => wood(k),
    hub = 2.55,
    R = 2.1;
  for (const s of [-1, 1]) {
    m.solid(rod([s * 1.15, -0.05, -1.5], [s * 0.95, 5.6, 0], 0.13, 8), w());
    m.solid(rod([s * 1.15, -0.05, 1.5], [s * 0.95, 5.6, 0], 0.13, 8), w());
    m.solid(rod([s * 1.13, 0.1, -1.9], [s * 1.13, 0.1, 1.9], 0.11, 7), w());
    m.solid(rod([s * 1.05, hub, -0.85], [s * 1.05, hub, 0.85], 0.08, 7), w());
    const rim = [];
    for (let i = 0; i <= 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      rim.push([s * 0.62, hub + Math.sin(a) * R, Math.cos(a) * R]);
    }
    m.solid(tube(rim, 0.075, 6), w());
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI;
      m.solid(rod([s * 0.62, hub + Math.sin(a) * R, Math.cos(a) * R], [s * 0.62, hub - Math.sin(a) * R, -Math.cos(a) * R], 0.045, 5), w());
    }
  }
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    m.solid(
      box(1.3, 0.05, 0.29, { bevel: 0 }),
      { layer: 'planks', shift: [i * 0.13, 0] },
      0,
      hub + Math.sin(a) * (R - 0.02),
      Math.cos(a) * (R - 0.02),
      [-a + Math.PI / 2, 0, 0],
    );
  }
  m.solid(rod([-1.3, hub, 0], [1.3, hub, 0], 0.13, 10), w());
  // jib, stays and the load
  const tip = [0, 13.2, 6.4];
  m.solid(
    tube([[0, 3.6, -0.6], [0, 8.2, 2.6], tip], (t) => 0.17 - 0.08 * t, 8),
    w(),
  );
  m.solid(rod([-0.95, 5.55, 0], [0.95, 5.55, 0], 0.12, 7), w());
  for (const s of [-1, 1]) {
    m.solid(rod([s * 0.95, 5.6, 0], [0, 10.6, 4.4], 0.07, 6), w());
    m.solid(rod(tip, [s * 3.6, 0.1, -5.2], 0.018, 4), { layer: 'sack' });
    m.solid(pole(0.07, 0.05, 0.6, 6), w(), s * 3.6, -0.1, -5.2);
    m.collideCircle(s * 3.6, -5.2, 0.2);
  }
  m.solid(
    lathe(
      [
        [0.05, -0.08],
        [0.22, -0.07],
        [0.17, 0],
        [0.22, 0.07],
        [0.05, 0.08],
      ],
      14,
    ),
    w(),
    0,
    13.1,
    6.45,
    [0, 0, Math.PI / 2],
  );
  m.solid(rod([0, hub + 0.12, 0.1], [0, 13.25, 6.3], 0.022, 5), { layer: 'sack' });
  m.solid(rod([0, 13.2, 6.66], [0, 7.6, 6.66], 0.022, 5), { layer: 'sack' });
  for (const [a, b] of [
    [-0.5, -0.4],
    [0.5, -0.4],
    [-0.5, 0.4],
    [0.5, 0.4],
  ]) {
    m.solid(rod([0, 7.6, 6.66], [a, 6.3, 6.66 + b], 0.014, 4), { layer: 'sack' });
  }
  plank(m, 1.15, 0.07, 0.95, 0, 6.22, 6.66);
  bricks(m, 0, 6.29, 6.66, 4, 3, 5);
  m.collideBox(0, 0, 2.7, 4.4);
}

const brick = box(0.27, 0.052, 0.27, { bevel: 0.005 });
/** Stack of square Samarkand bricks, about 27 cm across. */
export function bricks(k, x, y, z, across, deep, high, turn = 0) {
  const m = k.within(x, y, z, turn);
  for (let j = 0; j < high; j++) {
    for (let b = 0; b < deep; b++) {
      for (let a = 0; a < across; a++) {
        if (j === high - 1 && k.rnd.chance(0.35)) continue;
        if (j < high - 1 && a > 0 && a < across - 1 && b > 0 && b < deep - 1) continue; // hidden inside
        m.solid(
          brick,
          { layer: 'clay', tint: k.rnd.pick([0xc49a70, 0xb98a60, 0xd0a880, 0xb8845a]), rough: 1.2 },
          (a - (across - 1) / 2) * 0.285 + k.rnd.around(0, 0.008),
          j * 0.057,
          (b - (deep - 1) / 2) * 0.285 + k.rnd.around(0, 0.008),
          k.rnd.around(0, 0.03),
        );
      }
    }
  }
}
