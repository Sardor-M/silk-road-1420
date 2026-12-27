import * as THREE from 'three/webgpu';
import { random, lerp } from '../../world/landscape/noise.js';
import { PLANT } from '../tiles.js';
import { PlantShape, joinShapes } from './shape.js';
import { Copies } from './copies.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** The eight strips of the blade tile. */
const STRIP = { green: 0, dark: 1, dry: 2, foxtail: 3, barley: 4, reedLeaf: 5, cane: 6, straw: 7 };
const strip = (name) => [STRIP[name] / 8 + 0.015, 0.02, 0.095, 0.95];
const quarter = (i) => [(i % 2) * 0.5 + 0.005, i < 2 ? 0.505 : 0.005, 0.49, 0.49];

/** One bent, tapering blade standing at p. */
function blade(shape, r, p, { strip, high, wide, lean, turn, rank, shade = 1, steps = 2, taper = 0.12, loose = 1 }) {
  const dir = V(Math.cos(turn) * lean, 1, Math.sin(turn) * lean).normalize(),
    side = turn + Math.PI / 2 + r.range(-0.5, 0.5);
  const right = V(Math.cos(side), 0, Math.sin(side));
  shape.card(p, dir, right, {
    wide,
    high,
    tile: PLANT.blades,
    window: [strip / 8 + 0.008, 0.01, 0.109, 0.97],
    rank,
    shade,
    steps,
    taper,
    loose,
    droop: lean * r.range(0.6, 1.6),
    phase: r() * 6.3,
    normal: (c, face) =>
      face
        .clone()
        .multiplyScalar(0.45)
        .add(V(0, 0.9, 0))
        .normalize(),
  });
}

const foot = (r, spread) => {
  const a = r() * 6.283,
    d = Math.sqrt(r()) * spread;
  return V(Math.cos(a) * d, -0.01, Math.sin(a) * d);
};

function grass(r, { blades, high, spread, dry = 0.15, heads = 0, head = 'foxtail', lean = 0.45, wide = 0.0105 }) {
  const s = new PlantShape();
  for (let i = 0; i < blades; i++) {
    const strip = r() < dry ? STRIP.dry : r() < 0.55 ? STRIP.green : STRIP.dark;
    blade(s, r, foot(r, spread), {
      strip,
      high: high * r.range(0.45, 1.1),
      wide: wide * r.range(0.7, 1.3),
      lean: r.range(0.05, lean),
      turn: r() * 6.283,
      rank: i / blades,
      shade: r.range(0.75, 1),
    });
  }
  for (let i = 0; i < heads; i++) {
    const p = foot(r, spread * 0.7),
      turn = r() * 6.283,
      lean2 = r.range(0.05, 0.3),
      tall = high * r.range(1.2, 1.7);
    const top = p.clone().add(V(Math.cos(turn) * lean2 * tall, tall, Math.sin(turn) * lean2 * tall));
    s.tube(
      [
        { p, r: 0.0022 },
        {
          p: p
            .clone()
            .lerp(top, 0.5)
            .add(V(0, tall * 0.04, 0)),
          r: 0.0019,
        },
        { p: top, r: 0.0015 },
      ],
      3,
      { tile: PLANT.blades, window: strip('straw'), rank: 0.5, loose: 0.8 },
    );
    for (const q of [0, 1.57]) {
      s.card(top, V(Math.cos(turn) * 0.5, 0.8, Math.sin(turn) * 0.5).normalize(), V(Math.cos(turn + q), 0, Math.sin(turn + q)), {
        wide: 0.026,
        high: head === 'barley' ? 0.1 : 0.07,
        tile: PLANT.blades,
        window: [STRIP[head] / 8, 0.05, 0.125, 0.93],
        rank: 0.5,
        droop: 0.5,
        phase: turn,
        normal: (c, face) =>
          face
            .clone()
            .multiplyScalar(0.4)
            .add(V(0, 0.9, 0))
            .normalize(),
      });
    }
  }
  return s;
}

/**
 * Kovyl: a tuft of thin rolled leaves, and long awns with hairs that stream in the wind. The hairs borrow the plume of the
 * reed; a place turns them silver with its tint.
 */
