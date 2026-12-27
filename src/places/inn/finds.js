import { createFinds } from '../../finds/index.js';
import { breathe, ease, glance, sometimes } from '../../finds/motion.js';
import { ROOF } from './layout.js';

const { sin, PI } = Math;

const SPOTS = {
  // all three in the light of the pierced lanterns on their low stands
  ring: { x: -6.3, z: -195.9, heading: 0.9, solid: [[0, 0, 0.6]], seen: 40, near: 7 },
  spots: { x: 3.2, z: -211.7, heading: -1.2, near: 6 },
  snore: {
    x: -13.4,
    z: -217.2,
    heading: 1.5,
    solid: [
      [-0.7, 0.2, 0.7],
      [0.7, 0.2, 0.7],
    ],
    seen: 40,
    near: 7,
  },
  // on the roof, just inside the light of the candle
  watch: { x: -2.45, z: ROOF.west + 0.6, heading: -0.75, solid: [[0, 0, 0.55]], seen: 45, near: 7 },
};

const MOVES = {
  ring(p, t) {
    p.man.rotation.set(0.012 * sin(t * 0.8), 0.1 * sin(t * 0.43), 0);
    p.man.position.z = p.man.userData.home.z + 0.04 * sin(t * 0.31);
  },
  spots(p, t) {
    // a long wiggle, then a quick dab at a star
    const k = (t % 4.2) / 4.2,
      wiggle = ease((k - 0.45) * 5) * (1 - ease((k - 0.8) * 20)),
      dab = sin(PI * ease((k - 0.82) / 0.14));
    p.kitten.rotation.y = 0.07 * sin(t * 13) * wiggle;
    p['kitten-paw'].rotation.set(-0.7 * dab, 0, 0);
    p['kitten-head'].rotation.set(0.16 * dab, dab > 0.02 ? 0 : 0.35 * glance(t, 1.1, 5), 0);
  },
  snore(p, t) {
    // the two never breathe in at the same time
    const chest = (part, a) => part.scale.set(1 + 0.02 * a, 1 + 0.13 * a, 1 + 0.01 * a);
    chest(p.left, sin(t * 1.25));
    chest(p.right, sin(t * 1.25 + PI));
    p.man.rotation.set(0.02 * sin(t * 0.5), 0.16 * glance(t, 2.52, 3, 0.25), 0);
  },
  watch(p, t) {
    const k = (t % 11) / 11; // sinks lower and lower, and never quite wakes
    p.man.rotation.x = 0.06 * ease(k / 0.9) * (1 - ease((k - 0.92) / 0.05));
    breathe(p['man-owl'], t, 1.9, 0.012);
    p['man-owl-head'].rotation.set(0, 1.9 * glance(t, 2.4, 6, 0.09), 0.25 * sometimes(t, 5.2, 0.8, 2));
  },
};

export const create = (ctx) => createFinds(ctx, SPOTS, MOVES);
