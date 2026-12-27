import { arch, at, box, C, dot, each, INK, live, rnd, shape, steps, stroke } from '../brush.js';
import { battlements, bricks, camel, person, tuft } from './figures.js';

const spark = (x, y, r, fill) =>
  shape(
    `M${x} ${y - r}L${x + r * 0.28} ${y - r * 0.28}L${x + r} ${y}L${x + r * 0.28} ${y + r * 0.28}L${x} ${y + r}L${x - r * 0.28} ${
      y + r * 0.28
    }L${x - r} ${y}L${x - r * 0.28} ${y - r * 0.28}Z`,
    fill,
    { line: 0 },
  );

/** A round of night sky stands over the inn. */
function night() {
  const stars = each([...Array(84).keys()], (i) => {
    // the golden angle spreads them without rows and without crowds
    const a = 0.1 + ((i * 2.39996) % 2.94),
      d = 0.3 + 0.63 * Math.sqrt((i + 0.5) / 84),
      big = i % 7 === 0;
    const x = Math.cos(a) * 166 * d,
      y = -14 - Math.sin(a) * 178 * d;
    const star = big ? spark(x, y, rnd(4, 6.5), i % 4 ? C.white : C.gold) : dot(x, y, rnd(0.8, 1.7).toFixed(1), i % 3 ? C.white : C.gold);
    return i % 2 ? star : live('twinkle', star, { from: [x, y], delay: (i * 0.7) % 5 });
  });
  const milky = each([...Array(130).keys()], (i) => {
    const k = i / 130,
      off = (rnd(-9, 9) + rnd(-9, 9)) * Math.sin(k * 3.1);
    return dot(-138 + k * 216, -64 - Math.sin(k * 2.1) * 122 + off, 0.45 + (i % 3) * 0.3, i % 4 ? C.lilac : C.white);
  });
  const moon = live('moonrise', dot(92, -128, 17, C.gold, 0) + dot(85, -133, 14.5, C.night));
  const hills = shape('M-172 -8Q-150 -40 -112 -34Q-70 -58 -30 -40Q20 -62 66 -38Q120 -56 172 -8Z', '#24376f', { line: 1.2 });
  return (
    shape('M-172 -6C-196 -128 -112 -206 0 -208C112 -206 196 -128 172 -6Z', C.night, { stroke: C.gold, line: 3.4 }) +
    shape('M-164 -6C-186 -122 -106 -198 0 -200C106 -198 186 -122 164 -6', 'none', { stroke: C.turquoise, line: 1.2 }) +
    milky +
    stars +
    moon +
    hills
  );
}

function walls() {
  const niche = (x) => shape(arch(x, -4, 13, 44), C.mud, { line: 1.1 }) + shape(arch(x, -4, 7.5, 30), C.shade, { line: 0.8 });
  const tower = (x) =>
    shape(`M${x - 16} 0L${x - 12} -88H${x + 12}L${x + 16} 0Z`, C.brick) +
    bricks(x - 11, -76, 23, 70, 1.2) +
    battlements(x - 13, -88, 27, 9) +
    each([-70, -62], (y) => stroke(`M${x - 12} ${y}h24`, y === -70 ? C.turquoise : C.lapis, 2.4)) +
    each([0, 1, 2], (i) => stroke(`M${x - 12} ${-28 - i * 9}l6 -6l6 6l6 -6l6 6`, C.shade, 1.4));
  return (
    shape(box(-138, -64, 276, 64), C.brick) +
    battlements(-137, -64, 276, 10) +
    stroke('M-138 -56H138', C.shade, 1.6) +
    each([-114, -96, -78, -60, 60, 78, 96, 114], niche) +
    bricks(-136, -54, 272, 8, 1.4) +
    tower(-138) +
    tower(138)
  );
}

