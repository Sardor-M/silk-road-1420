import { basket, bread, cauldron, jar } from '../../../../world/bazaar/goods/pieces.js';
import { NICHE, SUFA } from '../plan.js';
import { lathe, sheet } from './parts.js';

const { depth } = NICHE;

/** Hearth and bread oven in a niche of their own: the only fire of the inn. */
export function oven(m) {
  const S = SUFA,
    z = -depth + 0.02,
    mud = { layer: 'mud', tint: 0xeadcc4 };
  m.solid(
    lathe(
      [
        [0.62, 0],
        [0.66, 0.3],
        [0.58, 0.62],
        [0.34, 0.82],
        [0.29, 0.86],
        [0.24, 0.8],
        [0.4, 0.5],
        [0.42, 0.1],
        [0, 0.08],
      ],
      22,
      { wobble: 0.03 },
    ),
    mud,
    -0.85,
    S,
    z + 0.75,
  );
  m.solid(
    lathe(
      [
        [0.36, 0],
        [0, 0.03],
      ],
      16,
    ),
    { layer: 'lumpy', tint: 0xff7a28, glow: 0.4 },
    -0.85,
    S + 0.12,
    z + 0.75,
  );
  // hearth: a mud ring open to the front, embers in it and a cauldron on top
  m.solid(
    sheet(
      (u, v) => {
        const a = 0.75 + u * (Math.PI * 2 - 1.5),
          r = 0.4 + 0.1 * Math.sin(v * Math.PI);
        return [Math.sin(a) * r, v * 0.42, Math.cos(a) * r];
      },
      22,
      5,
      2.4,
      0.5,
    ),
    mud,
    0.72,
    S,
    z + 0.72,
  );
  m.solid(
    sheet(
      (u, v) => {
        const a = 0.75 + (1 - u) * (Math.PI * 2 - 1.5),
          r = 0.33;
        return [Math.sin(a) * r, v * 0.42, Math.cos(a) * r];
      },
      22,
      2,
      2,
      0.4,
    ),
    { ...mud, tint: 0x6a5444 },
    0.72,
    S,
    z + 0.72,
  );
  m.solid(
    lathe(
      [
        [0.32, 0],
        [0.2, 0.05],
        [0, 0.07],
      ],
      14,
    ),
    { layer: 'lumpy', tint: 0xff6a1e, glow: 0.6 },
    0.72,
    S + 0.01,
    z + 0.72,
  );
  cauldron(m, 0.72, S + 0.36, z + 0.72, { r: 0.36, style: { layer: 'hammered', tint: 0x6a5a4c, metal: 1, rough: 1.7 } });
  for (let i = 0; i < 5; i++) bread(m, -0.15 + 0.01 * i, S + 0.02 + i * 0.043, -0.35, { r: 0.16 });
  for (let i = 0; i < 3; i++) bread(m, 0.2, S + 0.02 + i * 0.043, -0.4, { r: 0.15 });
  basket(m, -1.25, S, -0.35, { r: 0.2, h: 0.2, what: 'coriander' });
  jar(m, 1.33, S, -0.4, { h: 0.52, kind: 1 });
  m.lamp(0.72, S + 0.5, z + 1.15, { color: 0xff7a30, intensity: 7, range: 7, flicker: 0.4 });
  m.lamp(-0.85, S + 1.25, z + 0.9, { color: 0xff8038, intensity: 4, range: 5, flicker: 0.3 });
}
