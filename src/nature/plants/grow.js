import * as THREE from 'three/webgpu';
import { random, clamp01, lerp } from '../../world/landscape/noise.js';
import { PLANT } from '../tiles.js';
import { FAR } from './detail.js';
import { PlantShape } from './shape.js';

const UP = new THREE.Vector3(0, 1, 0),
  DOWN = new THREE.Vector3(0, -1, 0);
const TIP = 0.0045;
/** How the thickness of wood sets its rank; by the share FAR the near tree has lost all wood that the far one lacks. */
const rankOf = (thick) => (thick > 0.06 ? clamp01(0.03 - (thick - 0.06) / 3) : 0.97 - thick / 0.062);

/**
 * Grows a tree the way trees do it: buds reach for free light inside the crown, and wood gets as thick
 * as all the twigs it carries. Returns two geometries with their feet at the origin: `near` in full, and `far` with only
 * the boughs on a few plain limbs, for distant trees and for shadows.
 */
export function growTree(kind, seed) {
  const r = random(seed),
    crown = crownOf(kind, r);
  const nodes = reachForLight(kind, crown, r),
    near = new PlantShape(),
    far = new PlantShape();
  thicken(nodes, kind);
  const twigs = buildWood(near, nodes, kind, r),
    leaves = near.pieces.length;
  buildLeaves(near, twigs, kind, crown, r);
  buildWood(far, nodes, kind, random(seed), true);
  far.borrow(
    near,
    near.pieces.slice(leaves).filter((piece) => piece.rank < FAR),
  );
  return { near: near.finish(), far: far.finish() };
}

function crownOf(kind, r) {
  const [wide, low, high] = kind.crown,
    y0 = low * kind.height,
    y1 = high * kind.height;
  const lumps = Array.from({ length: 9 }, () => ({
    d: new THREE.Vector3(r() - 0.5, r() * 0.9 - 0.3, r() - 0.5).normalize(),
    k: r.range(-1, 1) * kind.lumps,
  }));
  const middle = new THREE.Vector3(0, (y0 + y1) / 2, 0),
    dir = new THREE.Vector3();
  /** Half width at a height, in the direction of a point. */
  const width = (p) => {
    const t = (p.y - y0) / (y1 - y0);
    if (t <= 0 || t >= 1) return 0;
    dir.copy(p).sub(middle).normalize();
    let bump = 1;
    for (const l of lumps) bump += l.k * clamp01((dir.dot(l.d) - 0.4) / 0.6);
    return wide * kind.outline(t) * bump;
  };
  return { y0, y1, wide, middle, width };
}

function reachForLight(kind, crown, r) {
  const nodes = [],
    step = kind.step,
    stems = kind.stems ?? 1,
    crooked = kind.crooked ?? 0.18;
  const add = (p, from) => {
    nodes.push({ p, from, kids: [], r: 0 });
    if (from >= 0) nodes[from].kids.push(nodes.length - 1);
    return nodes.length - 1;
  };
  const lights = [];
  for (let tries = 0; lights.length < kind.points && tries < kind.points * 40; tries++) {
    const p = new THREE.Vector3(r.range(-1.4, 1.4) * crown.wide, r.range(crown.y0, crown.y1), r.range(-1.4, 1.4) * crown.wide);
    const w = crown.width(p),
      d = Math.hypot(p.x, p.z);
    if (d < w && r() < 0.25 + 0.75 * (d / w) ** 1.5) lights.push({ p, near: 0, d: Infinity });
  }

  const root = add(new THREE.Vector3(0, -0.1, 0), -1);
  for (let s = 0; s < stems; s++) {
    const lean = r.range(...(kind.lean ?? (stems > 1 ? [0.25, 0.6] : [0.02, 0.1]))),
      turn = r() * 6.3 + (s * 6.283) / stems;
    const d = new THREE.Vector3(Math.cos(turn) * lean, 1, Math.sin(turn) * lean).normalize();
    let last = root;
    const top = (kind.leader ? 0.9 : kind.trunk) * kind.height * (stems > 1 ? r.range(1, 3) : 1),
      count = Math.ceil(top / step);
    for (let i = 0; i < count; i++) {
      d.x += r.range(-crooked, crooked) * 0.5;
      d.z += r.range(-crooked, crooked) * 0.5;
      d.y += 0.06;
      d.normalize();
      last = add(nodes[last].p.clone().addScaledVector(d, step), last);
    }
  }

  const notice = (from) => {
    for (const l of lights)
      for (let i = from; i < nodes.length; i++) {
        const d = l.p.distanceToSquared(nodes[i].p);
        if (d < l.d) {
          l.d = d;
          l.near = i;
        }
      }
  };
  notice(0);
  const far = (crown.wide * 2.2) ** 2,
    reached = (step * 1.5) ** 2;
  for (let round = 0; round < 90 && lights.length; round++) {
    const pull = new Map();
    for (const l of lights) {
      if (l.d > far) continue;
      if (!pull.has(l.near)) pull.set(l.near, new THREE.Vector3());
      pull.get(l.near).add(l.p.clone().sub(nodes[l.near].p).normalize());
    }
    const from = nodes.length;
    for (const [i, d] of pull) {
      if (nodes[i].kids.length > 3) continue;
      d.normalize().addScaledVector(UP, kind.rise);
      const back = nodes[i].from;
      if (back >= 0) d.addScaledVector(nodes[i].p.clone().sub(nodes[back].p).normalize(), 0.55);
      d.x += r.range(-crooked, crooked);
      d.y += r.range(-crooked, crooked);
      d.z += r.range(-crooked, crooked);
      add(nodes[i].p.clone().addScaledVector(d.normalize(), step), i);
    }
    if (nodes.length === from) break;
    notice(from);
    for (let i = lights.length - 1; i >= 0; i--) if (lights[i].d < reached) lights.splice(i, 1);
  }
  return nodes;
}

