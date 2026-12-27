import { dice } from '../actors/people/dice.js';
import { dress } from '../actors/people/looks.js';
import { damp, turnTo, wrap } from '../actors/people/motion.js';

const AWAY = 6000; // where those wait who are not on stage
const STRIDE_KEPT = 0.72; // share of a runner's way that the legs show, or they would patter

/** The visitor's own robes, from the one you start with to the dearest. */
export const ROBES = [
  {
    id: 'traveller',
    price: 0,
    name: { en: 'Traveller’s robe', uz: 'Yoʻlovchi choponi' },
    outfit: 'traveller',
    seed: 11,
    want: { hat: 'turban_small', face: 'tajik', beard: 'short', wealth: 0.5 },
  },
  {
    id: 'steppe',
    price: 60,
    name: { en: 'Steppe rider', uz: 'Dasht chavandozi' },
    outfit: 'traveller',
    seed: 31,
    want: { hat: 'fur_hat', face: 'turkic', beard: 'moustache', wealth: 0.5 },
  },
  {
    id: 'scholar',
    price: 90,
    name: { en: 'Scholar', uz: 'Olim' },
    outfit: 'scholar',
    seed: 8,
    want: { hat: 'turban_scholar', face: 'persian', beard: 'full' },
  },
  {
    id: 'lady',
    price: 90,
    name: { en: 'Lady of the caravan', uz: 'Karvon bekasi' },
    outfit: 'woman',
    seed: 15,
    want: { hat: 'veil_long', face: 'woman_turkic', wealth: 0.9 },
  },
  {
    id: 'merchant',
    price: 150,
    name: { en: 'Silk merchant', uz: 'Ipak savdogari' },
    outfit: 'merchant',
    seed: 23,
    want: { hat: 'turban_wide', face: 'persian', beard: 'short', wealth: 1 },
  },
  {
    id: 'guard',
    price: 260,
    name: { en: 'Captain of the guard', uz: 'Qoʻriqchilar boshligʻi' },
    outfit: 'guard',
    seed: 5,
    want: { hat: 'helmet', face: 'steppe', beard: 'chin_tuft' },
  },
];

/** People who belong to the game: the visitor seen from behind, those who give work, guards, and one more for every story. */
export function createCast(ctx, { givers, audience = [], nav }) {
  const people = [];

  function add(outfit, want = {}, { clip = 'stand', seed = 100 + people.length } = {}) {
    const r = dice(seed),
      x = AWAY + people.length * 9;
    const p = {
      ...dress(outfit, r, want),
      id: 0,
      spot: null,
      seed: r(),
      clipFirst: clip,
      tempo: 1,
      phase: r(),
      fixed: false,
      pacing: 0,
      props: want.props ?? [],
      x,
      z: AWAY,
      y: 0,
      lift: 0,
      raised: false,
      heading: 0,
      home: { x, z: AWAY, heading: 0 },
      puppet: true,
      hidden: true,
      pace: 0,
      way: [],
      replan: 0,
    };
    people.push(p);
    return p;
  }
  const heroes = ROBES.map(({ id, outfit, want, seed }) =>
    Object.assign(add(outfit, want, { seed }), { hero: true, robe: id, height: 1, width: 0.98 }),
  );
  const workers = givers.map(({ outfit = 'merchant', want = {}, clip = 'stand_clasped' }) => add(outfit, want, { clip }));
  const extras = audience.map(({ outfit, want = {}, clip = 'stand' }, i) => add(outfit, want, { clip, seed: 80 + i }));
  const guards = [41, 42, 43].map((seed) => add('guard', {}, { seed }));
  const spare = {
    thief: add('worker', { hat: 'skullcap', face: 'tajik', props: ['sack'] }, { seed: 61, clip: 'walk_shoulder' }),
    child: add('child', { face: 'child' }, { seed: 62 }),
    girl: add('child', { face: 'girl' }, { seed: 63 }),
    teacher: add('scholar', { face: 'elder', beard: 'long', props: ['staff'] }, { seed: 64, clip: 'lean_staff' }),
  };

  const play = (p, clip) => {
    if (!p.mood) ctx.modules.people?.play?.(p, clip);
  };
  const ground = (p) => ctx.heightAt(p.x, p.z);

  function place(p, x, z, heading = 0) {
    Object.assign(p, { x, z, heading, hidden: false, pace: 0, way: [], replan: 0, home: { x, z, heading } });
    p.y = ground(p);
    play(p, p.clipFirst);
  }
  function hide(p) {
    Object.assign(p, { act: null, x: AWAY + p.id * 9, z: AWAY, hidden: true, way: [], company: null });
  }

  /** Walks or runs toward a goal, round whatever stands in the way. Returns how far it still is. */
  function send(p, goal, pace, dt) {
    const d = Math.hypot(goal.x - p.x, goal.z - p.z);
    p.replan -= dt;
    if (p.replan <= 0) {
      p.way = nav.way(p, goal);
      p.replan = 0.9 + (p.id % 5) * 0.12;
    }
    while (p.way.length > 1 && Math.hypot(p.way[0].x - p.x, p.way[0].z - p.z) < 1.1) p.way.shift();
    const next = d < 3.5 ? goal : (p.way[0] ?? goal),
      dx = next.x - p.x,
      dz = next.z - p.z,
      off = wrap(Math.atan2(dx, dz) - p.heading);
    p.pace = damp(p.pace, d < 0.4 ? 0 : pace * Math.max(0.3, Math.cos(off)), 5, dt);
    turnTo(p, p.heading + off, 7, dt);
    const ox = p.x,
      oz = p.z;
    p.x += Math.sin(p.heading) * p.pace * dt;
    p.z += Math.cos(p.heading) * p.pace * dt;
    ctx.collision.resolve(p, 0.34);
    step(p, Math.hypot(p.x - ox, p.z - oz), dt);
    return d;
  }

  /** The legs and the ground under somebody who has moved by so many metres. */
  function step(p, moved, dt) {
    p.y = damp(p.y, ground(p), 12, dt);
    const speed = dt > 0 ? moved / dt : 0,
      laden = p.props.length && p.clipFirst.startsWith('walk');
    p.travelled += moved * (speed > 2.4 ? STRIDE_KEPT : 1);
    play(
      p,
      speed < 0.2
        ? laden
          ? 'stand'
          : p.clipFirst
        : laden && speed < 2.2
          ? p.clipFirst
          : speed > 2.3
            ? 'run'
            : speed > 1.6
              ? 'hurry'
              : 'walk',
    );
  }
  function rest(p, dt) {
    p.pace = 0;
    step(p, 0, dt);
  }
  const face = (p, at, dt) => turnTo(p, Math.atan2(at.x - p.x, at.z - p.z), 4, dt);

  return { people, heroes, workers, extras, guards, spare, place, hide, send, rest, face, step, play };
}