function featherGrass(r, { leaves, awns, high, spread }) {
  const s = grass(r, { blades: leaves, high: high * 0.6, spread, dry: 0.75, lean: 0.7, wide: 0.0055 });
  const soft = (c, face) =>
    face
      .clone()
      .multiplyScalar(0.35)
      .add(V(0, 0.9, 0))
      .normalize();
  for (let i = 0; i < awns; i++) {
    const p = foot(r, spread * 0.6),
      turn = r() * 6.283,
      out = r.range(0.1, 0.5),
      rank = 0.12 + (i / awns) * 0.85;
    const dir = V(Math.cos(turn) * out, 1, Math.sin(turn) * out).normalize(),
      tall = high * r.range(0.5, 0.95);
    const side = turn + r.range(0.9, 2.2),
      right = V(Math.cos(side), 0, Math.sin(side)),
      look = { rank, phase: turn, normal: soft };
    s.card(p, dir, right, { ...look, wide: 0.0028, high: tall, tile: PLANT.blades, window: strip('dry'), steps: 1, loose: 0.6 });
    s.card(p.clone().addScaledVector(dir, tall), dir, right, {
      ...look,
      wide: r.range(0.009, 0.016),
      high: high * r.range(0.45, 0.8),
      tile: PLANT.plume,
      window: [0.36, 0.08, 0.41, 0.9],
      steps: 3,
      droop: r.range(0.8, 1.7),
      loose: 1.3,
    });
  }
  return s;
}

/** Low leaves of ditch and wayside weeds; which: 0 plantain, 1 dandelion, 2 mallow, 3 mint. */
function herb(r, which, count, size, spread) {
  const s = new PlantShape();
  for (let i = 0; i < count; i++) {
    const turn = i * 2.4 + r.range(-0.3, 0.3),
      up = [0.55, 0.28, 0.9, 1.6][which] * r.range(0.6, 1.4),
      k = size * r.range(0.6, 1.15);
    const dir = V(Math.cos(turn), up, Math.sin(turn)).normalize(),
      right = V(-Math.sin(turn), 0, Math.cos(turn));
    s.card(foot(r, spread), dir, right, {
      wide: k,
      high: k,
      tile: PLANT.herbs,
      window: quarter(which),
      rank: i / count,
      shade: r.range(0.7, 1),
      droop: 0.55,
      cup: 0.18,
      loose: 0.7,
      phase: turn,
    });
  }
  return s;
}

/** A round bush of crossing cards: camel thorn, wormwood. */
function bush(r, tile, count, size, spread) {
  const s = new PlantShape();
  for (let i = 0; i < count; i++) {
    const turn = i * 2.4 + r.range(-0.4, 0.4),
      out = r.range(0.05, 0.95),
      k = size * r.range(0.65, 1.1),
      p = foot(r, spread);
    const dir = V(Math.cos(turn) * out, 1, Math.sin(turn) * out).normalize(),
      side = turn + r.range(0.6, 2.4);
    s.card(p, dir, V(Math.cos(side), 0, Math.sin(side)), {
      wide: k * 1.05,
      high: k,
      tile,
      rank: i / count,
      shade: lerp(0.6, 1, out),
      droop: 0.15,
      loose: 0.35,
      phase: turn,
      normal: (c, face) =>
        V(c.x, c.y * 0.9 + 0.05, c.z)
          .normalize()
          .addScaledVector(face, 0.4)
          .normalize(),
    });
  }
  return s;
}

/**
 * Common reed: a few pictures of a whole stand, and between them real stalks that show from close by. Bent and broken
 * ones among the upright, some with last year's plume.
 */
