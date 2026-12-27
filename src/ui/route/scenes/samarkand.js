import { arch, at, box, C, dome, dot, each, live, poly, shape, steps, stroke } from '../brush.js';
import { birds, bricks, camel, person, poplar, tree, tuft } from './figures.js';

const star = (x, y, r, fill) =>
  shape(
    poly(
      Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2,
          q = i % 2 ? r * 0.55 : r;
        return [x + Math.cos(a) * q, y + Math.sin(a) * q];
      }),
    ),
    fill,
    { line: 0.8 },
  );
const lozenges = (x, y, w, colour) =>
  each(steps(Math.round(w / 7), x + 3.5, x + w - 3.5), (cx) => stroke(`M${cx - 3} ${y}l3 -3.500l3 3.500l-3 3.500Z`, colour, 1.1));

/** A ribbed dome on a drum with a band of tiles. */
function ribbed(x, y, w, h) {
  const r = w / 2;
  const ribs = each(steps(9, -0.86, 0.86), (u) =>
    stroke(
      `M${x + u * r} ${y - 1}C${x + u * r * 1.16} ${y - h * 0.45} ${x + u * r * 0.66} ${y - h * 0.84} ${x} ${y - h + 2}`,
      Math.abs(u) < 0.2 ? C.white : C.mint,
      1.1,
      'opacity=".85"',
    ),
  );
  const shine = live(
    'glint',
    stroke(
      `M${x - r * 0.62} ${y - h * 0.2}C${x - r * 0.74} ${y - h * 0.5} ${x - r * 0.5} ${y - h * 0.74} ${x - r * 0.2} ${y - h * 0.88}`,
      '#fffdf4',
      4.4,
    ),
    { delay: x > 0 ? 1.6 : 0 },
  );
  const band = each(steps(Math.round(w / 6), x - r + 5, x + r - 5), (cx, i) =>
    i % 2 ? dot(cx, y + 9.5, 1.1, C.gold) : stroke(`M${cx - 3} ${y + 9.5}l3 -3l3 3l-3 3Z`, C.white, 1),
  );
  return (
    shape(box(x - r * 0.88, y, w * 0.88, 26), C.brick, { line: 1.3 }) +
    shape(box(x - r * 0.88, y + 4, w * 0.88, 11), C.lapis, { line: 1 }) +
    band +
    lozenges(x - r * 0.82, y + 20.5, w * 0.82, C.turquoise) +
    shape(dome(x, y, w, h), C.turquoise) +
    ribs +
    shine +
    stroke(`M${x} ${y - h}v-13`, C.gold, 2.4) +
    dot(x, y - h - 5, 2.6, C.gold, 0.9) +
    dot(x, y - h - 11, 1.7, C.gold, 0.8)
  );
}

function gardens() {
  const old = shape(box(-22, -156, 44, 30), C.brick, { line: 1.2 }) + shape(dome(0, -156, 46, 44), '#6fb9b4', { line: 1.3 });
  return (
    poplar(-186, -8, 118) +
    poplar(-170, -4, 92, { delay: 1 }) +
    poplar(186, -8, 122, { delay: 0.6 }) +
    poplar(170, -4, 94, { delay: 1.7 }) +
    tree(-150, -10, 26, { fruit: C.red }) +
    tree(152, -10, 27, { fruit: C.gold, delay: 1.2 }) +
    old +
    birds([
      [-60, -206],
      [-44, -214, 0.8],
      [-30, -204, 0.7],
    ])
  );
}

function halls() {
  const wing = (from) => {
    const niches = [from + 14, from + 38];
    return (
      shape(box(from, -100, 78, 100), C.brick) +
      bricks(from + 2, -96, 74, 92, 0.6) +
      stroke(`M${from} -96h78M${from} -50h78`, C.lapis, 2.6) +
      each(
        niches,
        (x) =>
          shape(arch(x, -2, 19, 42), C.lapis, { line: 1.3 }) +
          shape(arch(x, -2, 12, 30), C.deep, { line: 0.9 }) +
          shape(arch(x, -55, 19, 36), C.turquoise, { line: 1.3 }) +
          shape(arch(x, -55, 11, 24), C.deep, { line: 0.9 }) +
          dot(x, -82, 1.4, C.white),
      ) +
      lozenges(from + 1, -103, 76, C.turquoise)
    );
  };
  return ribbed(-96, -124, 62, 58) + ribbed(96, -124, 62, 58) + wing(-134) + wing(56);
}

