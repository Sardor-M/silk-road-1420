import { createFinds } from '../../finds/index.js';
import { ease, glance, sometimes } from '../../finds/motion.js';

const { sin, max, PI } = Math;
/** For what floats: the water stands at 0 everywhere. */
const onWater = () => 0;

const SPOTS = {
  // knee deep in the first side channel, beside the road
  boots: { x: -38.6, z: -136.8, heading: 1.7, solid: [[0, 0, 0.35]], seen: 60, near: 8 },
  // on the bank of the second
  heron: {
    x: -97.5,
    z: -106.5,
    heading: 0.45,
    solid: [
      [0.62, -0.05, 0.5],
      [-0.1, 0.12, 0.3],
    ],
    seen: 60,
    near: 9.5,
  },
  // among the loads at the landing
  skin: { x: -139.8, z: -95.6, heading: 0.6, solid: [[0, 0.1, 0.55]], seen: 45, near: 6.5 },
  // off the bank, a little downstream of the landing
  captain: {
    x: -165.5,
    z: -107,
    heading: -1.27,
    floor: onWater,
    fixed: true,
    solid: [
      [0, 0.7, 0.6],
      [0, -0.7, 0.6],
    ],
    seen: 60,
    near: 8,
  },
};

const MOVES = {
  boots(p, t) {
    // careful steps on round stones
    p.man.rotation.set(0.02 * sin(t * 1.1), 0.03 * sin(t * 0.4), 0.028 * sin(t * 0.8) + 0.05 * sometimes(t, 5.3, 0.9, 3));
  },
  heron(p, t) {
    p.heron.rotation.y = 0.1 * glance(t, 6.1, 4, 0.1);
    // a jerk of the beak to turn the fish the right way
    p['heron-head'].rotation.set(-0.22 * sometimes(t, 4.7, 0.5, 2), 0.35 * glance(t, 3.3, 9, 0.12), 0);
  },
  captain(p, t) {
    p.boat.position.y = 0.022 * sin(t * 0.9);
    p.boat.rotation.set(0.014 * sin(t * 0.7 + 1), 0.035 * sin(t * 0.23), 0.028 * sin(t * 0.8));
    p['boat-dog'].rotation.z = -0.02 * sin(t * 0.8);
    p['boat-dog-head'].rotation.set(0.05 * sin(t * 0.4), 0.8 * glance(t, 3.7, 5, 0.16), 0);
  },
  skin(p, t) {
    // blows, holds, and loses most of it again
    const k = (t % 3.6) / 3.6,
      blow = ease(k / 0.35) * (1 - ease((k - 0.4) / 0.12));
    const full = 0.93 + 0.07 * ease(k / 0.38) * (1 - ease((k - 0.55) / 0.4));
    p.skin.scale.set(full, 0.5 + 0.5 * full, full);
    p['boy-cheeks'].scale.setScalar(0.72 + 0.45 * blow);
    p.boy.rotation.x = 0.035 * blow - 0.02 * max(0, sin(k * 2 * PI + PI));
  },
};

export const create = (ctx) => createFinds(ctx, SPOTS, MOVES);