/** Leonardo's rule: the wood below a fork is as strong as the branches above it together. */
function thicken(nodes, kind) {
  const load = nodes.map(() => 0);
  for (let i = nodes.length - 1; i > 0; i--) {
    if (!nodes[i].kids.length) load[i] = 1;
    load[nodes[i].from] += load[i];
  }
  const power = Math.log(load[0]) / Math.log(kind.girth / TIP);
  nodes.forEach((n, i) => {
    n.r = TIP * load[i] ** (1 / power);
  });
}

/** Turns chains of nodes into bent tubes and returns the thin wood on which leaves grow. */
function buildWood(shape, nodes, kind, r, plain = false) {
  const twigs = [],
    ribs = { count: Math.round(r.range(4, 7)), deep: 0.16, phase: r() * 6.3 },
    height = kind.height;
  const chains = [[0, null]];
  while (chains.length) {
    const [first, start] = chains.pop(),
      line = start ? [start] : [];
    for (let i = first; i !== undefined;) {
      const kids = [...nodes[i].kids].sort((a, b) => nodes[b].r - nodes[a].r),
        n = nodes[i];
      line.push({ p: n.p, r: n.r });
      // a side branch begins inside the wood it leaves
      for (const kid of kids.slice(1)) chains.push([kid, { p: n.p, r: Math.min(n.r * 0.8, nodes[kid].r * 1.25) }]);
      i = kids[0];
    }
    if (line.length < 2) continue;
    const thick = line[start ? 1 : 0].r,
      base = !start,
      phase = r() * 6.3,
      rank = rankOf(thick);
    if (plain && rank > FAR) continue;
    const curve = new THREE.CatmullRomCurve3(
        line.map((q) => q.p),
        false,
        'centripetal',
      ),
      last = line.length - 1;
    const fine = plain ? 0.5 : thick > 0.05 ? 2 : thick > 0.012 ? 1.4 : 1,
      count = Math.max(2, Math.round(last * fine));
    const points = [];
    for (let k = 0; k <= count; k++) {
      const t = k / count,
        f = t * last,
        i = Math.min(last - 1, Math.floor(f)),
        p = curve.getPoint(t);
      let radius = lerp(line[i].r, line[i + 1].r, f - i);
      if (base) {
        radius *= 1 + kind.roots * Math.exp((-Math.max(0, p.y) * 3.4) / Math.max(0.6, kind.girth * 3));
        if (kind.knob) radius *= 1 + (kind.knob - 1) * Math.exp(-(((p.y - kind.trunk * height) / 0.28) ** 2));
      }
      const loose = clamp01((0.03 - radius) / 0.03) * 0.5;
      points.push({ p, r: radius, loose, shade: 0.9 });
      if (radius < Math.max(0.02, kind.girth * 0.055)) twigs.push({ p, dir: curve.getTangent(t), end: k === count, r: radius });
    }
    const sides = plain ? (thick > 0.12 ? 6 : 3) : thick > 0.12 ? 14 : thick > 0.05 ? 8 : thick > 0.018 ? 5 : 3;
    shape.tube(points, sides, {
      tile: kind.bark,
      rank,
      phase,
      scale: Math.min(0.62, Math.max(0.3, thick * 2.2)),
      ribs: base && !plain ? ribs : null,
    });
  }
  return twigs;
}