function reeds(r, stalks, high, { plumes = 0.4, spread = 0.35, dry = 0.2 } = {}) {
  const s = new PlantShape();
  for (let i = 0; i < 5; i++) {
    const turn = i * 1.26 + r.range(-0.3, 0.3),
      out = r.range(0, 0.12),
      size = high * r.range(0.85, 1.12);
    s.card(foot(r, spread * 0.5), V(Math.cos(turn) * out, 1, Math.sin(turn) * out).normalize(), V(-Math.sin(turn), 0, Math.cos(turn)), {
      wide: size * 0.8,
      high: size,
      tile: PLANT.reed,
      window: [0.1, 0.01, 0.8, 0.98],
      rank: i * 0.05,
      droop: 0.12,
      loose: 0.25,
      phase: turn,
      normal: (c, face) => V(c.x, 1, c.z).normalize().addScaledVector(face, 0.4).normalize(),
    });
  }
  for (let i = 0; i < stalks; i++) {
    const p = foot(r, spread);
    const turn = r() * 6.283;
    const tall = high * r.range(0.55, 1.12);
    const lean = r.range(0.02, 0.22);
    const snapped = r() < 0.1;
    const rank = 0.55 + (i / stalks) * 0.35;
    const at = (t) => {
      const k = snapped ? Math.min(t, 0.55) : t,
        over = snapped ? Math.max(0, t - 0.55) : 0;
      return p
        .clone()
        .add(
          V(
            Math.cos(turn) * (lean * k * k + over * 0.8) * tall,
            (k - over * 0.45) * tall,
            Math.sin(turn) * (lean * k * k + over * 0.8) * tall,
          ),
        );
    };
    const points = Array.from({ length: 4 }, (_, k) => ({
      p: at(k / 3),
      r: lerp(0.0048, 0.002, k / 3),
      shade: lerp(0.6, 1, k / 3),
      loose: (k / 3) * 0.6,
    }));
    s.tube(points, 3, { tile: PLANT.blades, window: strip(r() < dry ? 'straw' : 'cane'), rank, phase: turn });
    const old = r() < dry;
    for (let k = 0, n = Math.round(tall * 7); k < n; k++) {
      const t = 0.22 + (0.72 * k) / n,
        a = turn + k * 3.14 + r.range(-0.7, 0.7);
      const dir = V(Math.cos(a) * 0.55, 1, Math.sin(a) * 0.55).normalize(),
        side = a + 1.57;
      s.card(at(t), dir, V(Math.cos(side), 0, Math.sin(side)), {
        wide: 0.03 * r.range(0.7, 1.2),
        high: r.range(0.32, 0.58),
        tile: PLANT.blades,
        window: [(old ? STRIP.dry : STRIP.reedLeaf) / 8 + 0.01, 0.01, 0.105, 0.97],
        rank: Math.max(rank, 0.6 + 0.35 * r()),
        shade: lerp(0.5, 1, t),
        steps: 2,
        taper: 0.08,
        droop: r.range(0.5, 1.5),
        loose: 0.6,
        phase: a,
        normal: (c, face) =>
          face
            .clone()
            .multiplyScalar(0.6)
            .add(V(Math.cos(a) * 0.3, 0.6, Math.sin(a) * 0.3))
            .normalize(),
      });
    }
    if (r() < plumes && !snapped) {
      for (const q of [0.4, 1.97]) {
        const side = turn + q;
        s.card(at(0.97), V(Math.cos(turn) * 0.25, 1, Math.sin(turn) * 0.25).normalize(), V(Math.cos(side), 0, Math.sin(side)), {
          wide: 0.26,
          high: 0.3,
          tile: PLANT.plume,
          rank,
          droop: 0.4,
          loose: 1.1,
          phase: turn,
        });
      }
    }
  }
  return s;
}

