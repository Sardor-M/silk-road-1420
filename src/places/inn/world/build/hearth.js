import { cauldron, ewer } from '../../../../world/bazaar/goods/pieces.js';
import { ball, rod } from '../../../../world/bazaar/kit/shapes.js';
import { lathe, sheet, tube } from './parts.js';

const TAU = Math.PI * 2;
const FIRE = 0xff9048;
const IRON = { layer: 'hammered', tint: 0x50443a, metal: 1, rough: 1.7 };

/** A river stone, blackened on the side of the fire. */
function stone(k, x, y, z, size, dark) {
  const shape = ball(size, size * 0.62, 12, 8, { wobble: 0.16, seed: k.rnd.range(0, 60) });
  k.solid(
    shape,
    { layer: 'clay', tint: dark ? 0x4a4038 : 0x9a8c78, rough: 1.2, shift: [k.rnd.next(), k.rnd.next()] },
    x,
    y,
    z,
    k.rnd.next() * 6,
  );
}

/**
 * Cooking fire on the ground: a ring of stones, ash, embers and a few sticks pushed in from the side.
 * pot: 'cauldron', 'ewer' or none. The flames themselves are drawn by ../fire.js where `site.fires` says.
 */
export function hearth(k, x, z, { r = 0.36, pot = 'cauldron', light = 12, range = 13, y = 0 } = {}) {
  const m = k.within(x, y, z, k.rnd.next() * 6),
    n = Math.round(r * 24);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + k.rnd.around(0, 0.08);
    if (i % 5 === 4) continue;
    stone(m, Math.sin(a) * r, -0.02, Math.cos(a) * r, k.rnd.range(0.06, 0.095), i % 2);
  }
  const ash = (u, v) => {
    const a = -u * TAU,
      q = (1 - 0.98 * v) * r * (1.55 + 0.25 * Math.sin(a * 3 + 1));
    return [Math.cos(a) * q, 0.006 + 0.035 * Math.max(0, 1 - q / r), Math.sin(a) * q];
  };
  m.solid(sheet(ash, 26, 5, 2, 0.6), { layer: 'powder', tint: 0x8a8078 }, 0, 0, 0);
  m.solid(
    lathe(
      [
        [r * 0.62, 0.02],
        [r * 0.4, 0.06],
        [0, 0.075],
      ],
      16,
    ),
    { layer: 'lumpy', tint: 0xff6a1e, glow: 0.5 },
  );
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + k.rnd.around(0, 0.2),
      long = k.rnd.range(0.3, 0.62),
      px = Math.sin(a),
      pz = Math.cos(a);
    const from = [px * 0.06, 0.09 + (i % 3) * 0.02, pz * 0.06],
      to = [px * long, 0.035, pz * long];
    m.detail(rod(from, to, k.rnd.range(0.011, 0.021), 7), { layer: 'log', tint: i % 2 ? 0x4a3a2e : 0xa08a70 });
  }
  if (pot) {
    const top = pot === 'cauldron' ? 0.27 : 0.17;
    for (let i = 0; i < 3; i++) stone(m, Math.sin(i * 2.1) * r * 0.62, 0, Math.cos(i * 2.1) * r * 0.62, top * 0.56, true);
    if (pot === 'cauldron') cauldron(m, 0, top, 0, { r: r * 0.86, style: IRON });
    else ewer(m, 0, top - 0.03, 0, { h: 0.3 });
  }
  const at = m.f.point(0, 0, 0);
  k.site.fires.push({ x: at.x, y: at.y + 0.05, z: at.z, size: r * (pot ? 1.25 : 1.6) });
  m.lamp(0, 0.62, 0, { color: FIRE, intensity: light, range, flicker: 0.34 });
  k.site.collideCircle(m.f, 0, 0, r + 0.05);
}

/** Brushwood and dry saxaul for the night. */
export function firewood(k, x, z, { n = 16, long = 0.8, turn = 0 } = {}) {
  const m = k.within(x, 0, z, turn);
  for (let i = 0; i < n; i++) {
    const row = Math.floor(Math.sqrt(i)),
      across = (i - row * row - row) * 0.075,
      y = 0.32 - row * 0.075;
    const bend = k.rnd.around(0, 0.09),
      l = long * k.rnd.range(0.7, 1.15),
      px = across + k.rnd.around(0, 0.02);
    m.detail(
      tube(
        [
          [px, Math.max(0.03, y), -l / 2],
          [px + bend, Math.max(0.03, y) + 0.02, 0],
          [px, Math.max(0.03, y), l / 2],
        ],
        k.rnd.range(0.016, 0.034),
        6,
      ),
      {
        layer: 'log',
        tint: k.rnd.pick([0xb8a088, 0x9a8470, 0xc8b49a]),
        shift: [k.rnd.next(), k.rnd.next()],
      },
    );
  }
}