/** Hanging wood carries its whips in tufts with free air between them: 0 in the gaps, up to 1 in the middle of a tuft. */
function tufts(r) {
  const [a, b, c] = [r() * 6.3, r() * 6.3, r() * 6.3],
    around = r.range(1.7, 2.1);
  return (p) => clamp01(Math.sin(p.x * around + a) * Math.sin(p.z * around + b) * 0.9 + Math.sin(p.y * 1.6 + c) * 0.3 + 0.24);
}

function buildLeaves(shape, twigs, kind, crown, r) {
  const ends = twigs.filter((t) => t.end);
  const out = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const spots = [],
    tuft = tufts(r),
    bearing = kind.hang ? twigs.filter(({ p }) => tuft(p) > 0) : twigs;
  for (let i = 0; i < kind.sprays; i++) {
    const twig = i < ends.length && !kind.hang ? ends[i] : r.pick(bearing);
    const p = twig.p.clone();
    if (!twig.end) p.addScaledVector(twig.dir, r.range(-0.5, 0.5) * kind.step);
    if (i > ends.length * 2) p.add(new THREE.Vector3(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).multiplyScalar(kind.size[0] * 0.45));
    spots.push({ p, twig });
  }
  const dark = shading(
    spots.map((s) => s.p),
    crown,
  );
  const soft = (p, face) => {
    const n = p.clone().sub(crown.middle);
    n.set(n.x / crown.wide, (n.y / (crown.y1 - crown.y0)) * 1.6, n.z / crown.wide).normalize();
    return n
      .addScaledVector(face, 0.35 * Math.sign(face.dot(n) || 1))
      .addScaledVector(UP, 0.3)
      .normalize();
  };
  spots.forEach(({ p, twig }, i) => {
    out
      .copy(p)
      .sub(crown.middle)
      .setY((p.y - crown.middle.y) * 0.7)
      .normalize();
    const size = r.range(...kind.size),
      shade = dark(p, out),
      phase = r() * 6.3,
      rank = FAR + (((1 - FAR) * i) / spots.length) * 0.985;
    const look = { tile: r.pick(kind.leaves), rank, shade, phase, normal: soft };
    if (kind.hang) {
      // a few whips on each card, bent over the wood that carries them; few are long
      const long = lerp(...kind.hang, tuft(twig.p) * r.range(0.35, 1)),
        turn = r() * 3.14;
      const whips = size / kind.strip,
        high = Math.max(1, Math.round(long / 1.5));
      right.set(Math.cos(turn), 0, Math.sin(turn));
      shape.card(p, dir.copy(out).setY(0).multiplyScalar(r.range(0.3, 1)).addScaledVector(DOWN, r.range(0.2, 0.8)).normalize(), right, {
        ...look,
        wide: size,
        high: long,
        window: [r() * (1 - whips), high, whips, -high],
        droop: 2.4,
        steps: 3,
        taper: 0.55,
        loose: 2.2,
      });
      return;
    }
    dir
      .copy(twig.dir)
      .multiplyScalar(twig.end ? 1.2 : 0.35)
      .addScaledVector(out, 0.75);
    dir.x += r.range(-0.7, 0.7);
    dir.y += r.range(-0.4, 0.55) + kind.rise * 0.6;
    dir.z += r.range(-0.7, 0.7);
    dir.y -= kind.droop * r.range(0.2, 1.3);
    dir.normalize();
    // leaves turn their faces up and outward
    up.copy(UP).addScaledVector(out, 0.7);
    up.x += r.range(-0.8, 0.8);
    up.z += r.range(-0.8, 0.8);
    right.crossVectors(dir, up).normalize();
    if (r() < 0.5) right.negate();
    const part = size / kind.strip,
      window = kind.strip ? [r() * (1 - part), 1, part, -part] : undefined;
    shape.card(p, dir, right, { ...look, wide: size, high: size, window, steps: 1, loose: r.range(0.7, 1.2) });
  });
  buildBoughs(shape, spots, { kind, crown, dark, normal: soft, tuft, r });
  if (kind.fruit) {
    const [quarter, radius, count] = kind.fruit;
    for (let i = 0; i < count; i++) {
      const { p } = r.pick(spots),
        at = p.clone().add(new THREE.Vector3(r.range(-0.08, 0.08), -r.range(0.03, 0.1), r.range(-0.08, 0.08)));
      shape.berry(at, radius * r.range(0.8, 1.1), {
        tile: PLANT.fruit,
        quarter,
        rank: 0.75 + r() * 0.2,
        shade: dark(p, out.set(0, -1, 0)),
      });
    }
  }
}

