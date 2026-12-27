import { createFinds } from '../../finds/index.js';
import { ease, glance, sometimes } from '../../finds/motion.js';
import { createOutcrop } from './outcrop.js';

const { sin, PI } = Math;

const SPOTS = {
  // beyond the bend, where the first sun already lies on the ground, facing the nearer cliff
  echo: {
    x: 39.6,
    z: -290,
    heading: 0.15,
    solid: [
      [-0.15, 0, 0.5],
      [0.78, 0, 0.35],
    ],
    seen: 60,
    near: 9,
  },
  // the far side of the basin, away from the road
  ledge: {
    x: 26,
    z: -240,
    heading: 0.1,
    solid: [
      [0.45, -0.3, 0.95],
      [-0.98, 0.34, 0.35],
    ],
    seen: 60,
    near: 8,
  },
  // in the sun across the road from the cairn, with some way still to go
  stone: { x: 47.4, z: -238, heading: 0.8, solid: [[0, 0, 0.5]], seen: 50, near: 8.5 },
  // on the brink, with the valley and the far city before them. Told early, because the road leaves this place just beyond
  lookout: { x: 1.2, z: -427.4, heading: -0.1, solid: [[0, 0, 0.4]], seen: 80, near: 16 },
};

const MOVES = {
  echo(p, t) {
    // he shouts, then both listen
    const k = (t % 5) / 5,
      shout = ease(k / 0.08) * (1 - ease((k - 0.28) / 0.08));
    p.boy.rotation.x = -0.05 * shout + 0.012 * sin(t * 24) * shout;
    p.boy.position.y = p.boy.userData.home.y + 0.02 * shout;
    p['kid-head'].rotation.set(
      0.12 * shout,
      k > 0.38 ? 0.55 * glance(t, 1.2, 4, 0.1) : 0,
      0.2 * ease((k - 0.38) / 0.06) * (1 - ease((k - 0.9) / 0.08)),
    );
  },
  ledge(p, t) {
    p['goat-head'].rotation.set(0.05 * sin(t * 0.5), 0.4 * glance(t, 3.6, 2, 0.3), 0);
    p.goat.rotation.z = 0.01 * sin(t * 0.7) + 0.018 * sometimes(t, 6.5, 0.7, 3);
    p.man.rotation.set(0.02 * sin(t * 1.4), 0, 0.015 * sin(t * 0.9));
  },
  stone(p, t) {
    const heave = sometimes(t, 4.4, 1.6, 2);
    p.man.position.y = p.man.userData.home.y + 0.025 * heave;
    p.man.rotation.set(-0.04 * heave, 0, 0.028 * sin(t * 1.3) + 0.01 * sin(t * 7.1) * heave);
  },
  lookout(p, t) {
    p.father.rotation.z = 0.01 * sin(t * 0.7);
    p['father-girl'].rotation.set(0.03 * sin(t * 1.1), 0.1 * glance(t, 3.9, 5, 0.3), 0);
    p['father-girl-arm'].rotation.set(-0.12 * sometimes(t, 2.6, 0.7, 1), 0.06 * sin(t * 0.9 + PI), 0);
  },
};

export async function create(ctx) {
  const finds = await createFinds(ctx, SPOTS, MOVES);
  // the goat's rock is made of the same stone as the blocks under the cliffs
  const blocks = ctx.scene.getObjectByName('blocks').children[0],
    ledge = finds.object.getObjectByName('find-ledge');
  ledge.add(createOutcrop(blocks.material, SPOTS.ledge.heading));
  return finds;
}
