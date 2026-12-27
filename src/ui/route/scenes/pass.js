import { C, dot, each, INK, live, shape, stroke } from '../brush.js';
import { birds, camel, person, tree, tuft } from './figures.js';
import { crag } from './rocks.js';

const BROOK = 'M8 -112C-6 -86 20 -68 4 -48C-10 -30 14 -14 2 4C-6 18 16 26 10 44';

function peaks() {
  return (
    shape('M-44 -40Q-46 -150 0 -178Q46 -150 48 -40Z', C.gold, { line: 0 }) +
    dot(4, -132, 14, C.groundLight) +
    crag(-132, -20, 116, 150, C.violet, 0.4) +
    crag(-72, -22, 104, 176, C.lilac, 0.4) +
    crag(134, -20, 112, 158, C.turquoise, -0.4) +
    crag(78, -22, 104, 186, C.rose, -0.4) +
    birds([
      [-12, -166],
      [4, -174, 0.8],
    ])
  );
}

function cliffs() {
  return (
    crag(-150, -6, 92, 112, C.rose, 0.3) +
    crag(-88, -4, 92, 138, C.turquoise, 0.5) +
    crag(154, -6, 90, 104, C.violet, -0.3) +
    crag(90, -4, 96, 132, C.mint, -0.55)
  );
}

function brook() {
  return (
    shape('M-60 0Q-30 -30 -6 -112H16Q22 -40 66 0Q40 22 52 46H-34Q-24 20 -60 0Z', C.steppe, { line: 1.2 }) +
    stroke(BROOK, INK, 12) +
    stroke(BROOK, C.lapis, 9.6) +
    live('run', stroke(BROOK, C.white, 1.5, 'stroke-dasharray="11 9"')) +
    live('run', stroke('M12 -100C2 -84 24 -68 9 -46C-5 -28 18 -14 7 4', C.white, 1, 'stroke-dasharray="6 12" opacity=".7"'), {
      time: 3,
    }) +
    each(
      [
        [-12, -22],
        [22, -34],
        [-2, -74],
        [20, 12],
      ],
      ([x, y]) => dot(x, y, 3.4, C.groundLight, 1.1),
    ) +
    crag(-58, 8, 60, 74, C.lilac, 0.5) +
    crag(62, 8, 62, 82, C.rose, -0.5) +
    tuft(-26, 6, C.leaf, { flower: C.red }) +
    tuft(34, 2)
  );
}

function travellers() {
  const willow = tree(-112, 26, 20, { delay: 0.4 }) + tree(120, 28, 18, { delay: 1.3, fruit: C.red });
  const snake = live(
    'nod',
    shape('M150 30q-5 -9 5 -10h18q9 2 7 10Z', C.lilac, { line: 1.2 }) +
      stroke('M156 18q6 -7 11 -1t11 -1q3 -6 -2 -8', INK, 3.8) +
      stroke('M156 18q6 -7 11 -1t11 -1q3 -6 -2 -8', C.gold, 2.2) +
      dot(175, 7, 0.8, INK),
    {
      from: [160, 28],
    },
  );
  const line =
    stroke('M-68 12Q-56 18 -46 8M8 10Q20 18 29 8', INK, 1) +
    person(-72, 28, C.red, { carry: 'staff', k: 1.02 }) +
    camel(-16, 29, 0.8) +
    camel(58, 28, 0.78, { coat: C.mud, load: C.lapis, delay: 0.4 });
  return (
    crag(-164, 24, 66, 62, C.mint, 0.3) +
    crag(172, 26, 50, 50, C.turquoise, -0.2) +
    willow +
    snake +
    live('march', line, { by: 18 }) +
    tuft(-138, 32, C.leaf, { flower: C.red }) +
    tuft(98, 36)
  );
}

export const layers = [peaks, cliffs, brook, travellers];
export const land = { ground: C.ground, light: C.groundLight };
