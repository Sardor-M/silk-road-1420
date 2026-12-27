import { arch, at, box, C, dome, dot, each, INK, live, rnd, shape, steps, stroke } from '../brush.js';
import { bricks, camel, person, tuft } from './figures.js';

const DUST = ['#c18a5c', '#d0a06a', '#e0b983', '#d6a872'];

/** The wall of dust, painted as Persian painters paint clouds. */
function storm() {
  const puff = ([x, y, r], i, tone) =>
    live(
      'roll',
      dot(x, y, r, DUST[(tone + i) % 4], 1.4) +
        stroke(
          `M${x - r * 0.46} ${y + r * 0.1}a${r * 0.45} ${r * 0.42} 0 1 1 ${r * 0.5} ${r * 0.4}a${r * 0.25} ${r * 0.25} 0 1 1 ${
            r * 0.14
          } ${-r * 0.36}`,
          C.shade,
          1.3,
        ),
      { from: [x, y], delay: i * 1.1, time: 7 + (i % 3) },
    );
  const back = [
    [-150, -96, 26],
    [-116, -122, 32],
    [-72, -142, 36],
    [-24, -150, 40],
    [28, -148, 38],
    [76, -138, 36],
    [120, -116, 32],
    [152, -92, 24],
  ];
  const front = [
    [-168, -74, 20],
    [-132, -84, 26],
    [-90, -94, 30],
    [-44, -100, 32],
    [6, -102, 34],
    [56, -98, 32],
    [102, -88, 28],
    [146, -76, 24],
  ];
  const rays = each(steps(12, 0, 330), (a) => `<g transform="rotate(${a} 112 -168)">${stroke('M112 -187v-6', C.gold, 2)}</g>`);
  return (
    dot(112, -168, 15, C.gold, 1.4) +
    live('glint', rays) +
    each(back, (it, i) => puff(it, i, 0)) +
    each(front, (it, i) => puff(it, i, 2)) +
    shape(box(-186, -78, 372, 24), C.steppe, { line: 0 })
  );
}

function grassland() {
  const gazelle = (x, y, delay) =>
    live(
      'bound',
      live(
        'hop',
        at(
          x,
          y,
          stroke('M-7 0L-5 -8M7 0L5 -8M-10 -2L-4 -8M10 -1L6 -8', INK, 1.1) +
            shape('M-8 -8Q-9 -14 0 -14Q8 -14 8 -9Q0 -6 -8 -8Z', C.brick, { line: 1 }) +
            stroke('M-7 -12L-11 -18', C.brick, 3) +
            dot(-12, -19, 2.2, C.brick, 0.9) +
            stroke('M-11 -21l1 -6M-13 -21l-1 -6', INK, 1),
        ),
        { delay },
      ),
      { delay },
    );
  return (
    shape('M-196 -20L-190 -62Q-130 -74 -70 -64T60 -66T190 -60L196 -20Z', C.steppe) +
    stroke('M-180 -50q40 -10 80 -2M-60 -52q50 -8 100 0M70 -46q50 -10 100 -2M-150 -36q40 -8 90 0M20 -34q60 -8 130 0', '#b79c4e', 1.2) +
    each([...Array(26).keys()], () => {
      const x = rnd(-180, 180),
        y = rnd(-56, -24);
      return live('sway', tuft(x, y, rnd() > 0.4 ? '#9a8a3c' : C.leaf, { k: 0.8 }), { from: [x, y], delay: rnd(0, 4), by: 5 });
    }) +
    gazelle(-140, -30, 0) +
    gazelle(-112, -36, 0.3) +
    gazelle(-164, -40, 0.6)
  );
}

/** The domed cistern that kept snow water cool. */
function well() {
  const half = (k) => 58 * Math.sqrt(1 - k * k * 0.92),
    courses = steps(9, 0.08, 0.9);
  const ring = (k) => stroke(`M${-half(k)} ${-38 - 66 * k}Q0 ${-30 - 66 * k} ${half(k)} ${-38 - 66 * k}`, C.shade, 1);
  const joints = each(courses, (k, i) =>
    each(steps(9 - i * 0.7, -0.8, 0.8), (u) =>
      stroke(`M${(half(k) * (u + (i % 2) * 0.08)).toFixed(1)} ${(-34 - 66 * k + 5 * (1 - u * u)).toFixed(1)}v-4.500`, C.shade, 0.9),
    ),
  );
  return (
    shape(dome(0, -38, 116, 72), C.brick) +
    each(courses, ring) +
    joints +
    dot(0, -110, 3.4, C.mud, 1.2) +
    shape('M-68 0L-64 -42H64L68 0Z', C.mud) +
    bricks(-60, -36, 122, 34, 1.1) +
    shape(box(-28, -74, 56, 74), C.brick) +
    stroke('M-24 -70H24V0M-24 -70V0', C.gold, 1.4) +
    bricks(-23, -68, 46, 12, 1.6) +
    shape(arch(0, 0, 36, 58), C.deep) +
    shape(arch(0, 0, 36, 58), 'none', { stroke: C.turquoise, line: 2.4 }) +
    each(steps(5, 0, 1), (k) => stroke(`M${-13 + k * 5} ${-2 - k * 14}H${13 - k * 5}`, C.white, 1.1, `opacity="${0.8 - k * 0.6}"`))
  );
}

function travellers() {
  const trough = shape('M46 14L50 3H92L96 14Z', C.shade, { line: 1.3 }) + stroke('M52 6.500H90', C.lapis, 3.6);
  const thorn = (x, y) => tuft(x, y, '#8a7a3a', { k: 1.4 }) + tuft(x + 8, y + 2, '#9a8a3c', { k: 1.1 });
  const tumble = live(
    'tumble',
    live(
      'spin',
      dot(0, -8, 8, 'none', 1.2) + stroke('M-7 -10Q0 -16 7 -7M-6 -4Q2 -12 6 -13M-2 -15Q-4 -6 4 -2M-8 -8Q0 -2 7 -6', '#8a7a3a', 1.2),
      { from: [0, -8] },
    ),
  );
  return (
    thorn(-172, 14) +
    thorn(168, 18) +
    trough +
    camel(124, 17, 0.84, { pose: 'stand', load: C.lapis }) +
    camel(-116, 20, 0.84, { pose: 'lie', coat: C.mud }) +
    person(32, 18, C.red, { carry: 'jar', k: 1.1, still: true }) +
    person(-66, 24, C.lapis, { carry: 'staff', k: 1.1 }) +
    at(-30, 34, tumble) +
    tuft(-20, 28, C.leaf, { flower: C.red })
  );
}

export const layers = [storm, grassland, well, travellers];
export const land = { ground: C.steppe, light: '#e6d29a' };