/** Things that lie flat on the ground: fallen leaves and straws. */
function strewn(r, count, spread, { leaves = null, straw = 0 }) {
  const s = new PlantShape();
  for (let i = 0; i < count; i++) {
    const p = foot(r, spread).setY(r.range(0.002, 0.01)),
      turn = r() * 6.283,
      tilt = r.range(-0.1, 0.35);
    const dir = V(Math.cos(turn), tilt, Math.sin(turn)).normalize();
    const right = V(-Math.sin(turn), r.range(-0.3, 0.3), Math.cos(turn)).normalize();
    const look = {
      rank: i / count,
      shade: r.range(0.75, 1),
      loose: 0,
      phase: turn,
      normal: (c, face) => (face.y < 0 ? face.clone().negate() : face.clone()).add(V(0, 0.6, 0)).normalize(),
    };
    if (r() < straw) {
      const long = r.range(0.05, 0.22),
        w = r.range(0.0022, 0.004);
      s.card(p, dir.setY(tilt * 0.3).normalize(), right, {
        ...look,
        wide: w,
        high: long,
        tile: PLANT.blades,
        window: [STRIP.straw / 8 + 0.03, 0.05, 0.06, 0.5],
        droop: tilt * 0.6,
        steps: 2,
      });
    } else {
      const k = r.range(0.06, 0.1);
      s.card(p, dir, right, {
        ...look,
        wide: k,
        high: k,
        tile: PLANT.fallen,
        window: quarter(r.pick(leaves)),
        droop: r.range(-0.4, 0.8),
        cup: r.range(0.1, 0.8),
        steps: 2,
      });
    }
  }
  return s;
}

/** Rounded lumps with dents, half sunk: stones, clods, droppings. */
function lumps(r, count, spread, { size, tile, flat = 0.7, sunk = 0.3, fine = 0 }) {
  const s = new PlantShape(),
    ball = new THREE.IcosahedronGeometry(1, fine),
    p = ball.attributes.position,
    n = V(0, 0, 0),
    at = V(0, 0, 0);
  for (let i = 0; i < count; i++) {
    const k = size[0] * (size[1] / size[0]) ** (r() ** 2.2);
    const c = foot(r, spread);
    const a = r() * 6.283;
    const stretch = r.range(0.75, 1.35);
    const rank = (i / count) * 0.9 * (1 - (k / size[1]) * 0.4);
    const cuts = Array.from({ length: 5 }, () => [V(r() - 0.5, r() - 0.3, r() - 0.5).normalize(), r.range(0.62, 0.95)]);
    c.y = k * flat * (0.5 - sunk);
    const first = s.count,
      made = new Map(),
      index = [],
      points = [];
    for (let q = 0; q < p.count; q++) {
      n.fromBufferAttribute(p, q);
      const key = n
        .toArray()
        .map((x) => x.toFixed(3))
        .join();
      if (!made.has(key)) {
        made.set(key, points.length);
        let d = 1;
        for (const [m, w] of cuts) d = Math.min(d, w / Math.max(0.01, n.dot(m)));
        points.push(
          V(n.x * d * stretch, n.y * d * flat, (n.z * d) / stretch)
            .applyAxisAngle(V(0, 1, 0), a)
            .multiplyScalar(k),
        );
      }
      index.push(made.get(key));
    }
    const normals = points.map(() => V(0, 0, 0));
    for (let q = 0; q < index.length; q += 3) {
      const [x, y, z] = [index[q], index[q + 1], index[q + 2]];
      const f = points[y].clone().sub(points[x]).cross(points[z].clone().sub(points[x]));
      for (const j of [x, y, z]) normals[j].add(f);
    }
    points.forEach((q, j) =>
      s.corner(at.copy(q).add(c), normals[j].normalize(), (q.x + q.y * 0.6) * 5 + i * 0.37, (q.z - q.y * 0.5) * 5 + i * 0.21, c, rank, [
        tile,
        0.6 + 0.4 * ((q.y / k) * 0.5 + 0.5),
        0,
        0,
      ]),
    );
    s.pieces.push({ rank, index: index.map((j) => first + j) });
  }
  return s;
}

