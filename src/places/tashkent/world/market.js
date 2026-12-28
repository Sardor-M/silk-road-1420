import { box, lathe, mudBox, rod, tube } from '../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../world/bazaar/kit/joinery.js';
import * as P from '../../../world/bazaar/goods/pieces.js';
import { EARTH, TIMBER } from './parts.js';
import { LOW, shop, shops } from './shops.js';
import { buildLoadingYard } from './loadingyard.js';
import { MARKET } from '../layout.js';

const { x0, x1, bay: BAY, bays, wall: WALL, roof: ROOF, yard: YARD } = MARKET;

export function buildMarket(site) {
  for (const b of shops) {
    if (b.trade === 'yard') continue;
    const k = site.kit(`market-${Math.min(4, Math.floor(b.index / 5.3))}`, b.x, b.z, b.heading, `shop${b.side}${b.index}`);
    shop(k, b, { mud: k.rnd.pick(EARTH), wood: k.rnd.pick(TIMBER) });
  }
  ends(site);
  posts(site);
  buildLoadingYard(site);
}

/** Tall posts on the west side, a plate on top of them, and struts. */
function posts(site) {
  const z = -WALL + 0.02,
    at = (x) => site.kit(`market-${Math.min(4, Math.floor((x1 - x) / 23.4))}`, 0, 0, 0, `post${Math.round(x)}`);
  for (let i = 0; i <= bays; i++) {
    const x = x1 - i * BAY,
      inYard = i > YARD.first && i < YARD.first + YARD.count,
      k = at(Math.max(x0, Math.min(x1 - 0.1, x)));
    if (!inYard || i === YARD.first + 2) {
      const foot = inYard ? 0 : LOW + 0.1; // most stand on the shop roofs, one stands free at the mouth of the yard
      k.solid(
        tube(
          [
            [x, foot, z],
            [x + 0.04, (foot + ROOF) / 2, z + 0.02],
            [x, ROOF - 0.2, z],
          ],
          0.095,
          8,
        ),
        { layer: 'log', tint: 0xdccab0, shift: shift(k) },
      );
      for (const s of [-1, 1]) k.solid(rod([x, ROOF - 0.85, z], [x + s * 0.7, ROOF - 0.22, z], 0.045, 6), { layer: 'log', tint: 0xdccab0 });
      if (inYard) {
        k.solid(
          lathe(
            [
              [0.24, 0],
              [0.22, 0.2],
              [0.13, 0.26],
            ],
            10,
          ),
          { layer: 'ground', tint: 0xe8dcc8 },
          x,
          -0.02,
          z,
        );
        k.site.collideCircle(k.f, x, z, 0.2);
      }
    }
    if (i < bays)
      k.solid(rod([x + 0.1, ROOF - 0.2, z], [x - BAY - 0.1, ROOF - 0.19, z], 0.075, 7), {
        layer: 'log',
        tint: 0xdccab0,
        shift: shift(k),
      });
  }
  // lanterns for the evening hang from the poles
  for (const [x, zz] of [
    [150, 1.1],
    [137, -1.2],
    [122, 1.2],
    [106, -5.6],
    [97, -6.4],
    [84, 1.1],
    [70, -1.2],
    [54, 1.0],
  ]) {
    const k = at(x);
    P.lantern(k, x, 3.75, zz, { size: 1.25, kind: 0, rope: 0.45 });
    k.lamp(x, 3.6, zz, { intensity: 20, range: 9, color: 0xffbe88 });
  }
}

/** The two ends of the covered street: mud piers with a timber head, and the end walls of the last shops. */
function ends(site) {
  for (const [x, turn, chunk] of [
    [x1, Math.PI / 2, 'market-0'],
    [x0, -Math.PI / 2, 'market-4'],
  ]) {
    const k = site.kit(chunk, x, 0, turn, `end${x}`),
      mud = EARTH[1];
    for (const s of [-1, 1]) {
      k.solid(
        mudBox(1.0, ROOF + 0.9, 1.1, 0.6, false),
        { layer: 'brickmud', tint: mud, warp: 0.06, shift: shift(k) },
        s * 3.85,
        -0.2,
        -0.45,
      );
      k.solid(
        mudBox(1.12, 0.75, 1.22, 0.5, false),
        { layer: 'ground', tint: 0xe0d4c0, warp: 0.05, shift: shift(k) },
        s * 3.85,
        -0.2,
        -0.45,
      );
      k.collideBox(s * 3.85, -0.45, 1.05, 1.15);
      const high = s > 0 === turn < 0 ? LOW + 0.55 : ROOF + 0.7; // the west shops are low
      k.solid(mudBox(3.7, high + 0.2, 0.5, 0.8, false), { layer: 'mud', tint: mud, warp: 0.07, shift: shift(k) }, s * 6.1, -0.2, -0.3);
      k.collideBox(s * 6.1, -0.9, 3.8, 1.8);
      // the leaves of the market gate, folded back
      k.within(s * 3.2, 0.05, 0.12, s * 0.12).solid(
        box(0.09, 3.2, 1.3, { grain: 'v' }),
        { layer: 'log', tint: 0xd8c8b0, shift: shift(k) },
        0,
        0,
        -1.3,
      );
    }
    for (const z of [-0.12, -0.45, -0.8])
      k.solid(rod([-4.3, ROOF - 0.32, z], [4.3, ROOF - 0.3, z], 0.13, 8), {
        layer: 'log',
        tint: 0xdac8ac,
        shift: shift(k),
      });
    k.solid(mudBox(8.7, 0.75, 1.0, 0.6), { layer: 'mud', tint: mud, warp: 0.08, shift: shift(k) }, 0, ROOF - 0.18 + 0.02, -0.45);
  }
}
