import { sheet, tube } from '../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../world/bazaar/kit/joinery.js';
import { basket } from '../../../world/bazaar/goods/pieces.js';

/** Donkeys that stand about with a load. The animals come from nature.js, what they carry from here. */
export const DONKEYS = [
  { x: 22.4, z: 14.2, heading: -2.5, pack: 'skins' },
  { x: 40.2, z: 4.0, heading: -1.9, pack: 'baskets' },
  { x: -4.4, z: -7.8, heading: 1.2, pack: 'wood' },
  { x: -6.6, z: 12.4, heading: -1.7, pack: null },
];

/** A blanket and a load on the back of a donkey. */
function pack(k, what) {
  const r = k.rnd;
  k.cloth(
    sheet(
      (u, v) => {
        const a = (u - 0.5) * 3.3;
        return [Math.sin(a) * 0.235, 0.85 + Math.cos(a) * 0.235, (v - 0.5) * 0.62 - 0.04];
      },
      14,
      3,
      0.9,
      0.6,
    ),
    { layer: r.pick(['stripes', 'ikat']), shift: shift(k) },
  );
  for (const s of [-1, 1]) {
    if (what === 'skins') waterskin(k, s * 0.35, 0.56, -0.05, 0, { up: true });
    else if (what === 'baskets') basket(k, s * 0.4, 0.52, -0.04, { r: 0.19, h: 0.42, what: r.pick(['apricot', 'walnut', 'goldraisin']) });
    else
      for (let i = 0; i < 16; i++) {
        const x = s * (0.28 + (i % 4) * 0.06),
          y = 0.66 + Math.floor(i / 4) * 0.09;
        k.solid(
          tube(
            [
              [x, y, -0.62 + r.around(0, 0.08)],
              [x, y + r.around(0, 0.03), 0.5 + r.around(0, 0.08)],
            ],
            0.024,
            5,
          ),
          {
            layer: 'log',
            tint: r.pick([0xb8a48c, 0x9a8468]),
          },
        );
      }
  }
  if (what === 'wood')
    for (const z of [-0.3, 0.25])
      k.solid(
        tube(
          [
            [-0.5, 0.62, z],
            [-0.32, 1.0, z],
            [0, 1.1, z],
            [0.32, 1.0, z],
            [0.5, 0.62, z],
          ],
          0.012,
          5,
        ),
        { layer: 'sack', tint: 0xa88a60 },
      );
}

export function buildPacks(site) {
  for (const { x, z, heading, pack: what } of DONKEYS) {
    const k = site.kit('square-goods', x, z, heading, `donkey${x}`);
    if (what) pack(k, what);
    k.collideCircle(0, -0.25, 0.4);
    k.collideCircle(0, 0.35, 0.4);
  }
}

/** Radii along a tube, given at even steps. */
const along = (radii) => (t) => {
  const f = t * (radii.length - 1),
    i = Math.min(radii.length - 2, Math.floor(f));
  return radii[i] + (radii[i + 1] - radii[i]) * (f - i);
};

/** A goatskin for water: round belly, tied neck and stubs of legs. up: hanging along an animal's side. */
export function waterskin(k, x, y, z, turn = 0, { up = false, full = 1 } = {}) {
  const m = k.within(x, y, z, turn),
    tint = k.rnd.pick([0x5a3a24, 0x6e4a2e, 0x46301f]),
    hide = { layer: 'clay', tint, rough: 0.55, shift: shift(k) },
    h = 0.14 * full + 0.02;
  m.solid(
    tube(
      [
        [0, h, -0.36],
        [0, h, -0.28],
        [0, h, -0.08],
        [0, h, 0.14],
        [0, h + 0.02, 0.28],
        [0, h + 0.07, 0.38],
        [0, h + 0.1, 0.44],
      ],
      along([0.05, 0.125, 0.165, 0.155, 0.1, 0.035, 0.045]),
      12,
    ),
    hide,
    0,
    0,
    0,
    0,
    [up ? 0.85 : 1.1, full, 1],
  );
  for (const s of [-1, 1])
    for (const q of [-0.24, 0.2])
      m.solid(
        tube(
          [
            [s * 0.1, h + 0.06, q],
            [s * 0.17, h + 0.1, q * 1.2],
          ],
          along([0.035, 0.018]),
          6,
        ),
        hide,
      );
  m.detail(
    tube(
      [
        [-0.04, h + 0.07, 0.37],
        [0, h + 0.115, 0.375],
        [0.04, h + 0.07, 0.37],
        [0, h + 0.03, 0.37],
        [-0.04, h + 0.07, 0.37],
      ],
      0.009,
      4,
    ),
    { layer: 'sack', tint: 0xd8c090 },
  );
}
