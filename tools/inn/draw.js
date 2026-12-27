/**
 * Carved and patterned brick in the manner of the 11th and 12th centuries: no glaze, all of it relief and shadow.
 * Drawn with the tile kit of tools/tiles; runs in the page opened by tools/inn/bake.mjs.
 */
import { Slab, TAU, polar, polygon, line, disc, rect } from '/tools/tiles/draw/kit.js';
import { flower, leaf, scroll } from '/tools/tiles/draw/floral.js';

const BUFFS = ['#cfac7f', '#c9a272', '#d6b68b', '#c2976a', '#d2ab79', '#cba67c'],
  DEEP = '#8f7350',
  GROUND = '#a78860';
const BRICK = { glaze: 0, rough: 0.87, joint: 0, vary: 0.2, lean: 0.2 };
const carve = (color, h) => ({ color, h, glaze: 0, rough: 0.9, jointColor: DEEP });

/** Bricks laid along a line, each with its own tone, standing out from the wall. */
function course(s, a, b, width, { h = 1, long = 0.24, gap = 0.005 } = {}) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    l = Math.hypot(dx, dy),
    n = Math.max(1, Math.round(l / long)),
    ux = dx / l,
    uy = dy / l,
    w = width / 2 - gap;
  const at = (d, o) => [a[0] + ux * d - uy * o, a[1] + uy * d + ux * o];
  for (let i = 0; i < n; i++) {
    const p = (i / n) * l + gap / 2,
      q = ((i + 1) / n) * l - gap / 2;
    s.piece(polygon([at(p, -w), at(q, -w), at(q, w), at(p, w)]), { ...BRICK, color: s.rnd.pick(BUFFS), h: h - s.rnd() * 0.07 });
  }
}
const bed = (s, a, b, width, h = 0.14) =>
  s.paint(
    (g) => {
      g.lineCap = 'butt';
      g.lineWidth = width;
      g.stroke(line([a, b]));
    },
    { color: DEEP, h, glaze: 0, rough: 0.95 },
    [128, 128],
  );

const cross = (a, b, c, d) => {
  const rx = b[0] - a[0],
    ry = b[1] - a[1],
    sx = d[0] - c[0],
    sy = d[1] - c[1],
    k = rx * sy - ry * sx;
  if (Math.abs(k) < 1e-9) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / k,
    u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / k;
  return t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6 ? t : null;
};

/** Closed straps of brick that pass over and under one another. */
function interlace(s, rings, width) {
  const sides = rings.flatMap((ring, r) => ring.map((p, i) => ({ r, a: p, b: ring[(i + 1) % ring.length] })));
  for (const { a, b } of sides) bed(s, a, b, width + 0.034);
  for (const { a, b } of sides) course(s, a, b, width, { h: 0.97 });
  for (const ring of rings) for (const p of ring) s.piece(disc(...p, width * 0.52), { ...BRICK, color: BUFFS[0], h: 0.95 });
  // every second crossing along a strap goes over
  rings.forEach((ring, r) => {
    const met = [];
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      for (const o of sides)
        if (o.r !== r) {
          const t = cross(a, b, o.a, o.b);
          if (t !== null) met.push([i + t, a, b, t]);
        }
    });
    met
      .sort((p, q) => p[0] - q[0])
      .forEach(([, a, b, t], k) => {
        if (k % 2) return;
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
          e = (width * 0.92) / l,
          at = (q) => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q];
        bed(s, at(t - e * 1.05), at(t + e * 1.05), width + 0.026, 0.3);
        course(s, at(t - e), at(t + e), width, { long: 1 });
      });
  });
}

