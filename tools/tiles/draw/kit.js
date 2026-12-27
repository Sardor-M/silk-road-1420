/** Drawing kit: every tile is laid once and lands on four layers (colour, height, surface, tilt). */

/** Glazes and clays as they looked when new. sRGB. */
export const C = {
  navy: '#1b2a70',
  deep: '#141d54',
  plum: '#412649',
  turquoise: '#1f9996',
  sky: '#4fb0ab',
  white: '#e3e0d3',
  ivory: '#dccaa6',
  buff: '#cda97b',
  clay: '#bf9565',
  ochre: '#d6952f',
  green: '#3f7d4e',
  black: '#26222b',
  mortar: '#cdb996',
  grout: '#d3c3a2',
};

export const TAU = Math.PI * 2;
export const polar = (r, a, cx = 0, cy = 0) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];

export function random(seed) {
  let s = seed | 0;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.between = (a, b) => a + (b - a) * next();
  next.pick = (list) => list[Math.floor(next() * list.length)];
  return next;
}

const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mix = (a, b, t) => {
  const p = parse(a),
    q = parse(b);
  return (
    '#' +
    p
      .map((v, i) =>
        Math.round(v + (q[i] - v) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
};

export function polygon(points) {
  const p = new Path2D();
  points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
}
export function line(points) {
  const p = new Path2D();
  points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  return p;
}
export function disc(x, y, r) {
  const p = new Path2D();
  p.arc(x, y, r, 0, TAU);
  return p;
}
export function rect(x, y, w, h) {
  const p = new Path2D();
  p.rect(x, y, w, h);
  return p;
}

export class Slab {
  /** Units are metres, origin top left, y down. Tiling slabs repeat everything across their edges. */
  constructor({ px, metres, wrap, ground = C.mortar, look = {} }) {
    [this.w, this.h] = px;
    this.metres = metres;
    this.wrap = wrap;
    this.jointH = look.jointH ?? 0.1; // cut mosaic sits almost flush, brick does not
    this.look = { relief: 0.008, bevel: 1, grain: 0.0005, grainScale: 160, mottle: 0.07, quality: 80, alpha: false, ...look };
    this.layers = {};
    for (const name of ['color', 'height', 'surface', 'tilt']) {
      const c = new OffscreenCanvas(this.w, this.h),
        g = c.getContext('2d');
      g.lineJoin = 'round';
      this.layers[name] = g;
    }
    this.rnd = random(1);
    this.carving = null; // set to one style to cut the same drawings in wood
    this.fillAll(ground);
    this.frame(0, 0);
  }
  each(fn) {
    for (const g of Object.values(this.layers)) fn(g);
  }
  frame(dx, dy) {
    const sx = this.w / this.metres[0],
      sy = this.h / this.metres[1];
    this.each((g) => g.setTransform(sx, 0, 0, sy, dx * sx, dy * sy));
  }
  fillAll(color, { h = 0, rough = 0.92 } = {}) {
    this.each((g) => g.setTransform(1, 0, 0, 1, 0, 0));
    this.paint((g) => g.fillRect(0, 0, this.w, this.h), { color, h, glaze: 0, rough }, [128, 128]);
  }
  paint(op, { color, h, glaze, rough }, tilt) {
    const { color: a, height, surface, tilt: t } = this.layers;
    a.fillStyle = a.strokeStyle = color;
    op(a);
    const v = Math.round(h * 255);
    height.fillStyle = height.strokeStyle = `rgb(${v},${v},${v})`;
    op(height);
    surface.fillStyle = surface.strokeStyle = `rgb(${Math.round(glaze * 255)},${Math.round(rough * 255)},0)`;
    op(surface);
    t.fillStyle = t.strokeStyle = `rgb(${tilt[0]},${tilt[1]},128)`;
    op(t);
  }
  /** Runs the same drawing at every wrap position, with the same random numbers each time. */
  layer(seed, fn) {
    const [w, h] = this.metres,
      span = this.wrap ? [0, -1, 1] : [0];
    for (const i of span)
      for (const j of span) {
        this.rnd = random(seed);
        this.frame(i * w, j * h);
        fn(this, this.rnd);
      }
    this.frame(0, 0);
  }
  clip(path, fn) {
    this.each((g) => {
      g.save();
      g.clip(path);
    });
    fn();
    this.each((g) => g.restore());
  }
  /** Lays one piece. `joint` is the width of mortar around it, `vary` its tone change, `lean` its tilt. */
  piece(
    path,
    { color, h = 1, glaze = 1, rough = 0.25, joint = 0.004, jointColor = C.grout, vary = 0.08, lean = 0.35, rule = 'nonzero' } = {},
  ) {
    if (this.carving) ({ color, h, glaze, rough, joint, jointColor, lean } = { joint: joint && 0.004, lean: 0.15, ...this.carving });
    const r = this.rnd,
      d = (r() + r() - 1) * vary;
    const tone = d > 0 ? mix(color, '#ffffff', d * 0.8) : mix(color, '#05060f', -d);
    const tilt = [128 + (r() * 2 - 1) * lean * 127, 128 + (r() * 2 - 1) * lean * 127].map(Math.round);
    this.paint((g) => g.fill(path, rule), { color: tone, h, glaze, rough: rough + (r() - 0.5) * 0.1 }, tilt);
    if (joint)
      this.paint(
        (g) => {
          g.lineWidth = joint;
          g.stroke(path);
        },
        { color: jointColor, h: this.jointH, glaze: 0, rough: 0.92 },
        [128, 128],
      );
  }
  /** Fills a shape with hand-cut pieces of one glaze, as in cut-tile mosaic. `box` is [x, y, w, h]. */
  mosaic(path, box, { color, size = 0.09, vary = 0.16, joint = 0.0022, jointColor = '#37437c', ...rest }) {
    const [x0, y0, w, h] = box,
      nx = Math.ceil(w / size),
      ny = Math.ceil(h / size),
      r = this.rnd;
    const seeds = Array.from({ length: (nx + 2) * (ny + 2) }, (_, k) => [
      x0 + ((k % (nx + 2)) - 0.5 + (r() - 0.5) * 0.75) * size,
      y0 + (Math.floor(k / (nx + 2)) - 0.5 + (r() - 0.5) * 0.75) * size,
    ]);
    this.clip(path, () => {
      for (let k = 0; k < seeds.length; k++) {
        const [sx, sy] = seeds[k];
        let cell = [
          [sx - size * 2, sy - size * 2],
          [sx + size * 2, sy - size * 2],
          [sx + size * 2, sy + size * 2],
          [sx - size * 2, sy + size * 2],
        ];
        for (const [ox, oy] of seeds) {
          const dx = ox - sx,
            dy = oy - sy,
            d2 = dx * dx + dy * dy;
          if (d2 === 0 || d2 > size * size * 9) continue;
          const side = ([x, y]) => (x - sx) * dx + (y - sy) * dy - d2 / 2,
            next = [];
          cell.forEach((a, i) => {
            const b = cell[(i + 1) % cell.length],
              u = side(a),
              v = side(b);
            if (u <= 0) next.push(a);
            if (u * v < 0) {
              const t = u / (u - v);
              next.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
            }
          });
          cell = next;
        }
        if (cell.length > 2) this.piece(polygon(cell), { color, vary, joint, jointColor, ...rest });
      }
    });
  }
  /** Lays a ribbon of tile along an open line, with mortar on both sides. */
  ribbon(path, width, { joint = 0.004, jointColor = C.grout, color, h = 1, glaze = 1, rough = 0.25, cap = 'butt' } = {}) {
    if (this.carving) ({ color, h, glaze, rough, jointColor } = this.carving);
    this.each((g) => {
      g.lineCap = cap;
    });
    if (joint)
      this.paint(
        (g) => {
          g.lineWidth = width + joint * 2;
          g.stroke(path);
        },
        { color: jointColor, h: this.jointH, glaze: 0, rough: 0.92 },
        [128, 128],
      );
    this.paint(
      (g) => {
        g.lineWidth = width;
        g.stroke(path);
      },
      { color, h, glaze, rough },
      [128, 128],
    );
  }
  /** Tints the colour layer only: veins, wood grain, trowel marks. */
  stain(path, width, color, alpha) {
    const g = this.layers.color;
    g.save();
    g.globalAlpha = alpha;
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = 'round';
    g.stroke(path);
    g.restore();
  }
  /** Cuts a hole. Kept in its own channel so that the colour around the edge stays clean. */
  hole(path) {
    const g = this.layers.surface;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = 'rgb(0,0,255)';
    g.fill(path);
    g.restore();
  }
  async export() {
    const out = {};
    for (const [name, g] of Object.entries(this.layers)) {
      const bytes = new Uint8Array(await (await g.canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
      let s = '';
      for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
      out[name] = btoa(s);
    }
    return { w: this.w, h: this.h, metres: this.metres, wrap: this.wrap, look: this.look, layers: out };
  }
}
