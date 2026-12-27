import { at, box, C, dot, each, INK, live, rnd, shape, steps, stroke } from '../brush.js';

const FINE = 1.1;

/** A slim poplar with its leaves combed upwards. (x, y) is the foot. */
export const poplar = (x, y, h = 70, { delay = 0 } = {}) =>
  live(
    'sway',
    stroke(`M${x} ${y}V${y - h * 0.3}`, C.shade, 3) +
      shape(
        `M${x} ${y - h}C${x + h * 0.2} ${y - h * 0.62} ${x + h * 0.15} ${y - h * 0.2} ${x} ${y - h * 0.16}C${x - h * 0.15} ${
          y - h * 0.2
        } ${x - h * 0.2} ${y - h * 0.62} ${x} ${y - h}Z`,
        C.leaf,
        { line: 1.4 },
      ) +
      each([0.27, 0.36, 0.45, 0.54, 0.63, 0.72, 0.81], (k, i) => {
        const w = h * 0.085 * (k > 0.7 ? 0.6 : 1),
          side = i % 2 ? 1 : -1,
          tip = y - h * (k + 0.05);
        return (
          stroke(`M${x - w} ${tip}L${x} ${y - h * k}L${x + w} ${tip}`, C.mint, FINE) +
          stroke(`M${x + side * w * 0.9} ${y - h * (k - 0.015)}l${side * 3} -5`, C.green, FINE)
        );
      }),
    { from: [x, y], delay, by: 1.2 },
  );

/** A round garden tree with fruit in it. */
export function tree(x, y, r = 24, { delay = 0, fruit = null } = {}) {
  const crown = [
    [0, -1.75, 0.62],
    [-0.62, -1.42, 0.5],
    [0.62, -1.4, 0.52],
    [-0.36, -1.02, 0.46],
    [0.4, -1, 0.46],
    [0, -1.3, 0.6],
  ];
  const leaf = (cx, cy, k) => {
    const px = x + cx * r,
      py = y + cy * r,
      q = k * r;
    return (
      dot(px, py, q.toFixed(1), rnd() > 0.5 ? C.leaf : C.green, 1.2) +
      stroke(`M${px - q * 0.5} ${py - q * 0.1}q${q * 0.24} ${-q * 0.4} ${q * 0.5} 0t${q * 0.5} 0`, C.mint, FINE)
    );
  };
  const fruits = fruit ? each(crown, ([cx, cy], i) => dot(x + cx * r + (i % 2 ? 4 : -4), y + cy * r + 4, 1.9, fruit, 0.7)) : '';
  const trunk = `M${x - 2} ${y}C${x - 4} ${y - r * 0.5} ${x + 1} ${y - r * 0.8} ${x} ${y - r}M${x - 1} ${y - r * 0.6}L${
    x + r * 0.3
  } ${y - r}`;
  return live('sway', stroke(trunk, C.shade, 3.6) + each(crown, (it) => leaf(...it)) + fruits, { from: [x, y], delay, by: 1.6 });
}

export const tuft = (x, y, color = C.leaf, { flower = null, k = 1 } = {}) =>
  stroke(
    `M${x - 5 * k} ${y - 9 * k}Q${x - 2 * k} ${y - 5 * k} ${x} ${y}Q${x} ${y - 7 * k} ${x + k} ${y - 13 * k}M${x} ${y}Q${
      x + 3 * k
    } ${y - 5 * k} ${x + 7 * k} ${y - 8 * k}`,
    color,
    1.4,
  ) + (flower ? dot(x + k, y - 14 * k, 2, flower, 0.6) + dot(x - 5 * k, y - 10 * k, 1.6, C.white, 0.6) : '');

/** Rounded battlements along the top of a wall that begins at (x, y). */
export const battlements = (x, y, w, step = 11, fill = C.mud) =>
  each(
    Array.from({ length: Math.floor(w / step) }, (_, i) => x + i * step),
    (left) => shape(`M${left + 1} ${y}v-6q${step * 0.36} -6 ${step * 0.73} 0v6Z`, fill, { line: FINE }),
  );

