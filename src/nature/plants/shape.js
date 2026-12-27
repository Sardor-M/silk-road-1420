import * as THREE from 'three/webgpu';

const SIZES = { position: 3, normal: 3, uv: 2, anchor: 4, traits: 4 };
const X = new THREE.Vector3(1, 0, 0),
  Y = new THREE.Vector3(0, 1, 0);

/** Collects the pieces of a plant. Every piece has a rank: 0 is always drawn, 1 only from close by. */
export class PlantShape {
  constructor() {
    this.data = { position: [], normal: [], uv: [], anchor: [], traits: [] };
    this.pieces = [];
  }

  get count() {
    return this.data.position.length / 3;
  }

  corner(p, n, u, v, anchor, rank, traits) {
    const d = this.data;
    d.position.push(p.x, p.y, p.z);
    d.normal.push(n.x, n.y, n.z);
    d.uv.push(u, v);
    d.anchor.push(anchor.x, anchor.y, anchor.z, rank);
    d.traits.push(...traits);
  }

  /**
   * A bent tube through points { p, r }. Corners hang on the middle line, so a branch that fades out becomes a thread.
   * ribs: { count, deep, phase } flutes the foot of a trunk. window: a part of the tile, as for cards.
   */
  tube(points, sides, { tile, rank = 0, shade = 1, loose = 0, phase = 0, scale = 0.5, ribs = null, window = null }) {
    const first = this.count;
    const dir = new THREE.Vector3();
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const n = new THREE.Vector3();
    const p = new THREE.Vector3();
    const around = Math.max(1, Math.round((points[0].r * 6.283) / scale)) * (points[0].r < 0.03 ? 0.25 : 1);
    let run = 0;
    points.forEach((q, i) => {
      const before = points[Math.max(0, i - 1)],
        after = points[Math.min(points.length - 1, i + 1)];
      dir.subVectors(after.p, before.p).normalize();
      if (i === 0) a.copy(Math.abs(dir.x) > 0.8 ? Y : X);
      else run += q.p.distanceTo(before.p);
      b.crossVectors(dir, a).normalize();
      a.crossVectors(b, dir).normalize();
      for (let k = 0; k <= sides; k++) {
        const t = (k / sides) * Math.PI * 2;
        const rib = ribs
          ? 1 + Math.sin(t * ribs.count + ribs.phase) * ribs.deep * Math.exp(-run * 2.2) + Math.sin(t * 3 + run * 1.7 + ribs.phase) * 0.05
          : 1;
        n.copy(a).multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t));
        p.copy(q.p).addScaledVector(n, q.r * rib);
        const u = window ? window[0] + Math.abs((k / sides) * 2 - 1) * window[2] : (k / sides) * around;
        const v = window ? window[1] + (i / (points.length - 1)) * window[3] : run / scale;
        this.corner(p, n, u, v, q.p, rank, [tile, q.shade ?? shade, q.loose ?? loose, phase]);
      }
    });
    const w = sides + 1,
      index = [];
    for (let i = 0; i < points.length - 1; i++) {
      for (let k = 0; k < sides; k++) {
        const q = first + i * w + k;
        index.push(q, q + 1, q + w, q + 1, q + w + 1, q + w);
      }
    }
    this.pieces.push({ rank, index });
  }

  /**
   * A picture on a card that starts at `at`, runs along `dir` and droops. window: [u, v, wide, high] in its tile.
   * normal(p): the soft normal that lets many cards look like one mass. hold: the point toward which the card shrinks.
   */
  card(
    at,
    dir,
    right,
    {
      wide,
      high,
      tile,
      window = [0, 0, 1, 1],
      rank = 0,
      shade = 1,
      loose = 1,
      phase = 0,
      droop = 0.2,
      cup = 0,
      steps = 2,
      normal,
      taper = 1,
      hold = at,
    },
  ) {
    const first = this.count,
      p = at.clone(),
      d = dir.clone(),
      face = new THREE.Vector3(),
      c = new THREE.Vector3(),
      index = [];
    const cols = cup ? 3 : 2;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        half = (wide / 2) * (1 + (taper - 1) * t);
      face.crossVectors(right, d).normalize();
      for (let k = 0; k < cols; k++) {
        const s = (k / (cols - 1)) * 2 - 1;
        c.copy(p)
          .addScaledVector(right, s * half)
          .addScaledVector(face, Math.abs(s) * half * cup);
        this.corner(c, normal ? normal(c, face) : face, window[0] + (s * 0.5 + 0.5) * window[2], window[1] + t * window[3], hold, rank, [
          tile,
          shade,
          loose,
          phase,
        ]);
      }
      d.y -= droop / steps;
      d.normalize();
      p.addScaledVector(d, high / steps);
    }
    for (let i = 0; i < steps; i++) {
      for (let k = 0; k < cols - 1; k++) {
        const q = first + i * cols + k;
        index.push(q, q + 1, q + cols, q + 1, q + cols + 1, q + cols);
      }
    }
    this.pieces.push({ rank, index });
  }

  /** A small round fruit. quarter: which skin of the fruit tile. */
  berry(at, r, { tile, quarter, rank = 0.9, shade = 1, loose = 0.5, phase = 0, anchor = at }) {
    const ball = berryShape(),
      first = this.count,
      p = new THREE.Vector3();
    const u = (quarter % 2) * 0.5 + 0.25,
      v = quarter < 2 ? 0.75 : 0.25;
    for (const n of ball.corners)
      this.corner(p.copy(at).addScaledVector(n, r), n, u + n.x * 0.2, v + n.y * 0.2, anchor, rank, [
        tile,
        shade * (0.75 + 0.25 * n.y),
        loose,
        phase,
      ]);
    this.pieces.push({ rank, index: ball.index.map((i) => first + i) });
  }

  /** Takes over pieces of another plant. */
  borrow(other, pieces) {
    const sizes = Object.entries(SIZES);
    for (const { rank, index } of pieces) {
      const moved = new Map();
      for (const from of index) {
        if (moved.has(from)) continue;
        moved.set(from, this.count);
        for (const [name, size] of sizes) this.data[name].push(...other.data[name].slice(from * size, (from + 1) * size));
      }
      this.pieces.push({ rank, index: index.map((i) => moved.get(i)) });
    }
  }

  /** Pieces sorted by rank, so that a far plant can draw only the first part of the same corners. */
  finish() {
    const g = new THREE.BufferGeometry();
    for (const [name, size] of Object.entries(SIZES)) g.setAttribute(name, new THREE.Float32BufferAttribute(this.data[name], size));
    this.pieces.sort((a, b) => a.rank - b.rank);
    const index = [],
      ranks = [];
    for (const piece of this.pieces) {
      index.push(...piece.index);
      ranks.push([piece.rank, index.length]);
    }
    g.computeBoundingSphere();
    return ranked(g, index, ranks);
  }
}

