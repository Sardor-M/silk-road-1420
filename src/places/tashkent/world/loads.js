import { box, lathe, tube } from '../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../world/bazaar/kit/joinery.js';
import * as P from '../../../world/bazaar/goods/pieces.js';
import { load } from './load.js';
import { waterskin } from './packs.js';
import { POND } from './pond.js';

/** Camels lying in line south of the way, waiting for their loads. */
export const WAITING = [
  { x: 19.4, z: -9.0, heading: -1.75, size: 1.02, coat: 'rust', gear: ['halter', 'cloth'] },
  { x: 12.6, z: -8.9, heading: -1.35, size: 0.96, coat: 'sand', gear: ['halter', 'cloth', 'bales'] },
  { x: 5.6, z: -9.2, heading: -1.7, size: 1.0, coat: 'dark', gear: ['halter', 'cloth'] },
];
/** Families and drivers saying goodbye: middle of the group. */
export const GOODBYES = [
  { x: 28.6, z: 3.2, turn: 0.5, count: 5 },
  { x: 12.4, z: 2.4, turn: 1.9, count: 4 },
  { x: 1.2, z: 3.4, turn: 0.2, count: 4 },
  { x: 22.6, z: -7.4, turn: 2.6, count: 4 },
];

/** What a caravan takes along: bales in rows, saddles, skins filled at the pond, the bundles of the travellers. */
export function buildLoads(site) {
  const k = site.kit('square-goods', 0, 0, 0, 'loads'),
    r = k.rnd;
  const row = (x, z, turn, n, high) => {
    const m = k.within(x, 0, z, turn);
    for (let j = 0; j < high; j++)
      for (let i = 0; i < n - j; i++)
        if (!j || r.chance(0.8)) load(m, (i - (n - j - 1) / 2) * 1.06, j * 0.52, r.around(0, 0.07), r.around(0, 0.09));
    m.collideBox(0, 0, n * 1.06, 0.9);
  };
  for (const place of [
    [16.0, -11.6, 0.05, 6, 2],
    [8.8, -11.9, -0.06, 5, 1],
    [2.4, -11.4, 0.08, 3, 2],
    [37.2, -6.7, -0.1, 4, 2],
    [39.6, -8.6, 0.1, 3, 3],
    [40.2, 9.6, Math.PI, 4, 2],
    [-8.6, -11.5, Math.PI / 2, 3, 2],
  ])
    row(...place);
  for (const { x, z, heading, gear } of WAITING)
    if (!gear.includes('bales'))
      for (const s of [-1, 1]) load(k.within(x, 0, z, heading), s * 1.25, 0, -0.1, Math.PI / 2 + r.around(0, 0.1));

  const tack = k.within(29.6, 0, -6.6, 0.25);
  tack.solid(box(3.2, 0.014, 1.5, { bevel: 0.004 }), { layer: 'stripes', tint: 0xe0c8a8 }, 0, 0.004, 0);
  for (let i = 0; i < 4; i++) P.saddle(tack, (i - 1.5) * 0.78, 0.0, -0.1, { turn: r.around(0, 0.3) });
  for (const x of [-1.2, 0.1, 1.1]) coil(tack, x, 0.02, 0.55);
  tack.collideBox(0, 0, 3.1, 1.3);

  const pond = k.within(POND.x + POND.w / 2, 0, POND.z);
  for (let i = 0; i < 6; i++)
    waterskin(pond, 1.45 + r.around(0, 0.1), 0, -2.6 + i * 0.62, Math.PI / 2 + r.around(0, 0.2), {
      full: i === 5 ? 0.35 : r.range(0.85, 1.05),
    });
  waterskin(pond, 0.42, 0.34, -1.5, Math.PI / 2, { full: 0.6 });
  pond.collideBox(1.45, -1.05, 0.9, 3.8);
  P.jar(pond, 0.5, 0.34, -0.7, { h: 0.5, kind: 0 });
  P.bowl(pond, 0.45, 0.34, -2.2, {});

  for (const { x, z, turn } of GOODBYES) {
    const m = k.within(x, 0, z, turn);
    for (let i = 0; i < 2; i++) bundle(m, 1.5 + r.around(0, 0.12), 0.5 - i * 0.62);
    P.lidBasket(m, 1.95, 0, 0.1, { r: 0.21, h: 0.42 });
    m.collideCircle(1.65, 0.2, 0.55);
  }
}

/** Things for the road tied up in a square of cloth. */
function bundle(k, x, z) {
  const style = {
      layer: k.rnd.pick(['ikat', 'stripes', 'cloth']),
      tint: k.rnd.pick([0xffffff, 0xd8a070, 0xb84438, 0x5a8a9a]),
      shift: shift(k),
    },
    turn = k.rnd.next() * 6;
  k.solid(
    lathe(
      [
        [0, 0],
        [0.2, 0.01],
        [0.27, 0.1],
        [0.25, 0.22],
        [0.13, 0.32],
        [0.05, 0.36],
        [0.05, 0.39],
        [0, 0.4],
      ],
      14,
      { wobble: 0.1, seed: k.rnd.range(0, 40) },
    ),
    style,
    x,
    0,
    z,
    turn,
  );
  for (const a of [0.4, 2.0, 3.6, 5.2])
    k.solid(
      tube(
        [
          [0, 0.36, 0],
          [Math.cos(a) * 0.1, 0.43, Math.sin(a) * 0.1],
          [Math.cos(a) * 0.17, 0.36, Math.sin(a) * 0.17],
        ],
        (t) => 0.035 - 0.02 * t,
        6,
      ),
      style,
      x,
      0,
      z,
    );
}
/** A rope laid in rings. */
function coil(k, x, y, z) {
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 10) * Math.PI * 2,
      q = 0.17 - (i % 10) * 0.001 - Math.floor(i / 10) * 0.012;
    pts.push([x + Math.cos(a) * q, y + 0.015 + (i / 40) * 0.07, z + Math.sin(a) * q]);
  }
  k.detail(tube(pts, 0.014, 5), { layer: 'sack', tint: 0xc0a070 });
}