/** The frame of the gate: eight-pointed stars of two crossed squares, locked into each other, carved clay in every opening. */
export function starBand({ metres, px }) {
  const slab = new Slab({
    px,
    metres,
    wrap: true,
    ground: GROUND,
    look: { relief: 0.03, bevel: 2, grain: 0.0006, mottle: 0.13, quality: 84 },
  });
  const P = metres[0] / 2,
    R = P * 0.585;
  slab.layer(3, (s) => {
    s.carving = carve('#b8935f', 0.36);
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        const x = (i + 0.5) * P,
          y = (j + 0.5) * P;
        s.carving = carve('#c9a171', 0.66);
        flower(s, x, y, P * 0.215, 8, {});
        s.carving = carve('#d6b68b', 0.92);
        flower(s, x, y, P * 0.1, 8, {});
        s.carving = carve('#b8935f', 0.36);
      }
    // the crosses between the stars: a small flower with four stems winding out of it
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        const x = i * P,
          y = j * P;
        for (let k = 0; k < 4; k++) {
          s.carving = carve('#c09a68', 0.55);
          scroll(s, ...polar(P * 0.21, (k * TAU) / 4 + TAU / 8, x, y), P * 0.088, (k * TAU) / 4 - (TAU * 3) / 8, k % 2 ? 1 : -1, 1, {});
          for (const q of [-1, 1]) leaf(s, ...polar(P * 0.1, (k * TAU) / 4, x, y), (k * TAU) / 4 + q * 0.32, P * 0.13, q);
        }
        s.carving = carve('#d0aa7c', 0.85);
        flower(s, x, y, P * 0.085, 6, {});
      }
    s.carving = null;
  });
  slab.layer(4, (s) => {
    const rings = [];
    for (let i = -1; i <= 2; i++)
      for (let j = -1; j <= 2; j++)
        for (const turn of [0, 0.5])
          rings.push(Array.from({ length: 4 }, (_, k) => polar(R, ((k + turn) * TAU) / 4, (i + 0.5) * P, (j + 0.5) * P)));
    interlace(s, rings, 0.056);
  });
  return slab;
}

/** "Al-mulk" (sovereignty is God's) in square kufic: distance from the right, height, width and depth of each stroke in modules. */
const KUFIC = [
  [0, 0, 2, 26],
  [6, 0, 2, 26],
  [6, 0, 37, 2],
  [12, 0, 2, 8],
  [17, 0, 2, 8],
  [12, 6, 7, 2],
  [23, 0, 2, 26],
  [29, 0, 2, 10],
  [29, 8, 14, 2],
  ...Array.from({ length: 9 }, (_, i) => [40 - i, 10 + i, 3, 1]),
  [32, 18, 2, 5],
  [50, 0, 2, 26],
  [50, 0, 20, 2],
  [56, 0, 2, 26],
  [62, 0, 2, 9],
  [68, 0, 2, 9],
  [62, 7, 8, 2],
];
export function kuficBrick({ metres: [w, h], px }) {
  const slab = new Slab({
    px,
    metres: [w, h],
    wrap: true,
    ground: GROUND,
    look: { relief: 0.034, bevel: 2, grain: 0.0006, mottle: 0.12, quality: 84 },
  });
  const m = w / 80,
    my = (h - 0.26) / 28,
    base = h - 0.13 - my,
    foot = 0.13;
  slab.layer(5, (s) => {
    s.carving = carve('#b28d5b', 0.4);
    const n = 13,
      step = w / n;
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < n; i++)
        scroll(
          s,
          (i + (j % 2 ? 1 : 0.5)) * step,
          foot + ((j + 0.5) * (h - 2 * foot)) / 3,
          step * 0.46,
          (i + j) % 2 ? Math.PI : 0,
          (i + j) % 2 ? 1 : -1,
          1,
          { tint: ['#b28d5b', '#b28d5b', '#b28d5b'], stem: '#b28d5b', petal: '#b28d5b', heart: '#b28d5b' },
        );
    s.carving = null;
    for (const [r, up, a, b] of KUFIC) {
      const x1 = w - 5 * m - r * m,
        x0 = x1 - a * m,
        y1 = base - up * my,
        y0 = y1 - b * my;
      s.paint(
        (g) => g.fill(rect(x0 - 0.012, y0 - 0.012, x1 - x0 + 0.024, y1 - y0 + 0.024)),
        { color: DEEP, h: 0.2, glaze: 0, rough: 0.95 },
        [128, 128],
      );
    }
    for (const [r, up, a, b] of KUFIC) {
      const x1 = w - 5 * m - r * m,
        x0 = x1 - a * m,
        y1 = base - up * my,
        y0 = y1 - b * my;
      if (a > b) course(s, [x0, (y0 + y1) / 2], [x1, (y0 + y1) / 2], y1 - y0, { long: 0.26, gap: 0.002 });
      else course(s, [(x0 + x1) / 2, y1], [(x0 + x1) / 2, y0], x1 - x0, { long: 0.26, gap: 0.002 });
    }
    for (const y of [0.032, h - 0.032]) {
      bed(s, [0, y], [w, y], 0.075, 0.1);
      course(s, [0, y], [w, y], 0.058, { h: 0.95 });
    }
    for (const y of [0.088, h - 0.088])
      for (let i = 0; i < 74; i++) s.piece(disc(((i + 0.5) * w) / 74, y, 0.017), { ...BRICK, color: s.rnd.pick(BUFFS), h: 0.8 });
  });
  return slab;
}

