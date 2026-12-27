import { arch, box, C, dome, dot, each, INK, live, shape, stroke } from '../brush.js';
import { battlements, birds, bricks, camel, house, person, poplar, tree, tuft } from './figures.js';

const flag = (x, y, colour, delay) =>
  stroke(`M${x} ${y}V${y - 34}`, INK, 1.6) +
  dot(x, y - 35, 2, C.gold, 0.8) +
  live(
    'flutter',
    shape(
      `M${x} ${y - 33}Q${x + 9} ${y - 37} ${x + 22} ${y - 30}Q${x + 14} ${y - 27} ${x + 22} ${y - 22}Q${x + 9} ${y - 21} ${x} ${y - 20}Z`,
      colour,
      { line: 1.1 },
    ),
    { from: [x, y - 26], delay },
  );

/** Orchards and the domes of the town, far behind its wall. */
function town() {
  const grave =
    shape(box(-22, -118, 34, 30), C.brick, { line: 1.3 }) +
    shape(arch(-5, -90, 13, 22), C.deep, { line: 1 }) +
    stroke('M-20 -112h30', C.turquoise, 3) +
    shape(dome(-5, -118, 32, 30), C.turquoise, { line: 1.3 }) +
    each([-7, 0, 7], (o) => stroke(`M${-5 + o} -119Q${-5 + o * 1.1} -134 -5 -146`, C.white, 0.9, 'opacity=".8"')) +
    stroke('M-5 -148v-8', C.gold, 2);
  return (
    poplar(-150, -70, 96) +
    poplar(-134, -66, 78, { delay: 1 }) +
    poplar(96, -66, 104, { delay: 2 }) +
    poplar(114, -64, 82, { delay: 0.6 }) +
    tree(-172, -56, 26, { delay: 1.4, fruit: C.red }) +
    tree(150, -58, 28, { fruit: C.gold }) +
    tree(40, -84, 22, { delay: 0.8 }) +
    grave +
    birds([
      [20, -160],
      [36, -168, 0.8],
      [50, -158, 0.7],
    ])
  );
}

function houses() {
  const market =
    shape('M-58 -92L-46 -120H46L58 -92Z', C.gold, { line: 1.4 }) +
    each([...Array(12).keys()], (i) => stroke(`M${-50 + i * 9} -93L${-41 + i * 7.4} -119`, C.shade, 1)) +
    stroke('M-58 -92h116', INK, 2) +
    shape(box(-50, -92, 100, 24), C.shade, { line: 1.2 }) +
    each([-42, -26, -10, 6, 22, 38], (x) => shape(`M${x} -68v-17h9v17Z`, C.deep, { line: 0.9 }));
  const washing =
    stroke('M-128 -98Q-112 -90 -96 -100', INK, 1) +
    each(
      [
        [-122, C.red],
        [-112, C.white],
        [-104, C.turquoise],
      ],
      ([x, colour], i) => live('flutter', shape(`M${x} -95h7v11q-4 2 -7 0Z`, colour, { line: 0.9 }), { from: [x, -95], delay: i * 0.4 }),
    );
  return (
    market +
    house(-160, -50, 40, 46, C.groundLight) +
    house(-126, -46, 52, 38) +
    house(-82, -44, 40, 52, C.groundLight) +
    house(64, -46, 46, 48) +
    house(104, -46, 40, 36, C.groundLight) +
    house(136, -44, 34, 46) +
    washing +
    tree(-62, -50, 15, { fruit: C.red }) +
    tree(62, -50, 14, { delay: 1.2 })
  );
}

/** The city wall and its gate, with the caravan coming out. */
function gate() {
  const wall =
    shape('M-186 0L-182 -56H182L186 0Z', C.brick) +
    battlements(-181, -56, 364) +
    bricks(-176, -50, 140, 46) +
    bricks(38, -50, 140, 46) +
    stroke('M-182 -44H-34M34 -44H182', C.shade, 1.4);
  const buttress = (x) =>
    shape(`M${x - 9} 0L${x - 6} -62H${x + 6}L${x + 9} 0Z`, C.mud, { line: 1.3 }) +
    battlements(x - 7, -62, 15, 7) +
    bricks(x - 6, -56, 13, 50);
  const tower = (x) =>
    shape(`M${x - 17} 0L${x - 14} -96H${x + 14}L${x + 17} 0Z`, C.mud) +
    bricks(x - 12, -84, 26, 78, 1.2) +
    battlements(x - 15, -96, 32, 10) +
    stroke(`M${x - 14} -78h28`, C.turquoise, 3) +
    stroke(`M${x - 14} -73h28`, C.lapis, 1.6) +
    shape(arch(x, -44, 9, 17), C.deep, { line: 1 });
  const portal =
    shape(box(-24, -92, 48, 92), C.mud) +
    stroke('M-20 -88H20M-20 -88V0M20 -88V0', C.lapis, 3) +
    each([...Array(8).keys()], (i) => dot(-17 + i * 4.9, -88, 1, C.gold)) +
    shape(arch(0, 0, 33, 74), C.deep) +
    shape(arch(0, 0, 33, 74), 'none', { stroke: C.turquoise, line: 3 }) +
    shape(arch(0, 0, 20, 46), C.rose, { line: 0 }) +
    shape(arch(0, 0, 20, 46), C.gold, { line: 0, more: 'opacity=".55"' });
  return (
    wall +
    each([-150, -110, -70, 70, 110, 150], buttress) +
    tower(-40) +
    tower(40) +
    portal +
    flag(-40, -100, C.red, 0) +
    flag(40, -100, C.turquoise, 0.7)
  );
}

function caravan() {
  const goods =
    shape(box(96, 2, 22, 15), C.lilac, { line: 1.2 }) +
    stroke('M96 9h22M107 2v15', INK, 1) +
    shape('M124 17q-6 -14 3 -19q-3 -5 2 -5h5q5 0 2 5q9 5 3 19Z', C.turquoise, { line: 1.2 }) +
    shape('M146 17q-4 -10 2 -14h8q6 4 2 14Z', C.red, { line: 1.2 });
  return (
    tuft(-168, 14, C.leaf, { flower: C.red }) +
    tuft(172, 12) +
    tuft(60, 24, C.leaf, { flower: C.red }) +
    live(
      'march',
      stroke('M-62 8Q-48 14 -36 2M22 6Q34 14 45 4', INK, 1) +
        person(-66, 24, C.lapis, { carry: 'staff', k: 1.05 }) +
        camel(-6, 25, 0.86) +
        camel(76, 24, 0.82, { coat: C.mud, load: C.lapis, delay: 0.4 }),
      { by: 16 },
    ) +
    goods +
    person(136, 34, C.mint, { hat: C.turquoise, still: true, k: 1.05 })
  );
}

export const layers = [town, houses, gate, caravan];
export const land = { ground: C.ground, light: C.groundLight };
