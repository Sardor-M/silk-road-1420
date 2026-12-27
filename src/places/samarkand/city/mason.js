import { Builder } from '../../../world/landscape/builder.js';

/** What `info.w` tells the material: positive numbers are lit windows. */
export const MUD = 0,
  PAINT = -1,
  GLAZE = -2;

export const COLORS = {
  wood: [0.27, 0.18, 0.11],
  dark: [0.05, 0.038, 0.03],
  brick: [0.64, 0.5, 0.35],
  straw: [0.66, 0.53, 0.26],
  brush: [0.3, 0.22, 0.14],
  leaf: [0.13, 0.19, 0.06],
  turquoise: [0.03, 0.4, 0.42],
  lapis: [0.03, 0.09, 0.32],
  white: [0.75, 0.72, 0.64],
  apricot: [0.85, 0.4, 0.07],
  water: [0.07, 0.13, 0.13],
};
export const CLOTHS = [
  [0.62, 0.07, 0.06],
  [0.08, 0.17, 0.42],
  [0.78, 0.7, 0.55],
  [0.75, 0.42, 0.06],
  [0.1, 0.36, 0.3],
  [0.36, 0.1, 0.16],
  [0.8, 0.77, 0.7],
];

/** Walls, roofs and small things of a town, with shade from the sky baked into the corners. */
export class Mason extends Builder {
  base = [1, 1, 1];
  seed = 0;

  paint(rgb, bright = 1) {
    this.base = rgb.map((v) => v * bright);
    return this;
  }

  /** Four corners, anticlockwise from outside. `light` is one share of skylight per corner. */
  face(corners, light, size, kind = MUD, tall = 3) {
    const [a, b, , d] = corners,
      base = this.position.length / 3;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      long = Math.hypot(...n) || 1;
    const uvs = [
      [0, 0],
      [size[0], 0],
      [size[0], size[1]],
      [0, size[1]],
    ];
    corners.forEach((p, i) => {
      this.tint = this.base.map((c) => c * light[i]);
      this.vertex(
        p,
        n.map((c) => c / long),
        uvs[i],
        [p[1], tall - p[1], this.seed, kind],
      );
    });
    this.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /** The four sides of a block, darker at the foot. Sides: 0 front (+z), 1 right, 2 back, 3 left. */
  sides(x0, z0, x1, z1, y0, y1, { foot = 0.5, top = 1, skip = [], kind = MUD, lean = 0 } = {}) {
    const ring = [
      [x0, z1, 1, -1],
      [x1, z1, -1, -1],
      [x1, z0, -1, 1],
      [x0, z0, 1, 1],
    ];
    for (let k = 0; k < 4; k++) {
      if (skip.includes(k)) continue;
      const [ax, az, ai, aj] = ring[k],
        [bx, bz, bi, bj] = ring[(k + 1) % 4],
        long = Math.hypot(bx - ax, bz - az);
      this.face(
        [
          [ax, y0, az],
          [bx, y0, bz],
          [bx + bi * lean, y1, bz + bj * lean],
          [ax + ai * lean, y1, az + aj * lean],
        ],
        [foot, foot, top, top],
        [long, y1 - y0],
        kind,
        y1,
      );
    }
  }

  /** A level floor or roof. With `edge`, a border that wide is darker, as beside a wall. */
  level(x0, z0, x1, z1, y, { edge = 0, shade = 0.6, kind = MUD } = {}) {
    const quad = (ax, az, bx, bz, cx, cz, dx, dz, light) =>
      this.face(
        [
          [ax, y, az],
          [bx, y, bz],
          [cx, y, cz],
          [dx, y, dz],
        ],
        light,
        [Math.hypot(bx - ax, bz - az), Math.hypot(dx - ax, dz - az)],
        kind,
        y + 0.4,
      );
    if (!edge) return quad(x0, z1, x1, z1, x1, z0, x0, z0, [1, 1, 1, 1]);
    const e = Math.min(edge, (x1 - x0) * 0.4, (z1 - z0) * 0.4),
      a = x0 + e,
      b = x1 - e,
      c = z0 + e,
      d = z1 - e,
      s = shade;
    quad(a, d, b, d, b, c, a, c, [1, 1, 1, 1]);
    quad(x0, z1, x1, z1, b, d, a, d, [s, s, 1, 1]);
    quad(x1, z1, x1, z0, b, c, b, d, [s, s, 1, 1]);
    quad(x1, z0, x0, z0, a, c, b, c, [s, s, 1, 1]);
    quad(x0, z0, x0, z1, a, d, a, c, [s, s, 1, 1]);
  }

  block(x0, z0, x1, z1, y0, y1, options = {}) {
    this.sides(x0, z0, x1, z1, y0, y1, options);
    this.level(x0, z0, x1, z1, y1, options);
  }

  /** A round thing standing at x, z. `profile` is a list of [radius, y]. */
  round(x, z, profile, segments, kind = MUD) {
    const from = this.position.length;
    this.tint = this.base;
    this.lathe(profile, segments, { info: [2, 2, this.seed, kind] });
    const { elements: m } = this.matrix;
    for (let i = from; i < this.position.length; i += 3) {
      this.position[i] += m[0] * x + m[8] * z;
      this.position[i + 1] += m[1] * x + m[9] * z;
      this.position[i + 2] += m[2] * x + m[10] * z;
    }
  }

  dome(x, z, y, radius, segments, { height = 1, kind = MUD } = {}) {
    const steps = segments > 12 ? 7 : 4,
      profile = [];
    for (let i = 0; i <= steps; i++) {
      const a = ((i / steps) * Math.PI) / 2;
      profile.push([Math.max(0.02, radius * Math.cos(a) ** 0.85), y + radius * height * Math.sin(a)]);
    }
    this.round(x, z, profile, segments, kind);
  }
}