function minaret(x) {
  const bands = each([...Array(9).keys()], (i) => {
    const y = -18 - i * 20,
      w = 12.5 - i * 0.35;
    return (
      stroke(
        `M${x - w} ${y}L${x} ${y - 10}L${x + w} ${y}M${x - w} ${y - 8}L${x} ${y - 18}L${x + w} ${y - 8}`,
        i % 2 ? C.lapis : C.turquoise,
        2.4,
      ) + dot(x, y - 3, 1.5, C.white)
    );
  });
  return (
    shape(`M${x - 15} 0L${x - 10} -196H${x + 10}L${x + 15} 0Z`, C.brick) +
    bands +
    shape(`M${x - 10} -196L${x - 15} -208H${x + 15}L${x + 10} -196Z`, C.lapis, { line: 1.3 }) +
    stroke(`M${x - 13} -203h26`, C.gold, 1.4) +
    shape(box(x - 11, -216, 22, 8), C.brick, { line: 1.2 })
  );
}

/** The portal of the madrasa, with the stars its founder loved. */
function portal() {
  const rim = each(steps(15, -178, -10), (y) =>
    each([-60, 60], (x) => stroke(`M${x - 3.5} ${y}l3.500 -5l3.500 5l-3.500 5Z`, C.turquoise, 1.2) + dot(x, y, 1, C.gold)),
  );
  const top = each(steps(16, -54, 54), (x) => stroke(`M${x - 3.6} -187l3.600 -3.500l3.600 3.500l-3.600 3.500Z`, C.white, 1.1));
  const sky = [
    [-38, -152, 8],
    [38, -152, 8],
    [-24, -164, 5.5],
    [24, -164, 5.5],
    [-46, -134, 5],
    [46, -134, 5],
    [0, -168, 5],
  ];
  const vault = [
    [0, -118, 7],
    [-17, -98, 6],
    [17, -98, 6],
    [0, -88, 6.5],
    [-24, -76, 4.5],
    [24, -76, 4.5],
    [-10, -130, 3.5],
    [10, -130, 3.5],
  ];
  return (
    minaret(-146) +
    minaret(146) +
    shape(box(-68, -196, 136, 196), C.lapis) +
    stroke('M-65 -193H65', C.gold, 1.5) +
    top +
    rim +
    shape(box(-52, -178, 104, 178), C.brick) +
    shape(box(-48, -174, 96, 56), C.lapis, { line: 1 }) +
    each(sky, ([x, y, r], i) => live('twinkle', star(x, y, r, i % 2 ? C.turquoise : C.gold), { from: [x, y], delay: i * 0.8 })) +
    shape(arch(0, 0, 84, 150), C.deep) +
    shape(arch(0, 0, 84, 150), 'none', { stroke: C.gold, line: 3 }) +
    shape(arch(0, 0, 74, 138), 'none', { stroke: C.turquoise, line: 1.4 }) +
    each(vault, ([x, y, r]) => star(x, y, r, C.white)) +
    shape(box(-25, -66, 50, 66), C.brick, { line: 1.2 }) +
    stroke('M-21 -62H21V0M-21 -62V0', C.turquoise, 2) +
    shape(arch(0, 0, 31, 54), C.gold) +
    shape(arch(0, 0, 31, 54), 'none', { stroke: C.red, line: 1.5 }) +
    shape('M-13 0V-36q7 -12 11 -14V0Z', C.shade, { line: 1 })
  );
}

function square() {
  const stall = (x, cloth, stripe) =>
    at(
      x,
      24,
      stroke('M-22 0V-32M22 0V-32', C.shade, 2.2) +
        shape(box(-20, -12, 40, 12), C.shade, { line: 1.1 }) +
        each(steps(5, -15, 15), (dx, i) => dot(dx, -14, 3.6, [C.red, C.gold, C.green][i % 3], 0.9)) +
        live(
          'flutter',
          shape('M-28 -30L-20 -43H20L28 -30Q21 -25 14 -30Q7 -25 0 -30Q-7 -25 -14 -30Q-21 -25 -28 -30Z', cloth, { line: 1.2 }) +
            stroke('M-14 -30L-10 -43M0 -30V-43M14 -30L10 -43', stripe, 2),
          { from: [0, -40], delay: x * 0.01 },
        ),
    );
  return (
    stall(-126, C.red, C.white) +
    stall(128, C.turquoise, C.gold) +
    camel(66, 30, 0.76, { load: C.lapis, pose: 'stand' }) +
    person(-88, 30, C.mint, { hat: C.turquoise, still: true }) +
    person(-44, 34, C.lapis, { carry: 'staff', k: 1.05 }) +
    person(-20, 32, C.red, { delay: 0.6 }) +
    person(26, 34, C.lilac, { carry: 'jar', delay: 0.3 }) +
    person(96, 34, C.gold, { hat: C.red, still: true, sash: C.red }) +
    tuft(-172, 28, C.leaf, { flower: C.red }) +
    tuft(176, 28)
  );
}

export const layers = [gardens, halls, portal, square];
export const land = { ground: C.ground, light: C.groundLight };
