import { createFinds } from '../../finds/index.js';
import { breathe, ease, glance, peck, sometimes } from '../../finds/motion.js';

const { sin, PI } = Math;

const SPOTS = {
  // the lane: two boys against a garden wall
  grapes: { x: 203.2, z: 52.6, heading: PI / 2, fixed: true, solid: [[0, 0, 0.4]], seen: 45, near: 6 },
  // the edge of the yard in the market, where the camels are loaded
  listen: { x: 98.4, z: -3.9, heading: 0.6, solid: [[0, 0, 0.35]], seen: 40, near: 5.4 },
  // beside the road over the square, where the families say goodbye
  hen: { x: 20.2, z: 2.2, heading: 2.5, solid: [[0, 0, 0.5]], seen: 50, near: 7 },
  // coming the other way on the country road
  haystack: {
    x: -68.9,
    z: -15.3,
    heading: 1.26,
    solid: [
      [0, 0.45, 0.6],
      [0, -0.45, 0.6],
    ],
    seen: 90,
    near: 9,
  },
};

const MOVES = {
  grapes(p, t) {
    const reach = ease(sin(t * 0.7) * 2 - 0.3);
    p.big.rotation.set(-0.02 * reach, 0, 0.022 * sin(t * 2.3) + 0.012 * sin(t * 5.1) * reach);
    p['big-bunch'].rotation.set(0.1 * sin(t * 2.1), 0, 0.12 * sin(t * 1.7));
  },
  listen(p, t) {
    p.man.rotation.set(0, 0.05 * sin(t * 0.37), 0.018 * sin(t * 0.6));
    p['man-melon'].rotation.z = 0.05 * peck(t, 0, 4.3);
  },
  hen(p, t) {
    breathe(p.hen, t, 2.1, 0.012);
    p['hen-head'].rotation.set(0.1 * glance(t, 0.8, 4), 0.75 * glance(t, 1.2, 6), 0.1 * glance(t, 1.7, 2));
  },
  haystack(p, t) {
    p.load.rotation.z = 0.012 * sin(t * 0.9);
    p['load-head'].rotation.set(0.04 * sin(t * 0.8), 0.05 * sin(t * 0.5), 0);
    p['load-head-left'].rotation.x = 0.5 * sometimes(t, 2.7, 0.35, 1);
    p['load-head-right'].rotation.x = 0.6 * sometimes(t, 3.9, 0.3, 8);
  },
};

export const create = (ctx) => createFinds(ctx, SPOTS, MOVES);
