import { random, clamp01 } from '../../../../world/landscape/noise.js';

/**
 * Plants of the river bank, grown in code. Each function returns a Plant standing on the origin. The same shapes are
 * drawn close to the rider and photographed by tools/river/cards.mjs for the flat pictures used farther away.
 */
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const tone = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const mixed = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

class Plant {
  position = [];
  normal = [];
  color = [];
  flex = [];
  index = [];

  constructor(height) {
    this.height = height;
  }

  /** flex holds how far the wind bends this point, and how much light shines through it. */
  vertex(p, n, c, through) {
    this.position.push(...p);
    this.normal.push(...n);
    this.color.push(...c);
    this.flex.push(clamp01(p[1] / this.height) ** 1.7, through);
    return this.position.length / 3 - 1;
  }

  tube(points, r0, r1, sides, colors, through = 0) {
    let side = [1, 0, 0];
    const start = this.position.length / 3,
      n = points.length;
    points.forEach((p, j) => {
      const d = unit(add(points[Math.min(n - 1, j + 1)], points[Math.max(0, j - 1)], -1));
      const b = unit(cross(d, Math.abs(d[0]) > 0.9 ? [0, 0, 1] : side));
      side = unit(cross(b, d));
      const t = j / (n - 1),
        r = r0 + (r1 - r0) * t,
        c = mixed(colors[0], colors[1], t);
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * 6.2832,
          m = add(tone(side, Math.cos(a)), b, Math.sin(a));
        this.vertex(add(p, m, r), m, c, through);
      }
    });
    for (let j = 0; j < n - 1; j++) {
      for (let k = 0; k < sides; k++) {
        const a = start + j * sides + k,
          b = start + j * sides + ((k + 1) % sides);
        this.index.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }

  /** A leaf blade: narrow at its foot, widest at a third, ending in a point. */
  blade(points, width, across, colors, through) {
    const n = points.length,
      start = this.position.length / 3;
    points.forEach((p, j) => {
      const t = j / (n - 1),
        along = unit(add(points[Math.min(n - 1, j + 1)], points[Math.max(0, j - 1)], -1));
      const m = unit(cross(across, along)),
        c = mixed(colors[0], colors[1], t);
      if (j === n - 1) {
        this.vertex(p, m, c, through);
        return;
      }
      const w = width * (j === 0 ? 0.35 : 1 - 0.75 * Math.max(0, t - 0.33));
      for (const half of [-w / 2, w / 2]) this.vertex(add(p, across, half), m, c, through);
    });
    for (let j = 0; j < n - 1; j++) {
      const a = start + j * 2;
      this.index.push(a, a + 1, a + 2);
      if (j < n - 2) this.index.push(a + 1, a + 3, a + 2);
    }
  }
}

const STRAW = [0.56, 0.43, 0.215],
  GREEN = [0.215, 0.235, 0.07],
  DRY = [0.5, 0.35, 0.15];
const PLUME = [0.43, 0.31, 0.215],
  PALE = [0.64, 0.54, 0.4];

/** Common reed in autumn: straw-coloured canes, long drooping blades, and heavy plumes all blown one way. */
export function reedClump(seed, { stems = 14, spread = 0.44, wide = 1, plain = false } = {}) {
  const r = random(seed),
    plant = new Plant(4.3),
    wind = r() * 6.28;
  for (let i = 0; i < stems; i++) {
    const a = r() * 6.28,
      d = spread * Math.sqrt(r()),
      x = Math.cos(a) * d * wide,
      z = Math.sin(a) * d,
      young = r() < 0.22;
    const tall = young ? r.range(1.5, 2.4) : r.range(2.7, 4.05),
      lean = 0.05 + 0.13 * r();
    const toX = Math.cos(a) * lean + 0.05 * Math.cos(wind),
      toZ = Math.sin(a) * lean + 0.05 * Math.sin(wind);
    const at = (t) => {
      const out = tall * t * (0.45 + 0.55 * t);
      return [x + toX * out, tall * t * (1 - 0.02 * t), z + toZ * out];
    };
    const shade = r.range(0.72, 1.14),
      ripe = young ? 0.15 : r();
    plant.tube([0, 0.33, 0.68, 1].map(at), 0.01, 0.004, 3, [tone(STRAW, shade * 0.55), tone(STRAW, shade)], 0.1);
    const leaves = young ? 7 : 9;
    for (let k = 0; k < leaves; k++) {
      const t = 0.16 + 0.8 * ((k + r() * 0.5) / leaves),
        p = at(t),
        b = (k % 2) * Math.PI + r.range(-0.7, 0.7) + a;
      const out = [Math.cos(b), 0, Math.sin(b)],
        long = r.range(0.38, 0.68) * (t > 0.85 ? 0.7 : 1);
      const droop = r.range(0.1, 0.42) * (1.2 - t * 0.5),
        dead = t < 0.35 || r() < 0.35 * ripe;
      const pts = [0, 0.3, 0.65, 1].map((q) => add(add(p, out, long * q * 0.86), [0, 1, 0], long * (0.62 * q - droop * 3.2 * q * q)));
      const c = mixed(GREEN, dead ? DRY : STRAW, dead ? r.range(0.6, 1) : ripe * 0.62),
        k2 = shade * (0.45 + 0.62 * t);
      const colors = [tone(c, k2 * 0.85), tone(mixed(c, STRAW, 0.45), k2 * 1.05)];
      plant.blade(pts, r.range(0.026, 0.046), [-Math.sin(b), 0, Math.cos(b)], colors, 0.9);
    }
    if (young || r() < 0.18) continue;
    // plume: many fine tassels along the top of the cane, hanging to the wind side
    const long = r.range(0.28, 0.46),
      tassels = plain ? 16 : 34;
    for (let k = 0; k < tassels; k++) {
      const q = k / tassels,
        p = add(at(1), [0.1 * Math.cos(wind) * q, 1, 0.1 * Math.sin(wind) * q], long * (q - 0.32));
      const b = wind + r.range(-1.5, 1.5);
      const l = long * r.range(0.26, 0.5) * (1.15 - 0.8 * q),
        out = [Math.cos(b), 0, Math.sin(b)],
        w = plain ? 0.05 : 0.03;
      const c = tone(mixed(PLUME, PALE, r()), shade * r.range(0.8, 1.15));
      const pts = [p, add(add(p, out, l * 0.48), [0, 1, 0], l * 0.42), add(add(p, out, l * 0.95), [0, 1, 0], l * 0.28)];
      plant.blade(pts, w, unit([-Math.sin(b), 0.3, Math.cos(b)]), [tone(c, 0.8), c], 1);
    }
  }
  return plant;
}

const BARK = [0.15, 0.095, 0.07],
  RUST = [0.39, 0.19, 0.075],
  OLIVE = [0.19, 0.19, 0.085],
  ROSE = [0.43, 0.235, 0.185];

/** Tamarisk: whippy red-brown branches from the ground, feathery sprays turning rust, a few late pink flowers. */
export function tamarisk(seed, { size = 2.3, whips = 44 } = {}) {
  const r = random(seed),
    plant = new Plant(size * 1.15);
  for (let i = 0; i < whips; i++) {
    const a = r() * 6.28,
      lean = 0.1 + 1.15 * r() ** 0.7,
      long = size * r.range(0.65, 1.1) * (1.1 - lean * 0.25);
    const foot = 0.1 + 0.55 * r(),
      x = Math.cos(a + 0.6) * foot,
      z = Math.sin(a + 0.6) * foot;
    const at = (t) => {
      const out = lean * long * t * 0.85,
        b = a + t * 0.3;
      return [x + Math.cos(b) * out, long * (t - 0.3 * lean * t * t), z + Math.sin(b) * out];
    };
    plant.tube([0, 0.3, 0.62, 1].map(at), 0.007 + 0.007 * r() ** 2, 0.002, 3, [BARK, tone(BARK, 1.7)]);
    const flower = r() < 0.3,
      hue = r();
    for (let k = 0; k < 9; k++) {
      const t = 0.05 + 0.95 * ((k + r()) / 9),
        p = at(t),
        b = a + r.range(-1.7, 1.7),
        l = r.range(0.22, 0.48) * (1.25 - t * 0.6);
      const up = r.range(0.35, 1.1),
        end = add(p, unit([Math.cos(b), up, Math.sin(b)]), l);
      for (let q = 0; q < 7; q++) {
        const f = (q + 1) / 7,
          c = b + r.range(-1.1, 1.1),
          s = l * r.range(0.28, 0.5),
          from = add(p, add(end, p, -1), f);
        const out = unit([Math.cos(c), r.range(0.1, 1), Math.sin(c)]);
        const hues = flower && t > 0.55 ? mixed(ROSE, RUST, r() * 0.6) : mixed(OLIVE, RUST, clamp01(hue * 0.8 + t * 0.4));
        const col = tone(hues, r.range(0.65, 1.2) * (0.55 + 0.5 * t));
        const pts = [from, add(add(from, out, s * 0.55), [0, 1, 0], s * 0.1), add(from, out, s)];
        plant.blade(pts, 0.04, unit([-Math.sin(c), 0.2, Math.cos(c)]), [tone(col, 0.8), col], 0.9);
      }
    }
  }
  return plant;
}

const GOLD = [0.62, 0.36, 0.055],
  LEAF = [0.215, 0.23, 0.07],
  RUSSET = [0.4, 0.17, 0.045],
  TRUNK = [0.12, 0.098, 0.08];

/** Turanga, the poplar of the Syr Darya's banks: a crooked, furrowed trunk and loose bunches of leaves turned to gold. */
export function turanga(seed, { size = 7.5, leaves = 9500 } = {}) {
  const r = random(seed),
    plant = new Plant(size * 1.6),
    tips = [];
  const grow = (p, dir, long, r0, level) => {
    const steps = level ? 4 : 6,
      pts = [p];
    let d = unit(dir);
    for (let i = 0; i < steps; i++) {
      d = unit([d[0] + r.range(-0.26, 0.26), d[1] + r.range(-0.12, 0.2), d[2] + r.range(-0.26, 0.26)]);
      p = add(p, d, long / steps);
      pts.push(p);
    }
    plant.tube(pts, r0, r0 * (level > 1 ? 0.25 : 0.5), [9, 6, 3, 3][level], [tone(TRUNK, 0.85), tone(TRUNK, 1.15)]);
    if (level) tips.push(...pts.slice(2).map((q) => [q, level]));
    if (level === 3) return;
    const kids = [6, 5, 3][level];
    for (let i = 0; i < kids; i++) {
      const from = pts[Math.max(level ? 1 : 3, steps - Math.floor(r() * (level ? 3 : 4)))];
      const a = (i / kids) * 6.28 + r.range(-0.5, 0.5),
        w = r.range(0.5, 1.05);
      // one shoot goes on upward and some hang low, so that the crown is a rounded, broken mass and no umbrella
      const rise = i === 0 ? 2.4 : i % 3 === 2 ? r.range(-0.15, 0.25) : r.range(0.45, 1.05);
      const toward = [d[0] * 0.5 + Math.cos(a) * w, rise, d[2] * 0.5 + Math.sin(a) * w];
      grow(from, toward, long * r.range(0.58, 0.92), r0 * r.range(0.42, 0.6), level + 1);
    }
  };
  grow([0, -0.1, 0], [r.range(-0.25, 0.25), 1, r.range(-0.25, 0.25)], size * 0.46, size * 0.023, 0);
  const outer = tips.filter(([, level]) => level > 1);
  for (let i = 0; i < leaves; i++) {
    const [c] = r.pick(outer),
      patch = Math.sin(c[0] * 1.9 + seed) * Math.sin(c[1] * 1.6 + 2) * Math.sin(c[2] * 1.7 + 4);
    const s = r.range(0.055, 0.095),
      a = r() * 6.28,
      p = add(c, [r() + r() - 1, r() + r() - 1.1, r() + r() - 1], size * 0.11);
    const out = unit([Math.cos(a), r.range(-1.1, 0.35), Math.sin(a)]),
      side = unit(cross(out, [r.range(-1, 1), 1, r.range(-1, 1)]));
    const turning = mixed(GOLD, LEAF, clamp01(0.8 * r() ** 2 + 1.1 * patch)),
      hue = mixed(turning, RUSSET, clamp01(-1.4 * patch) * r());
    const col = tone(hue, r.range(0.6, 1.15) * (0.55 + 0.45 * clamp01(p[1] / size)));
    plant.blade([p, add(p, out, s * 0.55), add(p, out, s * 1.25)], s * 1.15, side, [tone(col, 0.85), col], 1);
  }
  return plant;
}
