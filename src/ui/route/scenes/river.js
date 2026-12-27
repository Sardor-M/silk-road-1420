import { at, box, C, dot, each, INK, live, rnd, shape, steps, stroke } from '../brush.js';
import { battlements, birds, bricks, camel, person, poplar, tree, tuft } from './figures.js';

/** The river town on the high bank. */
function town() {
  const bluff =
    shape('M-196 -58L-186 -84L-150 -88L-128 -96L-40 -98L34 -92L96 -90L150 -78L196 -60L190 -50H-190Z', C.mud) +
    stroke('M-176 -70l16 -8M-120 -74l10 -16M-60 -72l14 -20M10 -70l12 -16M80 -70l14 -14M140 -64l8 -10', C.shade, 1.3);
  const tower = (x, h) =>
    shape(`M${x - 11} -92L${x - 8} ${-92 - h}H${x + 8}L${x + 11} -92Z`, C.brick, { line: 1.3 }) +
    battlements(x - 9, -92 - h, 20, 7) +
    bricks(x - 7, -88 - h, 15, h - 6);
  const wall = shape(box(-112, -122, 142, 30), C.brick, { line: 1.3 }) + battlements(-111, -122, 142, 8) + bricks(-108, -118, 134, 24);
  return (
    poplar(-150, -84, 70) +
    poplar(66, -90, 74, { delay: 1 }) +
    poplar(82, -88, 56, { delay: 2 }) +
    tree(-90, -108, 17, { delay: 0.5 }) +
    tree(0, -112, 18) +
    shape(`M-62 -120v-14q14 -24 28 0v14Z`, C.turquoise, { line: 1.3 }) +
    stroke('M-55 -122v-11M-48 -122v-18M-41 -122v-11', C.white, 0.9, 'opacity=".8"') +
    wall +
    tower(-112, 46) +
    tower(-44, 40) +
    tower(30, 48) +
    shape('M-52 -92v-18q8 -10 16 0v18Z', C.deep, { line: 1.2 }) +
    bluff +
    birds([
      [110, -140],
      [126, -148, 0.8],
      [140, -138, 0.7],
      [94, -150, 0.7],
    ])
  );
}

const reed = (x, y, h, lean) =>
  stroke(`M${x} ${y}Q${x + lean * 0.2} ${y - h * 0.6} ${x + lean} ${y - h}`, C.leaf, 1.9) +
  stroke(`M${x + lean * 0.15} ${y - h * 0.4}Q${x + lean + 8} ${y - h * 0.6} ${x + lean + 11} ${y - h * 0.5}`, C.green, 1.5) +
  at(x + lean, y - h, shape('M-2.500 1Q-3 -9 0 -14Q3 -9 2.500 1Z', C.shade, { line: 0.9 }));
const reeds = (from, to, y, count, tall) =>
  each(steps(count, from, to), (x, i) => {
    const foot = y + rnd(-4, 5),
      px = x + rnd(-4, 4);
    return live('sway', reed(px, foot, tall * rnd(0.7, 1.1), rnd(-6, 8)), { from: [px, foot], delay: i * 0.37, by: 2.6 });
  });

function water() {
  const flow = each([-46, -36, -26, -15, -4, 6], (y, i) =>
    live(
      'flow',
      stroke(
        `M${i % 2 ? -182 : -142} ${y}` + each([...Array(8).keys()], () => 'q10 -5 20 0t20 0'),
        C.white,
        1.4,
        `opacity="${i % 2 ? 0.45 : 0.8}" stroke-dasharray="${30 + i * 4} ${16 + i * 3}"`,
      ),
      { time: 5 + i, by: i % 2 ? 1 : -1 },
    ),
  );
  const fish = live('leap', shape('M0 0Q6 -6 14 -1L19 -5L18 4L14 1Q6 5 0 0Z', C.rose, { line: 1 }) + dot(4, -1, 0.8, INK), {
    from: [120, -20],
  });
  return (
    reeds(-180, -128, -46, 9, 30) +
    reeds(130, 184, -46, 8, 28) +
    shape('M-198 -54Q-100 -60 0 -55T198 -54L190 14Q60 22 -40 16T-194 12Z', C.lapis) +
    shape('M-198 -54Q-100 -60 0 -55T198 -54L197 -44Q90 -48 -10 -44T-197 -43Z', C.deep, { line: 0 }) +
    flow +
    at(122, -14, fish)
  );
}

function ferry() {
  const planks = stroke('M-66 -13H64M-60 -5H56', C.gold, 1.3) + each(steps(9, -52, 50), (x) => stroke(`M${x} -20l-1 21`, INK, 0.8));
  const boat =
    camel(-14, -16, 0.86, { pose: 'stand' }) +
    person(-48, -16, C.mint, { hat: C.turquoise, still: true }) +
    person(24, -16, C.lilac, { still: true, carry: 'jar' }) +
    shape('M-82 -34Q-74 -18 -62 -19H58Q72 -19 84 -38Q80 -2 44 6H-44Q-74 2 -82 -34Z', C.shade) +
    planks +
    stroke('M-82 -34q-5 -5 -1 -9M84 -38q6 -5 2 -10', INK, 2) +
    dot(-70, -14, 2.4, C.white, 0.8) +
    dot(70, -15, 2.4, C.white, 0.8) +
    live(
      'row',
      stroke('M50 -62L74 26', INK, 3.4) + stroke('M50 -62L74 26', C.gold, 1.8) + person(58, -18, C.red, { still: true, k: 1.1 }),
      {
        from: [60, -12],
      },
    );
  return live(
    'cross',
    live('rock', boat, { from: [0, 0] }) + stroke('M-90 10q14 -6 26 0t26 0t26 0t26 0t26 0', C.white, 1.6, 'opacity=".8"'),
    {
      by: 34,
    },
  );
}

function shore() {
  const heron = live(
    'nod',
    stroke('M0 0V-15M4 0V-14', INK, 1.3) +
      shape('M-7 -17Q0 -26 13 -15Q4 -12 -4 -14Z', C.white, { line: 1.1 }) +
      stroke('M-4 -19Q-10 -26 -5 -31', INK, 3.4) +
      stroke('M-4 -19Q-10 -26 -5 -31', C.white, 2) +
      dot(-4, -32, 2.2, C.white, 1) +
      stroke('M-6 -32L-15 -30', C.gold, 1.6),
    { from: [0, 0] },
  );
  return (
    shape('M-196 34Q-160 14 -108 20Q-60 40 -30 36L-60 46H-190Z', C.steppe, { line: 1.3 }) +
    shape('M196 34Q160 12 118 22Q80 40 52 38L80 46H190Z', C.steppe, { line: 1.3 }) +
    reeds(-186, -120, 34, 13, 46) +
    reeds(130, 188, 34, 12, 42) +
    at(-96, 33, heron) +
    tuft(-70, 40, C.leaf, { flower: C.red }) +
    tuft(104, 38)
  );
}

export const layers = [town, water, ferry, shore];
export const land = { ground: C.steppe, light: '#e6d29a' };