/** ranks: [rank, corners up to and with this piece]. upTo(rank) says how many corners to draw when only pieces up to it show. */
function ranked(geometry, index, ranks) {
  geometry.setIndex(index);
  geometry.userData.ranks = ranks;
  geometry.userData.upTo = (rank) => {
    let lo = 0,
      hi = ranks.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (ranks[mid][0] <= rank) lo = mid + 1;
      else hi = mid;
    }
    return lo ? ranks[lo - 1][1] : 0;
  };
  return geometry;
}

/** Several shapes of a kind in one geometry, so that they take one draw. The plant material hides all but the chosen one. */
export function joinShapes(shapes) {
  const joined = new THREE.BufferGeometry(),
    pieces = [],
    index = [],
    ranks = [];
  let first = 0;
  for (const shape of shapes) {
    let start = 0;
    for (const [rank, end] of shape.userData.ranks) {
      pieces.push({ rank, corners: Array.from(shape.index.array.slice(start, end), (i) => first + i) });
      start = end;
    }
    first += shape.attributes.position.count;
  }
  for (const [name, size] of Object.entries(SIZES)) {
    const all = new Float32Array(first * size);
    let at = 0;
    shapes.forEach((shape, form) => {
      const { array } = shape.attributes[name];
      all.set(array, at);
      if (name === 'anchor') for (let i = 3; i < array.length; i += 4) all[at + i] += form;
      at += array.length;
    });
    joined.setAttribute(name, new THREE.BufferAttribute(all, size));
  }
  for (const { rank, corners } of pieces.sort((a, b) => a.rank - b.rank)) {
    index.push(...corners);
    ranks.push([rank, index.length]);
  }
  return ranked(joined, index, ranks);
}

let ball;
function berryShape() {
  if (ball) return ball;
  const g = new THREE.IcosahedronGeometry(1, 1),
    p = g.attributes.position,
    seen = new Map();
  ball = { corners: [], index: [] };
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i),
      key = v
        .toArray()
        .map((x) => x.toFixed(3))
        .join();
    if (!seen.has(key)) {
      seen.set(key, ball.corners.length);
      ball.corners.push(v.normalize());
    }
    ball.index.push(seen.get(key));
  }
  return ball;
}