/** Each one as far as possible from those before it, so that any first part of them covers the whole crown. */
function spread(points, count) {
  const gap = points.map(() => Infinity),
    chosen = [];
  for (let next = 0; chosen.length < Math.min(count, points.length);) {
    const at = points[next];
    chosen.push(at);
    let widest = -1;
    points.forEach((p, i) => {
      gap[i] = Math.min(gap[i], p.distanceToSquared(at));
      if (gap[i] > widest) {
        widest = gap[i];
        next = i;
      }
    });
  }
  return chosen;
}

/** Two crossed cards for every bough, held in the middle, so that they grow and shrink in place. */
function buildBoughs(shape, spots, { kind, crown, dark, normal, tuft, r }) {
  const { tile, count, size: sizes } = kind.boughs,
    out = new THREE.Vector3(),
    dir = new THREE.Vector3(),
    foot = new THREE.Vector3();
  const right = new THREE.Vector3(),
    side = new THREE.Vector3(),
    every = Math.max(1, Math.floor(spots.length / 1500));
  const places = spread(
    spots.filter((_, i) => i % every === 0).map(({ p }) => p),
    count,
  );
  places.forEach((p, i) => {
    out
      .copy(p)
      .sub(crown.middle)
      .setY((p.y - crown.middle.y) * 0.7)
      .normalize();
    const size = r.range(...sizes),
      order = (i / places.length) * 0.985,
      look = { tile, shade: dark(p, out) ** 1.5, phase: r() * 6.3 };
    // lit as one mass: a face of its own would make every card stand out
    const cards = { ...look, wide: size, high: size, steps: 1, droop: 0, loose: 0.6, normal: (c) => normal(c, out) };
    if (kind.hang) {
      dir.copy(DOWN).addScaledVector(out, r.range(0, 0.25)).normalize();
      Object.assign(cards, { window: [0, 1, 1, -1], high: lerp(...kind.hang, tuft(p) * r.range(0.6, 1)) * 1.25, loose: 1.2 });
    } else {
      side.set(r.range(-0.6, 0.6), r.range(0, 0.6) + kind.rise - kind.droop * 0.5, r.range(-0.6, 0.6));
      dir.copy(out).multiplyScalar(0.8).add(side).normalize();
    }
    const middle = p.clone().addScaledVector(kind.hang ? dir : out, kind.hang ? cards.high * 0.5 : size * -0.2);
    foot.copy(middle).addScaledVector(dir, cards.high * -0.5);
    side.set(r() - 0.5, r() - 0.5, r() - 0.5);
    right.crossVectors(dir, side).normalize();
    // from far off one card is enough, so the second ones are the first to go
    shape.card(foot, dir, right, { ...cards, hold: middle, rank: (FAR * order) / 2 });
    right.applyAxisAngle(dir, r.range(1.1, 1.9));
    shape.card(foot, dir, right, { ...cards, hold: middle, rank: (FAR * (1 + order)) / 2, phase: cards.phase + 2 });
  });
}

/** Light that reaches a point through the leaves above and outside it, counted in a coarse grid. */
function shading(points, crown) {
  const cell = Math.max(0.35, crown.wide / 9);
  const grid = new Map();
  const key = (p) => `${Math.floor(p.x / cell)},${Math.floor(p.y / cell)},${Math.floor(p.z / cell)}`;
  for (const p of points) grid.set(key(p), (grid.get(key(p)) ?? 0) + 1);
  const typical = points.length / Math.max(1, grid.size),
    q = new THREE.Vector3();
  const along = (p, d) => {
    let sum = 0;
    for (let i = 1; i <= 6; i++) sum += (grid.get(key(q.copy(p).addScaledVector(d, i * cell))) ?? 0) / typical;
    return Math.exp(-sum * 0.42);
  };
  return (p, out) => 0.22 + 0.78 * Math.max(along(p, UP) * 0.95, along(p, out));
}
