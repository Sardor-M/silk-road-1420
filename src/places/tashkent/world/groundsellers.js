import { box } from '../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../world/bazaar/kit/joinery.js';
import * as P from '../../../world/bazaar/goods/pieces.js';
import { shops } from './shops.js';

/** Shut shops are not wasted: somebody spreads a mat before each and sells from the ground. */
export const GROUND = shops.filter((b) => b.trade === 'shut' && ![0, 25].includes(b.index));
export function buildGroundSellers(site) {
  GROUND.forEach((b, n) => {
    const k = site.kit(`market-${Math.min(4, Math.floor(b.index / 5.3))}`, b.x, b.z, b.heading, `mat${b.index}${b.side}`),
      r = k.rnd,
      z = 1.0;
    k.solid(
      box(2.7, 0.014, 0.95, { bevel: 0.004 }),
      { layer: n % 3 === 1 ? 'stripes' : 'mat', tint: 0xf0dcbc, shift: shift(k) },
      0,
      0.004,
      z,
      r.around(0, 0.04),
    );
    const three = (fn) => {
      for (const x of [-0.85, 0, 0.85]) fn(x);
    };
    [
      () =>
        three((x) => {
          for (let l = 0; l < 2; l++)
            for (let i = 0; i < 4 - l; i++)
              for (let j = 0; j < 3 - l; j++)
                P.pomegranate(k, x + (i - (3 - l) / 2) * 0.115, 0.015 + l * 0.08, z + (j - (2 - l) / 2) * 0.115, {
                  r: 0.055,
                });
        }),
      () => three((x) => P.basket(k, x, 0.01, z, { r: 0.29, h: 0.2, what: x ? 'walnut' : 'apricot' })),
      () => {
        three((x) => {
          for (let i = 0; i < 5; i++)
            P.jar(k, x + ((i % 3) - 1) * 0.25, 0.01, z - 0.2 + (i > 2 ? 0.36 : 0), {
              h: r.range(0.2, 0.38),
              kind: r.int(0, 2),
            });
        });
      },
      () => {
        three((x) => P.pileOfCloth(k, x, 0.015, z - 0.15, r.int(5, 9)));
        for (let i = 0; i < 4; i++) P.bolt(k, (i - 1.5) * 0.66, 0.015, z + 0.28, { len: 0.55 });
      },
      () =>
        three((x) => {
          P.sack(k, x, 0.01, z - 0.1, { r: 0.24, h: 0.3, what: r.pick(['mulberry', 'goldraisin', 'coriander']) });
          P.bowl(k, x + 0.4, 0.012, z + 0.25, { what: 'almond' });
        }),
      () => {
        for (let i = 0; i < 9; i++)
          P.melon(k, -1.0 + (i % 5) * 0.32 + (i > 4 ? 0.16 : 0), i > 4 ? 0.2 : 0.01, z + r.around(0, 0.04), {
            r: 0.13,
          });
        P.basket(k, 0.95, 0.01, z, { r: 0.27, h: 0.18, what: 'fig' });
      },
    ][n % 6]();
    k.collideBox(0, z - 0.05, 2.7, 0.95);
  });
}
