import { sheet, tube } from '../../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../../world/bazaar/kit/joinery.js';
import { sack } from '../../../../world/bazaar/goods/pieces.js';

const TAU = Math.PI * 2,
  SIZE = { w: 0.62, h: 0.44, d: 0.92 };
const COVERS = [0xe0d8c4, 0xccc2ae, 0xe8e0ce, 0xbab09c, 0xc08c70],
  CORD = { layer: 'wicker', tint: 0xa88c62 };
const STACK = [
  [-0.72, 0, 0, 0.05],
  [0.01, 0, 0.07, -0.06],
  [0.74, 0, -0.04, 0.1],
  [-0.36, 0.42, 0.02, -0.07],
  [0.4, 0.42, 0.05, 0.09],
];
const square = (c, e) => Math.sign(c) * Math.abs(c) ** e;

/** A travelling bale: goods sewn into sacking and corded twice each way. Stands on y = 0 of its kit. */
function pack(k, { w, h, d } = SIZE) {
  const lump = k.rnd.next() * 9;
  const skin = sheet(
    (u, v) => {
      const a = -u * TAU,
        b = (v - 0.5) * Math.PI,
        flat = square(Math.cos(b), 0.36);
      const grow = 1 + 0.035 * Math.sin(a * 3 + lump) * Math.cos(b * 4 + lump) + 0.012 * Math.sin(a * 9) * Math.cos(b * 7);
      return [
        (w / 2) * square(Math.cos(a), 0.42) * flat * grow,
        h / 2 + (h / 2) * square(Math.sin(b), 0.5) * grow,
        (d / 2) * square(Math.sin(a), 0.42) * flat * grow,
      ];
    },
    36,
    18,
    2 * (w + d),
    h * 2,
  );
  k.solid(skin, { layer: 'sack', tint: k.rnd.pick(COVERS), shift: shift(k) });
  const loop = (at) =>
    k.solid(
      tube(
        Array.from({ length: 29 }, (_, i) => at((i / 28) * TAU)),
        0.012,
        6,
      ),
      CORD,
    );
  const up = (a) => h / 2 + (h / 2 + 0.008) * square(Math.sin(a), 0.5);
  for (const q of [-0.26, 0.26]) loop((a) => [(w / 2 + 0.008) * square(Math.cos(a), 0.42), up(a), q * d]);
  loop((a) => [0.01, up(a), (d / 2 + 0.008) * square(Math.cos(a), 0.42)]);
}

/** Five bales and a sack, set down until the ferry takes them. gap: leaves the top one out. */
export function pile(k, { gap = false } = {}) {
  for (const [x, y, z, turn] of gap ? STACK.slice(0, 4) : STACK) pack(k.within(x, y, z, turn));
  sack(k, 1.5, 0, 0.5, { r: 0.24, h: 0.46, what: 'coriander' });
  k.collideBox(0, 0, 2.4, 1.3);
  k.collideCircle(1.5, 0.5, 0.3);
}
