import { createFinds } from '../../finds/index.js';
import { breathe, ease, glance, hash, peck, sometimes } from '../../finds/motion.js';
import { roadPoint } from './world/plan.js';

const { sin, max, floor, PI } = Math;
/** `along` metres down the road and `side` metres beside it (plus is left of the rider), facing whoever comes along. */
const beside = (along, side, turn = 0) => {
  const { x, z, heading } = roadPoint(along, side);
  return { x, z, heading: heading + PI + turn };
};

const SPOTS = {
  // on the bare salt. The afternoon sun stands in the south (-X), so the shadow of the stone falls north, along the queue
  shade: {
    ...beside(200, -5.4),
    heading: 0.07,
    solid: [
      [-1.16, 0, 0.45],
      [-0.6, 0, 0.35],
      [0.16, 0, 0.35],
    ],
    seen: 60,
    near: 8,
  },
  sentries: { ...beside(150, 4.6, 0.5), solid: [[0, 0, 0.6]], seen: 40, near: 6.5 },
  slipper: { ...beside(238, 3.4, -0.3), near: 5.6 },
  // the storm has always gone before this
  sand: {
    ...beside(657.5, 4.6, 0.35),
    solid: [
      [0, 0.1, 0.5],
      [0.1, 0.8, 0.4],
    ],
    seen: 60,
    near: 7,
  },
};

const MOVES = {
  shade(p, t) {
    p.man.rotation.z = 0.008 * sin(t * 0.7);
    p['dog-head'].rotation.set(0.1 * sin(t * 0.31), 0.45 * glance(t, 3.1, 2, 0.2), 0);
    breathe(p.dog, t, 3.4, 0.01);
    const k = peck(t, 1, 6.2);
    p.bird.rotation.x = 0.55 * ease(k * 3);
    p['bird-head'].rotation.set(0.7 * k, k ? 0 : 0.6 * glance(t, 1.3, 7), 0);
  },
  sentries(p, t, near) {
    ['one', 'two', 'three', 'four'].forEach((name, i) =>
      p[name].rotation.set(-0.12 * max(0, glance(t, 2.3, i * 9, 0.08)), 0.6 * glance(t, 1.5 + i * 0.27, i * 5, 0.07), 0),
    );
    p['five-head'].rotation.set(0.1 + 0.04 * sin(t * 0.5), 0, 0.28 * glance(t, 2.8, 3, 0.1));
    // it ducks a little when the camel is too close
    p.five.position.y = p.five.userData.home.y - 0.05 * ease((4 - near) / 1.5);
  },
  slipper(p, t) {
    // down into the toe, then up again for another look
    const n = floor(t / 5),
      k = t / 5 - n,
      down = hash(n) > 0.55 ? ease(k * 14) * (1 - ease((k - 0.45) * 7)) : 0;
    p.jerboa.position.y = p.jerboa.userData.home.y - 0.055 * down;
    p['jerboa-head'].rotation.set(0.1 * glance(t, 1.1, 3), 0.7 * glance(t, 1.6, 8, 0.08), 0.14 * sometimes(t, 2.9, 0.3, 4));
  },
  sand(p, t) {
    const shake = ease(sin(t * 0.8) * 2 - 0.4);
    p.man.rotation.x = 0.01 * sin(t * 15) * shake;
    p.man.rotation.z = 0.008 * sin(t * 0.9);
    p['man-flow'].scale.set(0.75 + 0.35 * shake + 0.05 * sin(t * 21), 1, 0.75 + 0.35 * shake);
  },
};

export const create = (ctx) => createFinds(ctx, SPOTS, MOVES);