/** Pairs of bricks with a carved plug standing in every joint: the everyday wall of the 11th century. */
export function bowBrick({ metres: [w, h], px }) {
  const slab = new Slab({
    px,
    metres: [w, h],
    wrap: true,
    ground: '#9c7f59',
    look: { relief: 0.02, bevel: 1, grain: 0.0006, mottle: 0.12, quality: 82 },
  });
  const across = 4,
    down = 10,
    bw = w / across,
    bh = h / down,
    plug = 0.052;
  slab.layer(6, (s, r) => {
    for (let y = 0; y < down; y++)
      for (let x = 0; x < across; x++) {
        const x0 = (x + (y % 2) / 2) * bw,
          y0 = y * bh,
          j = () => (r() - 0.5) * 0.003;
        for (const k of [0, 1])
          s.piece(
            polygon([
              [x0 + plug / 2 + j(), y0 + (k * bh) / 2 + 0.005 + j()],
              [x0 + bw - plug / 2 + j(), y0 + (k * bh) / 2 + 0.005 + j()],
              [x0 + bw - plug / 2 + j(), y0 + ((k + 1) * bh) / 2 - 0.004 + j()],
              [x0 + plug / 2 + j(), y0 + ((k + 1) * bh) / 2 - 0.004 + j()],
            ]),
            { ...BRICK, color: r.pick(BUFFS), h: 0.86 + r() * 0.14 },
          );
        // the plug: two leaves back to back
        const c = [x0, y0 + bh / 2],
          a = plug * 0.36,
          b = bh * 0.4;
        s.piece(
          polygon([
            [c[0] - a, c[1] - b],
            [c[0] + a, c[1] - b],
            [c[0] + a * 0.25, c[1]],
            [c[0] + a, c[1] + b],
            [c[0] - a, c[1] + b],
            [c[0] - a * 0.25, c[1]],
          ]),
          { ...BRICK, color: '#c7a071', h: 0.66 },
        );
      }
  });
  return slab;
}

/** Bricks set on the slant in nested lozenges, for panels and the spandrels of arches. */
export function weaveBrick({ metres: [w, h], px }) {
  const slab = new Slab({
    px,
    metres: [w, h],
    wrap: true,
    ground: '#95784f',
    look: { relief: 0.024, bevel: 1, grain: 0.0006, mottle: 0.12, quality: 82 },
  });
  slab.layer(7, (s, r) => {
    const n = 2,
      c = w / n;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        for (const [ox, oy] of [
          [0, 0],
          [0.5, 0.5],
        ]) {
          const x = (i + ox) * c,
            y = (j + oy) * c;
          for (const [q, hi] of [
            [0.455, 1],
            [0.335, 0.72],
            [0.215, 0.95],
          ]) {
            const p = [
              [0, -q],
              [q, 0],
              [0, q],
              [-q, 0],
            ].map(([a, b]) => [x + a * c, y + b * c]);
            p.forEach((a, k) => course(s, a, p[(k + 1) % 4], 0.056, { h: hi, long: 0.13 }));
          }
          s.piece(
            polygon(
              [
                [0, -0.1],
                [0.1, 0],
                [0, 0.1],
                [-0.1, 0],
              ].map(([a, b]) => [x + a * c, y + b * c]),
            ),
            { ...BRICK, color: r.pick(BUFFS), h: 0.6 },
          );
          s.carving = carve('#d0aa7c', 0.9);
          flower(s, x, y, 0.045, 4, {});
          s.carving = null;
        }
  });
  return slab;
}

