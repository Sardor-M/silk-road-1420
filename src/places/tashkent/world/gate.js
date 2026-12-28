import { archWall, ball, box, mudBox, pole, rod } from '../../../world/bazaar/kit/shapes.js';
import { plank, shift } from '../../../world/bazaar/kit/joinery.js';
import { EARTH, barWindow, beamEnds, mudBench, spout } from './parts.js';
import { ladder } from './yardthings.js';
import { WALL_HIGH, merlon, stretch, tower } from './citywall.js';
import { GATE } from '../layout.js';

/** The south wall of the town in rammed earth, its half-round towers, and the gate. */
export function buildGate(site) {
  const { x, z, deep, wide } = GATE,
    half = 5.4;
  for (const [from, to] of [
    [-78.5, z - half + 0.3],
    [z + half - 0.3, 102.5],
  ])
    for (let a = from; a < to - 1; a += 12) {
      const b = Math.min(to, a + 12);
      stretch(site.kit('city-wall', x, (a + b) / 2, Math.PI / 2, `wall${Math.round(a)}`), b - a, (a + b) / 2);
    }
  for (const tz of [-62, -37, 28, 53, 78])
    tower(site.kit('city-wall', x - 4.2, tz, -Math.PI / 2, `tower${tz}`), 0, 0, 3.1, WALL_HIGH + 0.9);
  site.collideBox(site.frame(x - 2.5, (z - half - 78) / 2), 0, 0, 5, 78 + z - half);
  site.collideBox(site.frame(x - 2.5, (z + half + 100) / 2), 0, 0, 5, 100 - z - half);

  const k = site.kit('gate', x, z, Math.PI / 2, 'gate'),
    r = k.rnd,
    W = half * 2,
    H = 8.8,
    brick = { layer: 'brickmud', tint: 0xf4e4cc };
  k.solid(archWall({ w: W, h: H, aw: wide, spring: 3.9, rise: 2.1, depth: deep, n: 18 }), { ...brick, warp: 0.05 }, 0, -0.02, 0);
  k.solid(
    mudBox(W + 0.3, 1.2, 0.5, 0.7, false),
    { layer: 'ground', tint: 0xdccfb8, warp: 0.05 },
    -W / 2 - 0.05 + (W - wide) / 4,
    -0.2,
    0.05,
    0,
    [(W - wide) / 2 / W, 1, 1],
  );
  k.solid(
    mudBox(W + 0.3, 1.2, 0.5, 0.7, false),
    { layer: 'ground', tint: 0xdccfb8, warp: 0.05 },
    W / 2 + 0.05 - (W - wide) / 4,
    -0.2,
    0.05,
    0,
    [(W - wide) / 2 / W, 1, 1],
  );
  // a shallow frame round the arch, and a row of blind niches over it
  for (const s of [-1, 1])
    k.solid(mudBox(0.55, 7.0, 0.34, 0.7, false), { ...brick, warp: 0.03, shift: shift(k) }, s * (wide / 2 + 0.75), 0, 0.05);
  k.solid(mudBox(wide + 2.05, 0.55, 0.36, 0.7), { ...brick, warp: 0.03, shift: shift(k) }, 0, 6.6, 0.05);
  for (let i = 0; i < 7; i++)
    k.solid(
      box(0.62, 0.95, 0.05, { bevel: 0.01 }),
      { layer: 'brickmud', tint: 0x8a745a, shift: shift(k), warp: 0.05 },
      (i - 3) * 1.15,
      7.42,
      0.02,
    );
  for (const q of [0.1, -deep - 0.1]) for (let i = 0; i < 9; i++) merlon(k, (i - 4) * 1.2, H - 0.05, q - Math.sign(q) * 0.35);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) merlon(k.within(s * (W / 2 - 0.3), H - 0.05, -1.6 - i * 1.3, Math.PI / 2), 0, 0, 0);
  beamEnds(k, W - 0.6, 7.1, 0, { out: 0.34, gap: 0.75 });
  for (const s of [-1, 1]) spout(k, s * 3.9, H - 0.1, 0.05);

  // doors stand open against the sides of the passage: thick boards, iron straps and nails
  for (const s of [-1, 1]) {
    const m = k.within(s * (wide / 2 - 0.12), 0.05, -5.6, (s * -Math.PI) / 2);
    for (let i = 0; i < 6; i++)
      m.solid(
        box(0.44, 3.95, 0.13, { grain: 'v', bevel: 0.014 }),
        { layer: 'log', tint: r.pick([0xc8b49a, 0xb8a48c, 0xd4c0a4]), shift: shift(k) },
        (i - 2.5) * 0.45,
        0,
        0,
      );
    for (const y of [0.45, 1.5, 2.6, 3.6]) {
      m.solid(box(2.66, 0.13, 0.02, { bevel: 0.004 }), { layer: 'hammered', tint: 0x6a5c4e, metal: 0.8, rough: 1.7 }, 0, y, 0.075);
      for (let i = 0; i < 13; i++)
        m.detail(ball(0.032, 0.022, 7, 4), { layer: 'hammered', tint: 0x5a4c40, metal: 0.8, rough: 1.5 }, (i - 6) * 0.205, y + 0.045, 0.09);
    }
    m.solid(pole(0.09, 0.08, 4.2, 8), { layer: 'log', tint: 0xb8a48c }, -1.42, -0.05, 0);
    mudBench(k.within(s * (wide / 2 - 0.3), 0, -1.7, (-s * Math.PI) / 2), 0, 0, 1.8, { d: 0.5, h: 0.42 });
    k.collideBox(s * (wide / 2 + (half - wide / 2) / 2 - 0.06), -deep / 2, half - wide / 2 + 0.3, deep + 0.3);
  }
  k.solid(rod([-2.25, 0.05, -8.2], [-2.66, 2.7, -7.9], 0.1, 8), { layer: 'log', tint: 0xb8a48c }); // the bar of the gate, leaning
  for (let i = 0; i < 3; i++)
    k.solid(rod([2.5, 0, -3.3 - i * 0.12], [2.62, 2.6, -3.4 - i * 0.14], 0.016, 6), { layer: 'log', tint: 0xc8b090 });
  for (const q of [-1.0, -deep + 1.0]) k.solid(rod([-wide / 2, 3.98, q], [wide / 2, 3.98, q], 0.12, 8), { layer: 'log', tint: 0xc8b49a });

  for (const s of [-1, 1]) {
    tower(k, s * (half + 0.9), -deep + 0.2, 2.35, H + 0.5);
    k.collideCircle(s * (half + 0.9), -deep + 0.2, 2.4);
  }
  // the guards' room beside the gate, with a ladder to the wall
  const room = k.within(half + 3.1, 0, 0.1);
  room.solid(mudBox(5.0, 3.3, 3.2, 0.8, false), { layer: 'mud', tint: EARTH[3], warp: 0.07 }, 0, -0.2, 1.4);
  room.collideBox(0, 1.3, 5.0, 3.4);
  for (const z2 of [2.86, 0.1]) room.solid(mudBox(5.1, 0.34, 0.34, 0.6), { layer: 'mud', tint: EARTH[3], warp: 0.09 }, 0, 3.0, z2);
  beamEnds(room, 4.6, 2.75, 3.0, {});
  room.solid(box(1.0, 1.9, 0.05), { layer: 'clay', tint: 0x1c1510, rough: 1.8 }, -0.9, 0.05, 2.99);
  for (const s of [-1, 1]) plank(room, 0.13, 2.0, 0.18, -0.9 + s * 0.56, 0, 3.03, { layer: 'log' });
  plank(room, 1.5, 0.15, 0.2, -0.9, 1.95, 3.03, { layer: 'log' });
  barWindow(room, 1.2, 1.35, 3.03, { w: 0.55, h: 0.6 });
  mudBench(room, 1.2, 3.35, 1.7);
  ladder(k, -half - 1.4, -0.2, 6.6, { lean: 1.7, w: 0.55 });
  k.lamp(0, 3.4, -4, { intensity: 16, range: 9, color: 0xffbe88 });
}
