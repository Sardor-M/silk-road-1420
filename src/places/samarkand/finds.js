import * as THREE from 'three/webgpu';
import { createFinds } from '../../finds/index.js';
import { breathe, ease, glance, hash, peck, sometimes } from '../../finds/motion.js';
import { LAYOUT } from '../../world/layout.js';

const { sin, cos, max, min, abs, floor, PI } = Math;
const { street } = LAYOUT;
const SOUTH = street.x - street.width / 2,
  NORTH = street.x + street.width / 2;
/** In the street, `out` metres from the wall, looking across. On the south side the wall is on the rider's left. */
const south = (z, out = 0.95, turn = 0) => ({ x: SOUTH + out, z, heading: Math.PI / 2 - turn });
const north = (z, out = 0.95, turn = 0) => ({ x: NORTH - out, z, heading: -Math.PI / 2 + turn });

const ray = new THREE.Raycaster(),
  DOWN = new THREE.Vector3(0, -1, 0),
  from = new THREE.Vector3();
/** Height of the madrasa's steps and floors, up to the knees of a rider, or the ground where there are none. */
function onSteps(ctx, x, z) {
  const ground = ctx.heightAt(x, z),
    madrasa = ctx.modules.madrasa?.object;
  if (!madrasa) return ground;
  madrasa.updateMatrixWorld(true);
  ray.set(from.set(x, ground + 2.4, z), DOWN);
  ray.far = 2.6;
  return ray.intersectObject(madrasa, true)[0]?.point.y ?? ground;
}

const SPOTS = {
  // street, in riding order. z values are the middle of a shut shop, a door or a lane where possible
  bread: { ...north(219.6, 1.05, 0.25), solid: [[0, 0, 0.35]] },
  bowl: { ...north(209.6, 0.75, 0.2), solid: [[0, 0, 0.45]], near: 4.6 },
  helmet: { ...north(198.6, 0.75, 0.2), solid: [[0, 0, 0.55]], near: 4.8 },
  water: { ...south(189.8, 1.15, 0.2), solid: [[-0.2, 0, 0.4]] },
  cat: { ...south(179.0, 1.25, 0.2), solid: [[0, 0, 0.65]], near: 5 },
  parrot: { ...south(163.4, 0.7, 0.3), solid: [[0, 0, 0.3]], near: 5 },
  raisins: { ...north(152.4, 1.2, 0.2), solid: [[0, 0, 0.5]], near: 4.6 },
  scales: { ...south(141.4, 0.75, 0.2), solid: [[0, 0, 0.6]], near: 5 },

  // the square, south and east sides
  tortoise: { x: -37.4, z: 97, heading: 0, near: 6 },
  chess: { x: -62.4, z: 97.4, heading: 1.75, solid: [[0, 0, 1.15]], seen: 50, near: 7 },
  melon: { x: -56.2, z: 82.4, heading: 1.25, solid: [[0, 0.1, 0.65]], near: 5 },
  donkey: {
    x: -25.5,
    z: 82.5,
    heading: 0.15,
    solid: [
      [0.6, 0, 0.75],
      [-1.95, 0, 0.35],
    ],
    seen: 60,
    near: 7,
  },
  kittens: {
    x: -56.8,
    z: 63.6,
    heading: 1.2,
    solid: [
      [-0.6, 0, 0.45],
      [0.6, 0, 0.45],
    ],
    seen: 40,
    near: 5.4,
  },
  goat: {
    x: -47.2,
    z: 51.6,
    heading: 0.9,
    solid: [
      [-0.3, 0, 0.6],
      [0.45, 0.35, 0.45],
    ],
    seen: 45,
    near: 6,
  },
  stars: { x: -13, z: 35, heading: 0.1, solid: [[0, 0, 0.75]], seen: 45, near: 6.5 },
  kite: { x: 20, z: 43, heading: 0, solid: [[0, 0, 0.35]], seen: 130, near: 9 },
  empty: { x: 50.5, z: 69.5, heading: -0.9, solid: [[0, 0, 0.6]], seen: 45, near: 7.5 },
  hoopoe: { x: 56.6, z: 31.5, heading: -0.9, solid: [[0, 0, 0.35]], near: 5 },

  // the builders' yard in front of the khanaqah
  tile: {
    x: 5,
    z: 97.6,
    heading: Math.PI,
    solid: [
      [-0.85, 0, 0.4],
      [0.85, 0, 0.4],
      [0, 0, 0.6],
    ],
    seen: 60,
    near: 7,
  },
  cobalt: { x: 14.5, z: 98.6, heading: Math.PI + 0.2, raise: 0.03, solid: [[0, 0, 0.7]], near: 6 },
  bricks: { x: 38.5, z: 95.5, heading: Math.PI + 0.35, solid: [[0, 0, 1.0]], seen: 45, near: 6.5 },

  // the madrasa
  astrolabe: { x: 12.4, z: 2.0, heading: 0.15, solid: [[0, 0, 0.55]], seen: 45, near: 6.5 },
  euclid: { x: -21.5, z: -1.2, heading: 0.1, solid: [[0, 0, 0.6]], seen: 45, near: 7, floor: onSteps, fixed: true },
  shoes: { x: 5.6, z: 0.35, heading: 0.12, near: 7, floor: onSteps, fixed: true },
};