/** A twisted cord cut in brick, for edges. */
export function ropeBand({ metres: [w, h], px }) {
  const slab = new Slab({
    px,
    metres: [w, h],
    wrap: true,
    ground: '#95784f',
    look: { relief: 0.03, bevel: 2, grain: 0.0006, mottle: 0.12, quality: 82 },
  });
  slab.layer(8, (s, r) => {
    for (const y of [0.022, h - 0.022]) course(s, [0, y], [w, y], 0.044, { h: 0.95, long: 0.24 });
    for (let i = 0; i < 9; i++) {
      const x = (i * w) / 9,
        a = 0.058,
        b = h - 0.058;
      const p = new Path2D();
      p.moveTo(x, b);
      p.bezierCurveTo(x + 0.02, b - 0.05, x + 0.05, a + 0.05, x + 0.085, a);
      p.lineTo(x + 0.15, a);
      p.bezierCurveTo(x + 0.11, a + 0.05, x + 0.09, b - 0.05, x + 0.066, b);
      p.closePath();
      s.piece(p, { ...BRICK, color: r.pick(BUFFS), h: 0.9 });
    }
  });
  return slab;
}

/**
 * Outer walls: two bricks laid as one thick course, the bed under each pair raked out deep.
 * One even colour, so that distance leaves lines and not streaks.
 */
export function fortBrick({ metres: [w, h], px }) {
  const slab = new Slab({
    px,
    metres: [w, h],
    wrap: true,
    ground: '#80643f',
    look: { relief: 0.03, bevel: 1, grain: 0.0006, mottle: 0.1, quality: 82 },
  });
  const across = 10,
    down = 20,
    bw = w / across,
    bh = h / down,
    bed = 0.032,
    tones = ['#cba679', '#c8a274', '#cfab7f', '#c9a476'];
  slab.layer(9, (s, r) => {
    for (let y = 0; y < down; y++)
      for (let x = 0; x < across; x++) {
        const x0 = (x + (y % 2) / 2) * bw,
          y0 = y * bh,
          thick = (bh - bed) / 2,
          color = r.pick(tones),
          j = () => (r() - 0.5) * 0.004;
        for (const k of [0, 1]) {
          const a = y0 + bed / 2 + k * thick;
          s.piece(
            polygon([
              [x0 + 0.007 + j(), a + 0.002 + j()],
              [x0 + bw - 0.007 + j(), a + 0.002 + j()],
              [x0 + bw - 0.007 + j(), a + thick - 0.003 + j()],
              [x0 + 0.007 + j(), a + thick - 0.003 + j()],
            ]),
            { ...BRICK, vary: 0.08, color, h: 0.9 + r() * 0.1 },
          );
        }
      }
  });
  return slab;
}

/** One bold lozenge inside another, for the band under the parapet. */
export function friezeBrick({ metres: [w, h], px }) {
  const slab = new Slab({
    px,
    metres: [w, h],
    wrap: true,
    ground: '#8c6e45',
    look: { relief: 0.04, bevel: 1, grain: 0.0006, mottle: 0.1, quality: 82 },
  });
  slab.layer(10, (s, r) => {
    const x = w / 2,
      y = h / 2,
      ring = (q) =>
        [
          [0, -q],
          [q, 0],
          [0, q],
          [-q, 0],
        ].map(([a, b]) => [x + a * w, y + b * h]);
    for (const [q, hi] of [
      [0.4, 1],
      [0.2, 0.9],
    ]) {
      const p = ring(q);
      p.forEach((a, k) => course(s, a, p[(k + 1) % 4], 0.075, { h: hi, long: 0.15 }));
      for (const c of p)
        s.piece(
          polygon(
            [
              [0, -0.066],
              [0.066, 0],
              [0, 0.066],
              [-0.066, 0],
            ].map(([u, v]) => [c[0] + u, c[1] + v]),
          ),
          { ...BRICK, color: r.pick(BUFFS), h: hi },
        );
    }
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ])
      s.piece(
        polygon(
          [
            [0, -0.09],
            [0.09, 0],
            [0, 0.09],
            [-0.09, 0],
          ].map(([u, v]) => [(a + u) * w, (b + v) * h]),
        ),
        { ...BRICK, color: r.pick(BUFFS), h: 0.95 },
      );
  });
  return slab;
}