/** Short lines of brick, denser where the wall is worn. */
export const bricks = (x, y, w, h, amount = 1) =>
  stroke(
    each(Array.from({ length: Math.round((w * h * amount) / 90) }), () => {
      const row = Math.floor(rnd(0, h / 6)),
        left = x + rnd(1, w - 10);
      return `M${left.toFixed(1)} ${(y + 4 + row * 6).toFixed(1)}h${rnd(4, 9).toFixed(1)}`;
    }),
    C.shade,
    0.9,
    'opacity=".75"',
  );

/** A person in a long coat, turned to the left. carry: 'staff', 'pole', 'jar' or nothing. */
export function person(x, y, coat, { hat = C.white, carry = null, k = 1, sash = C.gold, delay = 0, still = false } = {}) {
  const held =
    {
      staff: stroke('M-9 -23L-11 1', C.shade, 1.8),
      pole: stroke('M-9 -44L-19 20', C.shade, 2),
      jar: shape('M-4 -37q-4 -7 0 -9h7q4 3 0 9Z', C.turquoise, { line: 0.9 }),
    }[carry] ?? '';
  const sleeve = carry === 'jar' ? 'M4 -18Q9 -26 4 -36' : 'M-2 -18Q-8 -17 -9 -13';
  const body =
    stroke('M-3 0h-3M4 0h-3', INK, 2.2) +
    shape('M-6.500 -1Q-6 -14 -4 -20Q0 -23 4 -20Q7 -12 7.500 -1Q0 1 -6.500 -1Z', coat, { line: FINE }) +
    stroke('M0 -10V-1', INK, 0.7) +
    stroke('M-5 -11.500Q0 -9.500 6 -11.500', sash, 2) +
    stroke(sleeve, coat, 3.6) +
    stroke(sleeve, INK, 0.6) +
    dot(-0.5, -24.5, 3.5, C.rose, 0.9) +
    stroke('M-3 -22.500q1.500 2.500 4 0', INK, 1.3) +
    shape('M-5.500 -26Q-6 -32 0 -32.500Q6.500 -32 5.500 -26Q0 -28.500 -5.500 -26Z', hat, { line: 0.9 }) +
    stroke('M-4 -28.500Q1 -31 4.500 -28', INK, 0.6);
  const figure = still ? held + body : live('step', held + body, { delay });
  return at(x, y, figure, k);
}

const LEG = 'M-3 0Q-1.500 -6 -2 -11L-2.800 -19.500H2.600L1.800 -11Q2.600 -6 3.400 0Z';
/** One leg that swings from the hip at (x, -21). It is drawn downwards from there. */
const leg = (x, coat, swing, delay) => {
  const drawn = at(x, -21, `<g transform="scale(1 -1)">${shape(LEG, coat, { line: FINE })}</g>`);
  return swing ? live('swing', drawn, { from: [x, -21], delay, time: 1.5 }) : drawn;
};

/** A two-humped camel going to the left. pose: 'walk', 'stand' or 'lie'. */
export function camel(x, y, k = 1, { coat = C.brick, load = C.red, pose = 'walk', delay = 0, bags = true } = {}) {
  const walks = pose === 'walk',
    dark = '#b57a48';
  const far = leg(-9, dark, walks, delay) + leg(21, dark, walks, delay + 0.75);
  const near = leg(-15, coat, walks, delay + 0.75) + leg(16, coat, walks, delay);
  const body = shape(
    'M-20 -23C-32 -20 -36 -28 -38 -37Q-40 -43 -46 -42.500L-54 -41Q-58 -43 -55 -47L-46 -51Q-39 -55 -35 -48Q-30 -36 -22 -37Q-17 -38 -15 -42' +
      'Q-13 -55 -7 -54Q-1 -52 0 -42Q3 -39 6 -42Q8 -55 14 -53Q20 -51 20 -40Q27 -36 28 -27Q27 -18 18 -17Q0 -12 -14 -17Q-19 -18 -20 -23Z',
    coat,
    { line: 1.4 },
  );
  const wool =
    stroke('M-33 -32Q-35 -26 -31 -23M-29 -30Q-31 -23 -26 -21M-25 -28Q-26 -22 -22 -20', dark, 1.6) +
    stroke('M-11 -52l-1 -3M-7 -54v-3M-3 -52l1 -3M10 -51l-1 -3M14 -53v-3M18 -50l1.500 -3', INK, 1) +
    stroke('M27 -31Q33 -26 30 -17', INK, 1.4) +
    stroke('M-39 -51l2 -4', INK, 1.6);
  const face = dot(-46.5, -47, 1, INK) + stroke('M-55 -43.500h4M-50 -42V-49.500L-41 -45', C.red, 1.2) + stroke('M-44 -42v5', C.gold, 1.6);
  const pack =
    shape('M-15 -40Q0 -46 21 -39L23 -26Q3 -20 -16 -26Z', load, { line: 1.2 }) +
    stroke('M-15 -36Q2 -41 22 -35M-16 -29Q3 -24 23 -29', C.gold, 1.4) +
    each([-12, -5, 2, 9, 16], (dx) => stroke(`M${dx} -24.500v4`, C.gold, 1.5)) +
    (bags
      ? shape('M-12 -38Q-1 -42 2 -36L1 -20Q-6 -16 -13 -21Z', C.turquoise, { line: 1.1 }) +
        shape('M7 -38Q17 -41 19 -35L18 -20Q12 -16 6 -20Z', C.lilac, { line: 1.1 }) +
        stroke('M-11 -31H1M-12 -26H1M7 -31H18M7 -26H18M-5 -39V-19M12.500 -39V-19', C.white, 0.9)
      : stroke('M-8 -38L-4 -24M4 -39V-23M14 -39L12 -24', C.white, 1));
  const drawn =
    pose === 'lie'
      ? at(0, 15, stroke('M-18 -16h12M14 -16h13', INK, 6) + stroke('M-18 -16h12M14 -16h13', coat, 4) + body + wool + face + pack)
      : far + body + wool + face + pack + near;
  return at(x, y, walks ? live('step', drawn, { delay, time: 0.75 }) : drawn, k);
}