const MOVES = {
  cat(p, t) {
    breathe(p.cat, t, 1.5, 0.022);
  },
  raisins(p, t) {
    const k = peck(t, 0, 4.1);
    p.bird.rotation.x = k * 0.35;
    p['bird-head'].rotation.set(k * 0.7, k ? 0 : glance(t, 0.9, 3) * 0.7, 0);
    p.bird.position.y = p.bird.userData.home.y + max(0, sometimes(t, 7, 0.22, 5)) * 0.05;
  },
  astrolabe(p, t) {
    p.disc.rotation.set(0.05 * sin(t * 1.1), 0.1 * sin(t * 0.7), 0.05 * sin(t * 1.9));
  },
  tile(p, t) {
    // they take turns
    const turn = ease(sin(t * 0.9) * 1.6 + 0.5),
      a = turn,
      b = 1 - turn;
    p.left.rotation.set(0.02 * sin(t * 6.1) * a, 0.04 * sin(t * 2.3) * a, -0.055 * a);
    p.right.rotation.set(0.02 * sin(t * 5.3) * b, 0.06 * sin(t * 2.9) * b, 0.055 * b);
  },
  donkey(p, t) {
    const pull = ease(sin(t * 0.8) * 1.4);
    p.man.rotation.z = 0.05 * pull;
    p.man.position.y = 0.006 * sin(t * 9) * pull;
    p.head.rotation.set(0, 0.03 * sin(t * 0.7), -0.05 * pull);
    p['head-left'].rotation.x = 0.5 * sometimes(t, 2.7, 0.35, 1);
    p['head-right'].rotation.x = 0.6 * sometimes(t, 3.9, 0.3, 8);
    p['head-left'].rotation.z = 0.25 * sometimes(t, 5.1, 1.2, 4);
  },
  kite(p, t) {
    const { kite, string } = p,
      x = 3.2 * sin(t * 0.31) + 1.1 * sin(t * 0.83),
      y = 13.5 + 1.6 * sin(t * 0.47) + 0.5 * sin(t * 1.7),
      z = -8.5 + 1.2 * cos(t * 0.29);
    kite.position.set(x, y, z);
    kite.rotation.set(-0.55 + 0.12 * sin(t * 1.3), -0.15 * x + 0.1 * sin(t * 1.9), 0.22 * sin(t * 0.83) + 0.06 * sin(t * 3.7));
    string.position.set(0.076, 0.935, -0.205);
    string.lookAt(string.parent.localToWorld(kite.position.clone()));
    string.scale.z = string.position.distanceTo(kite.position);
  },
  chess(p, t) {
    p.loser.rotation.set(0, 0.05 * sin(t * 0.6) * ease(sin(t * 0.23)), -0.03 * sometimes(t, 7, 2.4, 2));
  },
  empty(p, t) {
    p.head.rotation.set(
      0.03 * sin(t * 4.4) * ease(sin(t * 0.5) * 2 + 0.6),
      0.32 * sin(t * 0.23) + 0.1 * sin(t * 0.61),
      0.035 * sin(t * 4.4 + 1),
    );
  },
  hoopoe(p, t) {
    const k = peck(t, 1, 5.2);
    p.bird.rotation.x = 0.55 * ease(k * 3);
    p['bird-head'].rotation.set(0.75 * k, k ? 0 : 0.6 * glance(t, 1.3, 7), 0);
  },
  water(p, t) {
    const k = (t * 0.62) % 1,
      fall = p.drop.userData.home.y - 0.01;
    p.drop.position.y = p.drop.userData.home.y - (k < 0.45 ? 0.006 * k : min(fall, 4.9 * ((k - 0.45) / 0.62) ** 2));
    p.drop.scale.setScalar(k < 0.45 ? 0.3 + k * 1.6 : 1);
    p.drop.visible = p.drop.position.y > 0.02;
    const q = peck(t, 2, 2.9);
    p.bird.rotation.x = 0.5 * ease(q * 3);
    p['bird-head'].rotation.set(0.6 * q, q ? 0 : 0.8 * glance(t, 0.8, 1), 0);
  },
  euclid(p, t) {
    // nodding lower and lower, then a small start
    const k = (t % 9) / 9;
    p.man.rotation.x = 0.055 * ease(k / 0.86) * (k < 0.86 ? 1 : 1 - ease((k - 0.86) / 0.03)) + 0.006 * sin(t * 1.3);
  },
  goat(p, t) {
    const chew = sin(t * 7.5) * ease(sin(t * 0.7) * 2.5 + 1.4);
    p.head.rotation.set(0.05 * sin(t * 0.6) + 0.018 * chew, 0.1 * sin(t * 0.31), 0.025 * chew);
    p['head-page'].rotation.set(0.1 * chew, 0.12 * sin(t * 2.1), 0.1 * sin(t * 7.5 + 1));
  },
  melon(p, t) {
    p.hog.rotation.z = 0.02 * sin(t * 2);
    breathe(p.hog, t, 2.6, 0.015);
    p['hog-head'].rotation.set(0.12 * sin(t * 8) * ease(sin(t * 0.9) * 2), 0.22 * sin(t * 1.4), 0);
  },
  parrot(p, t, near) {
    const keen = near < 5 ? 1 : 0.4;
    p.bird.rotation.set(0.05 * sin(t * 1.1), 0.25 * sin(t * 0.37), 0.05 * sin(t * 1.7));
    p['bird-head'].rotation.set(
      0.32 * keen * abs(sin(t * 3.4)) * ease(sin(t * 0.8) * 2),
      0.5 * glance(t, 1.7, 2, 0.25),
      0.55 * glance(t, 2.6, 9, 0.4) * keen,
    );
  },
  helmet(p, t) {
    p.hen.rotation.z = 0.015 * sin(t * 0.9);
    breathe(p.hen, t, 2.1, 0.014);
    p['hen-head'].rotation.set(0.12 * glance(t, 0.7, 4), 0.65 * glance(t, 1.1, 6), 0.1 * glance(t, 1.6, 2));
  },
  scales(p, t) {
    const a = 0.075 * sin(t * 1.15) + 0.03 * sin(t * 1.9);
    p.beam.rotation.z = a;
    p['beam-left'].rotation.set(0, 0, -a + 0.03 * sin(t * 1.5));
    p['beam-right'].rotation.set(0, 0, -a + 0.03 * sin(t * 1.5 + 0.6));
    p['beam-left-head'].rotation.set(0.1 * abs(sin(t * 2.3)), 0.8 * glance(t, 1.2, 11), 0);
  },
  bricks(p, t) {
    breathe(p.dog, t, 1.7, 0.02);
  },
  cobalt(p, t) {
    breathe(p.dog, t, 1.35, 0.022);
  },
  tortoise(p, t) {
    // three metres one way, a think, and three metres back
    const lap = 150,
      k = (t % lap) / lap,
      there = k < 0.46 ? k / 0.46 : k < 0.5 ? 1 : k < 0.96 ? 1 - (k - 0.5) / 0.46 : 0;
    const back = ease((k - 0.46) / 0.04) - ease((k - 0.96) / 0.04),
      moving = k < 0.46 || (k > 0.5 && k < 0.96) ? 1 : 0.3;
    p.body.position.set(0, 0.004 * abs(sin(t * 2.2)) * moving, 1.5 - 3 * there);
    p.body.rotation.set(0, PI + PI * back + 0.05 * sin(t * 1.1), 0.035 * sin(t * 2.2) * moving);
    p['body-legsa'].rotation.y = 0.2 * sin(t * 2.2) * moving;
    p['body-legsb'].rotation.y = -0.2 * sin(t * 2.2) * moving;
    p['body-head'].rotation.set(-0.08 + 0.05 * sin(t * 0.9), 0.35 * sin(t * 0.43), 0);
  },
  bread(p, t) {
    const a = 0.028 * sin(t * 1.7) + 0.012 * sin(t * 2.9);
    p.boy.rotation.z = a;
    p['boy-stack'].rotation.z = -a * 1.9;
    p['boy-stack'].rotation.x = 0.015 * sin(t * 2.2);
  },
  shoes() {},
  kittens(p, t) {
    const up = (s) => ease(sin(t * 0.7 + s) * 1.7 + 0.35);
    p.one.position.y = p.one.userData.home.y - 0.15 * (1 - up(0));
    p.one.rotation.set(0, 0.5 * glance(t, 1.5, 1, 0.3), 0);
    p.two.position.y = p.two.userData.home.y - 0.16 * (1 - up(2.4));
    p.two.rotation.set(0, 0.5 * glance(t, 1.9, 5, 0.3), 0);
  },
  stars(p, t) {
    const n = floor(t / 0.9),
      k = ease((t / 0.9 - n) * 3);
    p.arm.rotation.set(0.16 * (hash(n - 1) * (1 - k) + hash(n) * k - 0.5), 0, 0.22 * (hash(n + 40) * (1 - k) + hash(n + 41) * k - 0.5));
  },
};

export const create = (ctx) => createFinds(ctx, SPOTS, MOVES);