/** Plaster put on by hand: broad strokes of the trowel, bits of straw, a few fine cracks. */
function trowelled({ metres: [w, h], px }, { ground, strokes, straw, crack, chaff, cracks, look }) {
  const slab = new Slab({ px, metres: [w, h], wrap: true, ground, look: { bevel: 3, quality: 82, ...look } });
  slab.layer(11, (s, r) => {
    const stroke = ([ax, ay], [bx, by], [cx, cy], width, color, high) => {
      const path = new Path2D();
      path.moveTo(ax, ay);
      path.quadraticCurveTo(bx, by, cx, cy);
      const paint = (g) => {
        g.lineCap = 'round';
        g.lineWidth = width;
        g.stroke(path);
      };
      s.paint(paint, { color, h: high, glaze: 0, rough: 0.96 }, [128, 128]);
    };
    const from = (x, y, a, l) => [x + Math.cos(a) * l, y + Math.sin(a) * l];
    for (let i = 0; i < 260; i++) {
      const x = r() * w,
        y = r() * h,
        a = r() - 0.5,
        l = 0.18 + r() * 0.3,
        [mx, my] = from(x, y, a, l / 2);
      stroke([x, y], [mx, my - 0.05], from(x, y, a, l), 0.05 + r() * 0.07, r.pick(strokes), 0.5 + r() * 0.22);
    }
    for (let i = 0; i < chaff; i++) {
      const x = r() * w,
        y = r() * h,
        a = r() * 6.3,
        l = 0.008 + r() * 0.022;
      stroke([x, y], from(x, y, a, l / 2), from(x, y, a, l), 0.0024, r.pick(straw), 0.75);
    }
    for (let i = 0; i < cracks; i++) {
      let at = [r() * w, r() * h],
        a = r() * 6.3;
      for (let k = 0; k < 7; k++) {
        const next = from(...at, a + (r() - 0.5) * 1.3, 0.04 + r() * 0.05),
          middle = [(at[0] + next[0]) / 2, (at[1] + next[1]) / 2];
        stroke(at, middle, next, 0.0025, crack, 0.2);
        at = next;
        a += (r() - 0.5) * 0.5;
      }
    }
  });
  return slab;
}
const mudPlaster = (size) =>
  trowelled(size, {
    ground: '#b9966a',
    strokes: ['#bb986c', '#b69367', '#be9c70', '#b89569'],
    straw: ['#d9c08e', '#cfb27e', '#9a7a4e'],
    crack: '#8f7048',
    chaff: 1500,
    cracks: 20,
    look: { relief: 0.012, grain: 0.001, mottle: 0.16 },
  });
/** The smooth lime and gypsum coat inside niches and rooms. */
const whitePlaster = (size) =>
  trowelled(size, {
    ground: '#dccdb2',
    strokes: ['#ddceb4', '#dacaae', '#dfd1b8', '#d8c8ac'],
    straw: ['#cdbb9a', '#c9b692'],
    crack: '#b8a686',
    chaff: 160,
    cracks: 26,
    look: { relief: 0.0025, grain: 0.0002, mottle: 0.025 },
  });

const RECIPES = {
  fort_brick: [[1536, 1536], fortBrick],
  frieze_brick: [[512, 512], friezeBrick],
  mud_plaster: [[1024, 1024], mudPlaster],
  white_plaster: [[1024, 1024], whitePlaster],
  star_band: [[1536, 1536], starBand],
  kufic_brick: [[2048, 616], kuficBrick],
  bow_brick: [[1024, 1024], bowBrick],
  weave_brick: [[1024, 1024], weaveBrick],
  rope_band: [[768, 256], ropeBand],
};
export async function draw(name, spec) {
  const [px, recipe] = RECIPES[name];
  return recipe({ px, metres: [spec.w, spec.h] }).export();
}