function portal() {
  const girih = each(steps(9, -30, 30), (x) => stroke(`M${x - 3.7} -121l3.700 -4l3.700 4l-3.700 4Z`, C.turquoise, 1.4));
  const side = (x) => each(steps(9, -8, -100), (y) => stroke(`M${x - 3} ${y}l3 -4l3 4l-3 4Z`, C.turquoise, 1.3));
  const lamp =
    stroke('M0 -90V-64', INK, 1.1) +
    live(
      'glow',
      dot(0, -55, 24, C.gold, 0).replace('/>', ' opacity=".28"/>') + dot(0, -55, 14, C.gold, 0).replace('/>', ' opacity=".4"/>'),
    ) +
    shape('M-5 -62h10l3 8q-8 11 -16 0Z', C.gold, { line: 1.2 }) +
    stroke('M-7 -55h14', C.red, 1.4);
  return (
    shape(box(-44, -132, 88, 132), C.brick) +
    battlements(-43, -132, 88, 9) +
    bricks(-40, -112, 80, 108, 0.7) +
    shape(box(-37, -127, 74, 12), C.lapis, { line: 1 }) +
    girih +
    shape(box(-41, -112, 9, 110), C.lapis, { line: 1 }) +
    shape(box(32, -112, 9, 110), C.lapis, { line: 1 }) +
    side(-36.5) +
    side(36.5) +
    shape(arch(0, 0, 58, 104), C.deep) +
    shape(arch(0, 0, 58, 104), 'none', { stroke: C.gold, line: 2.4 }) +
    shape(arch(0, 0, 30, 50), C.gold) +
    shape(arch(0, 0, 30, 50), 'none', { stroke: C.red, line: 1.6 }) +
    shape('M-13 0V-34q6 -10 10 -12V0Z', C.shade, { line: 1 }) +
    lamp
  );
}

function court() {
  const rug =
    shape('M58 30L74 14H142L134 30Z', C.red, { line: 1.3 }) +
    stroke('M65 27L77 17H136L131 27Z', C.gold, 1.2) +
    stroke('M92 22h6M104 22h6M116 22h6', C.white, 1.6);
  const seated = (x, y, coat, hat) =>
    at(
      x,
      y,
      shape('M-9 0Q-10 -9 -5 -14Q0 -17 5 -14Q10 -9 9 0Z', coat, { line: 1.1 }) +
        dot(0, -18, 3.5, C.rose, 0.9) +
        shape('M-5 -19Q-5 -26 0 -26.500Q6 -26 5 -19Q0 -21.500 -5 -19Z', hat, { line: 0.9 }) +
        stroke('M-6 -6Q0 -3 6 -6', INK, 1),
    );
  const tea =
    shape('M101 19q-5 -7 0 -9h6q5 2 0 9Z', C.turquoise, { line: 1 }) +
    stroke('M108 13l4 -3', C.turquoise, 1.8) +
    live('steam', stroke('M104 8q-3 -4 0 -7t0 -7', C.white, 1.3, 'opacity=".8"'), { from: [104, 8] });
  const windlass =
    shape('M-46 20q0 -12 16 -12t16 12v8q-16 7 -32 0Z', C.mud, { line: 1.3 }) +
    shape('M-44 18q14 -9 28 0q-14 7 -28 0Z', C.deep, { line: 1 }) +
    stroke('M-46 14V-10M-14 14V-10M-49 -9H-11', C.shade, 2.6) +
    stroke('M-30 -9V12', INK, 1);
  return (
    camel(-140, 20, 0.84, { pose: 'lie', load: C.turquoise }) +
    camel(-92, 27, 0.8, { pose: 'lie', coat: C.mud }) +
    windlass +
    rug +
    seated(86, 22, C.lapis, C.white) +
    seated(122, 23, C.mint, C.red) +
    tea +
    person(28, 26, C.lilac, { carry: 'staff', k: 1.05 }) +
    tuft(-60, 36) +
    tuft(160, 22)
  );
}

export const layers = [night, walls, portal, court];
export const land = { ground: '#c39a86', light: '#d3ae98' };