/** The flying carpet, with fringes at both ends and the wind below it. */
export const carpet = (x, y) =>
  at(
    x,
    y,
    live(
      'ripple',
      each(steps(6, 0, 1), (k) => stroke(`M${-32 - k * 13} ${-34 + k * 20}l-7 -1.500M${28 - k * 12} ${-41 + k * 21}l7 -2`, C.gold, 1.6)) +
        shape('M-32 -36Q-17 -47 -1 -39T29 -43L15 -19Q-1 -11 -16 -19T-46 -12Z', C.red, { line: 1.5 }) +
        stroke('M-28 -34Q-15 -42 -1 -35.500T22 -39L12 -22Q-1 -15.500 -15 -22.500T-39 -16Z', C.gold, 1.5) +
        shape('M-9 -37.500L4 -31L-7 -20L-20 -28Z', C.lapis, { line: 1.1 }) +
        shape('M-8 -33L-1.500 -30L-7 -24.500L-14 -28.500Z', C.turquoise, { line: 0.8 }) +
        stroke('M-26 -29l5 3M-30 -23l5 3M10 -33l5 3M6 -26l5 3', C.white, 1.2),
      { from: [-8, -28] },
    ) + stroke('M-40 -4h22M-10 -7h26M-26 2h16', C.turquoise, 1.5),
  );

/** A flat-roofed house of clay with beams, a door and a window. */
export const house = (x, y, w, h, fill = C.mud) =>
  shape(box(x, y - h, w, h), fill, { line: 1.3 }) +
  stroke(`M${x - 2} ${y - h}h${w + 4}`, INK, 2.4) +
  each(beams(w), (dx) => dot(x + dx, y - h + 5, 1.2, C.shade)) +
  bricks(x + 2, y - h + 8, w - 4, h - 12, 0.5) +
  shape(`M${x + w * 0.2} ${y}v-13q4 -5 8 0v13Z`, C.lapis, { line: 1 }) +
  shape(box(x + w * 0.62, y - h * 0.68, 7, 7), INK, { line: 0 });
const beams = (w) => Array.from({ length: Math.floor(w / 8) }, (_, i) => 5 + i * 8);

/** Birds far away, each a single stroke. */
export const birds = (spots, delay = 0) =>
  live(
    'glide',
    each(spots, ([x, y, k = 1]) =>
      live(
        'flap',
        stroke(
          `M${x - 6 * k} ${y - 2 * k}Q${x - 2 * k} ${y - 5 * k} ${x} ${y}Q${x + 2 * k} ${y - 5 * k} ${x + 6 * k} ${y - 2 * k}`,
          INK,
          1.4,
        ),
        { from: [x, y], delay: x * 0.13 },
      ),
    ),
    { delay },
  );