/** What can be scattered. Each has a few shapes, a height, and how far away (metres, at high quality) it is still drawn. */
export const COVER = {
  grass: {
    reach: 26,
    high: 0.2,
    make: [
      (r) => grass(r, { blades: 46, high: 0.17, spread: 0.1 }),
      (r) => grass(r, { blades: 34, high: 0.24, spread: 0.08, heads: 3 }),
      (r) => grass(r, { blades: 60, high: 0.11, spread: 0.15, lean: 0.8 }),
    ],
  },
  dryGrass: {
    reach: 26,
    high: 0.25,
    make: [
      (r) => grass(r, { blades: 40, high: 0.24, spread: 0.07, dry: 0.95, heads: 5, head: 'barley' }),
      (r) => grass(r, { blades: 52, high: 0.15, spread: 0.11, dry: 0.85, lean: 0.75 }),
      (r) => grass(r, { blades: 26, high: 0.36, spread: 0.05, dry: 0.9, heads: 4, lean: 0.3, wide: 0.0085 }),
    ],
  },
  /** Feather grass and fescue tussocks of the steppe. */
  tussock: {
    reach: 40,
    high: 0.45,
    make: [
      (r) => grass(r, { blades: 110, high: 0.42, spread: 0.09, dry: 0.7, lean: 0.55, wide: 0.0085 }),
      (r) => grass(r, { blades: 80, high: 0.5, spread: 0.07, dry: 0.8, heads: 7, lean: 0.4, wide: 0.008 }),
    ],
  },
  featherGrass: {
    reach: 40,
    high: 0.6,
    make: [
      (r) => featherGrass(r, { leaves: 34, awns: 44, high: 0.6, spread: 0.08 }),
      (r) => featherGrass(r, { leaves: 26, awns: 30, high: 0.48, spread: 0.06 }),
    ],
  },
  herbs: {
    reach: 20,
    high: 0.16,
    make: [
      (r) => herb(r, 0, 9, 0.19, 0.02),
      (r) => herb(r, 1, 11, 0.2, 0.015),
      (r) => herb(r, 2, 14, 0.17, 0.06),
      (r) => herb(r, 3, 18, 0.24, 0.09),
    ],
  },
  camelThorn: { reach: 45, high: 0.5, make: [(r) => bush(r, PLANT.thorn, 26, 0.5, 0.09), (r) => bush(r, PLANT.thorn, 18, 0.38, 0.07)] },
  wormwood: {
    reach: 45,
    high: 0.45,
    make: [(r) => bush(r, PLANT.wormwood, 26, 0.44, 0.08), (r) => bush(r, PLANT.wormwood, 18, 0.32, 0.06)],
  },
  reeds: {
    reach: 90,
    high: 2.6,
    make: [
      (r) => reeds(r, 6, 2.6),
      (r) => reeds(r, 5, 2.1, { plumes: 0.15, spread: 0.28 }),
      (r) => reeds(r, 7, 3.1, { plumes: 0.6, dry: 0.4 }),
    ],
  },
  leaves: {
    reach: 18,
    high: 0.05,
    make: [(r) => strewn(r, 16, 0.45, { leaves: [0, 0, 1, 3] }), (r) => strewn(r, 9, 0.35, { leaves: [1, 2, 3] })],
  },
  straw: { reach: 16, high: 0.05, make: [(r) => strewn(r, 34, 0.35, { straw: 1 }), (r) => strewn(r, 60, 0.28, { straw: 1 })] },
  pebbles: {
    reach: 20,
    high: 0.05,
    make: [
      (r) => lumps(r, 16, 0.55, { size: [0.006, 0.026], tile: PLANT.stone }),
      (r) => lumps(r, 9, 0.4, { size: [0.008, 0.04], tile: PLANT.stone }),
    ],
  },
  stones: {
    reach: 60,
    high: 0.3,
    make: [
      (r) => lumps(r, 3, 0.35, { size: [0.05, 0.16], tile: PLANT.stone, fine: 1, sunk: 0.35 }),
      (r) => lumps(r, 1, 0.01, { size: [0.13, 0.2], tile: PLANT.stone, fine: 2 }),
    ],
  },
  /** Camel, donkey and sheep droppings, dry and half trodden. */
  dung: {
    reach: 16,
    high: 0.05,
    make: [
      (r) => lumps(r, 14, 0.1, { size: [0.013, 0.021], tile: PLANT.dung, flat: 0.8, sunk: 0.1 }),
      (r) => lumps(r, 24, 0.16, { size: [0.006, 0.01], tile: PLANT.dung, sunk: 0.1 }),
      (r) => lumps(r, 5, 0.09, { size: [0.03, 0.045], tile: PLANT.dung, fine: 1, flat: 0.6, sunk: 0.15 }),
    ],
  },
  clods: { reach: 18, high: 0.06, make: [(r) => lumps(r, 12, 0.3, { size: [0.008, 0.035], tile: PLANT.dung, flat: 0.75 })] },
};

