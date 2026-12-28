import { dice } from './dice.js';
import { WALKERS, jobFor } from './jobs.js';
import { dress } from './looks.js';

const POST_CLEAR = 1.3;
const POSTED = new Set(['seller', 'sit', 'worker', 'guard']),
  MOST_SPOTS = 124,
  MOST = 154;

/** Moves a point away from lantern stands and the like (place.people.keepClear). */
export function clearOfPosts(p, posts) {
  for (const post of posts) {
    const dx = p.x - post.x,
      dz = p.z - post.z,
      d = Math.hypot(dx, dz),
      clear = post.r ?? POST_CLEAR;
    if (d >= clear) continue;
    // dead centre has no direction of its own
    p.x = post.x + (d > 0.01 ? dx / d : 0) * clear;
    p.z = post.z + (d > 0.01 ? dz / d : 1) * clear;
  }
  return p;
}

/** Keeps `keep` of a list, evenly spread. */
const thin = (list, keep) => list.filter((_, i) => Math.floor((i * keep) / list.length) !== Math.floor(((i - 1) * keep) / list.length));

/** With fewer people, those who belong to a shop or a job stay and the passers-by thin out. */
function choose(spots, room) {
  if (spots.length <= room) return spots;
  const posted = spots.filter((s) => POSTED.has(s.kind)),
    loose = spots.filter((s) => !POSTED.has(s.kind));
  return posted.length > room ? thin(posted, room) : [...posted, ...thin(loose, room - posted.length)];
}

function measure(line) {
  let s = 0;
  const points = line.map((p, i) => {
    if (i) s += Math.hypot(p.x - line[i - 1].x, p.z - line[i - 1].z);
    return { x: p.x, z: p.z, s };
  });
  return { points, length: s };
}

/** Everybody, dressed and placed. share is quality.crowd, 0..1. */
export function populate({ local, place, share }) {
  const { spots: extra = [], keepClear: posts = [], walkers: most = 24 } = place.people ?? {};
  const r = dice(1420),
    people = [];

  function add(job, spot) {
    const { x, z } = clearOfPosts({ x: spot.x, z: spot.z }, posts),
      heading = spot.heading ?? 0,
      lift = spot.y ?? 0;
    const p = {
      ...dress(job.outfit, r, job),
      id: people.length,
      spot: spot.id ?? null,
      seed: r(),
      clipFirst: job.clip,
      tempo: r.range(0.88, 1.12),
      phase: r(),
      fixed: !!job.fixed,
      pacing: job.pacing ?? 0,
      props: job.props ?? [],
      x,
      z,
      y: 0,
      lift,
      raised: lift > 0.2,
      heading,
      home: { x, z, heading },
    };
    people.push(p);
    return p;
  }

  const spots = [
    ...choose(local?.spots ?? [], Math.round(MOST_SPOTS * share)),
    // somebody with an id has a part to play and is never left out
    ...extra.filter((s, i) => s.id || i < Math.max(3, Math.round(extra.length * share))),
  ];
  const groups = [];
  for (const spot of spots) {
    let group = null;
    if (spot.kind === 'talk') {
      group = groups.find((g) => Math.hypot(g.x - spot.x, g.z - spot.z) < 1.6);
      if (!group) groups.push((group = { x: spot.x, z: spot.z, next: -1, women: r.chance(0.3) }));
      group.next++;
    }
    add(jobFor(spot, r, group), spot);
  }

  const paths = (local?.paths ?? []).map(measure),
    whole = paths.reduce((sum, p) => sum + p.length, 0);
  const walkers = paths.length ? Math.round(most * share) : 0;
  for (let i = 0; i < walkers; i++) {
    // spread evenly over the length of all paths
    let s = ((i + r.range(0.2, 0.8)) / walkers) * whole,
      k = 0;
    while (s > paths[k].length && k < paths.length - 1) s -= paths[k++].length;
    const job = WALKERS[i % WALKERS.length],
      start = pointOn(paths[k], s),
      aside = r.range(-0.7, 0.7);
    const walk = { walks: true, path: paths[k], s, way: r.chance(0.5) ? 1 : -1, aside, pace: r.range(0.92, 1.18) * (job.props ? 0.92 : 1) };
    const lead = Object.assign(add(job, start), walk);
    if ((job.friend || job.child) && people.length < MOST) {
      const mate = add(job.child ? { outfit: 'child', clip: 'walk' } : { outfit: job.outfit, clip: job.friend }, start);
      Object.assign(mate, walk, { aside: aside + (aside > 0 ? -0.72 : 0.72), lead });
    }
  }
  return people;
}

export function pointOn(path, s) {
  const pts = path.points;
  let i = 1;
  while (i < pts.length - 1 && pts[i].s < s) i++;
  const a = pts[i - 1],
    b = pts[i],
    k = Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s)));
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, dx: (b.x - a.x) / (b.s - a.s), dz: (b.z - a.z) / (b.s - a.s) };
}