const joined = new Map();
const shapeOf = (kind) => {
  if (!joined.has(kind)) {
    const shapes = COVER[kind].make.map((make, i) => make(random(311 + i * 53 + kind.length * 7)).finish());
    joined.set(kind, joinShapes(shapes));
  }
  return joined.get(kind);
};

const CELL = 6;
/** The list is made anew after this many metres, or this cosine of a turn. Until then a margin hides what is missing. */
const STEP = 1.5,
  TURN = Math.cos(0.12),
  MARGIN = 0.16;
/** What stands this close may throw a shadow into the picture from behind the visitor. */
const BESIDE = 5;

/**
 * Small things on the ground. list: { kind, x, z, y, size?, turn?, tint? }. Any number may be given: only those
 * near the visitor are drawn, and they shrink into the ground at the edge of their reach.
 */
export function createCover(list, { material, most = 1400, far = 1 }) {
  const r = random(1234),
    group = new THREE.Group(),
    kinds = new Map();
  group.name = 'ground cover';
  for (const t of list) {
    const kind = COVER[t.kind];
    if (!kinds.has(t.kind)) {
      const copies = new Copies(shapeOf(t.kind), material, most);
      copies.object.castShadow = kind.high > 0.1;
      group.add(copies.object);
      kinds.set(t.kind, { high: kind.high, forms: kind.make.length, reach: kind.reach * far, copies, cells: new Map() });
    }
    const { cells, forms } = kinds.get(t.kind),
      key = `${Math.floor(t.x / CELL)},${Math.floor(t.z / CELL)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push({
      x: t.x,
      y: t.y ?? 0,
      z: t.z,
      turn: t.turn ?? r() * 6.283,
      scale: (t.size ?? 1) * r.range(0.75, 1.25),
      tint: t.tint ?? r.range(-0.5, 0.6),
      form: Math.floor(r() * forms),
    });
  }

  const from = new THREE.Vector3(1e9, 0, 0),
    toward = new THREE.Vector3(),
    facing = new THREE.Vector3();
  const view = new THREE.Frustum(),
    matrix = new THREE.Matrix4(),
    ball = new THREE.Sphere();
  let zoom = 0;

  function collect({ cells, copies, reach, high }, eye) {
    copies.clear();
    const n = Math.ceil(reach / CELL),
      cx = Math.floor(eye.x / CELL),
      cz = Math.floor(eye.z / CELL),
      near = [];
    for (let i = -n; i <= n; i++) {
      for (let j = -n; j <= n; j++) {
        for (const t of cells.get(`${cx + i},${cz + j}`) ?? []) {
          t.away = Math.hypot(t.x - eye.x, t.z - eye.z);
          if (t.away > reach + STEP) continue;
          ball.center.set(t.x, t.y + (high * t.scale) / 2, t.z);
          ball.radius = STEP + high * t.scale + t.away * MARGIN;
          if (t.away < BESIDE || view.intersectsSphere(ball)) near.push(t);
        }
      }
    }
    near.sort((a, b) => a.away - b.away);
    for (const t of near) copies.add(t.x, t.y, t.z, t.turn, t.scale, high * t.scale, t.tint, -reach, t.away, t.form);
    copies.show(Infinity, (size) => (size < Math.min(100, 16 + high * 60) ? Infinity : 0));
  }

  return {
    object: group,
    update(camera) {
      const eye = camera.position;
      camera.getWorldDirection(facing);
      const still = from.distanceToSquared(eye) < STEP * STEP && toward.dot(facing) > TURN;
      if (still && zoom === camera.projectionMatrix.elements[0]) return;
      from.copy(eye);
      toward.copy(facing);
      zoom = camera.projectionMatrix.elements[0];
      view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
      for (const kind of kinds.values()) collect(kind, eye);
    },
  };
}
