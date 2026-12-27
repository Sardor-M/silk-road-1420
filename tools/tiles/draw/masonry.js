/** Plain surfaces: brick, paving, marble, plaster, domes, capitals, window screens. */
import { Slab, C, TAU, polygon, line, disc, rect } from './kit.js';
import { flower, spandrel } from './floral.js';

const BUFFS = ['#cfac7f', '#c9a272', '#d6b68b', '#c2976a', '#d2ab79', '#cba67c'];
const CLAY = { glaze: 0, rough: 0.88, joint: 0 };

/** Four-sided piece with slightly uneven corners. */
function block(rnd, x, y, w, h, gap, wobble) {
  const j = () => (rnd() - 0.5) * wobble;
  return polygon([
    [x + gap + j(), y + gap + j()],
    [x + w - gap + j(), y + gap + j()],
    [x + w - gap + j(), y + h - gap + j()],
    [x + gap + j(), y + h - gap + j()],
  ]);
}

function courses(slab, across, down, { gap, wobble, offset = 0.5, colors, style, seed = 21 }) {
  const [w, h] = slab.metres,
    bw = w / across,
    bh = h / down;
  slab.layer(seed, (s, rnd) => {
    for (let y = 0; y < down; y++)
      for (let x = 0; x < across; x++) {
        const slip = (y % 2) * offset * bw;
        s.piece(block(rnd, x * bw + slip, y * bh, bw, bh, gap, wobble), { color: rnd.pick(colors), h: 0.78 + rnd() * 0.22, ...style });
      }
  });
}

export function brickPlain({ metres, px }) {
  const slab = new Slab({ px, metres, wrap: true, ground: '#c4ae8a', look: { relief: 0.009, quality: 78 } });
  courses(slab, 8, 36, { gap: 0.0045, wobble: 0.003, colors: BUFFS, style: { ...CLAY, vary: 0.24, lean: 0.25 } });
  return slab;
}

export function brickRoof({ metres, px }) {
  const slab = new Slab({
    px,
    metres,
    wrap: true,
    ground: '#a98f6b',
    look: { relief: 0.007, bevel: 2, mottle: 0.2, grain: 0.0007, quality: 74 },
  });
  courses(slab, 8, 8, {
    gap: 0.007,
    wobble: 0.012,
    colors: ['#b59873', '#ab8d67', '#bda27d', '#b39269'],
    style: { ...CLAY, rough: 0.94, vary: 0.2, lean: 0.25 },
  });
  return slab;
}

export function paving({ metres, px }) {
  const slab = new Slab({
    px,
    metres,
    wrap: true,
    ground: '#a58a66',
    look: { relief: 0.011, bevel: 3, mottle: 0.12, grain: 0.0006, quality: 78 },
  });
  courses(slab, 8, 8, {
    gap: 0.006,
    wobble: 0.009,
    colors: ['#bf9e76', '#b48f66', '#c8aa82', '#b99870', '#ad8a63'],
    style: { ...CLAY, rough: 0.82, vary: 0.22, lean: 0.4 },
  });
  return slab;
}

export function plaster({ metres, px }) {
  const slab = new Slab({
    px,
    metres,
    wrap: true,
    ground: '#e0d2ba',
    look: { relief: 0.004, bevel: 4, mottle: 0.05, grain: 0.0003, quality: 74 },
  });
  slab.layer(9, (s, rnd) => {
    for (let i = 0; i < 130; i++) {
      const p = new Path2D(),
        a = rnd() * TAU;
      p.arc(rnd() * metres[0], rnd() * metres[1], rnd.between(0.25, 0.7), a, a + rnd.between(0.5, 1.2));
      s.stain(p, rnd.between(0.03, 0.12), rnd() < 0.5 ? '#ece1cd' : '#d3c2a6', 0.16);
    }
  });
  return slab;
}

export function marble({ metres, px }) {
  const slab = new Slab({
    px,
    metres,
    wrap: true,
    ground: '#a9a294',
    look: { relief: 0.012, bevel: 2, mottle: 0.1, grain: 0.0003, quality: 80 },
  });
  const [w, h] = metres,
    stone = { glaze: 0.3, rough: 0.42, joint: 0, vary: 0.1, lean: 0.12 };
  slab.layer(14, (s, rnd) => {
    for (let r = 0; r < 2; r++)
      for (let c = 0; c < 2; c++) {
        const x = (c * w) / 2 + (r * w) / 4,
          y = (r * h) / 2,
          color = rnd.pick(['#d6d2c8', '#cdcac2', '#dbd6ca', '#c6c4be']);
        const slabShape = block(rnd, x, y, w / 2, h / 2, 0.004, 0.004);
        s.piece(slabShape, { color, ...stone });
        s.clip(slabShape, () => {
          const drift = rnd.between(0.15, 0.8);
          for (let i = 0; i < 46; i++) {
            let a = drift + (rnd() - 0.5) * 0.5,
              px0 = x + (rnd() * w) / 2 - 0.2,
              py = y + (rnd() * h) / 2;
            const pts = [[px0, py]];
            for (let k = 0; k < 14; k++) {
              a += (rnd() - 0.5) * 0.7;
              px0 += Math.cos(a) * 0.06;
              py += Math.sin(a) * 0.06;
              pts.push([px0, py]);
            }
            const wide = rnd() < 0.45;
            s.stain(
              line(pts),
              wide ? rnd.between(0.015, 0.07) : rnd.between(0.0015, 0.007),
              rnd.pick(['#8f9294', '#a59e90', '#f0ede6', '#7f8588']),
              wide ? 0.16 : 0.42,
            );
          }
        });
        // a worn double groove runs round each slab
        for (const [inset, width, depth] of [
          [0.05, 0.012, 0.35],
          [0.072, 0.006, 0.55],
        ]) {
          const p = rect(x + inset, y + inset, w / 2 - inset * 2, h / 2 - inset * 2);
          s.stain(p, width, '#8d877a', 0.55);
          const g = s.layers.height;
          g.lineWidth = width;
          g.strokeStyle = `rgb(${depth * 255},${depth * 255},${depth * 255})`;
          g.stroke(p);
        }
      }
  });
  return slab;
}

export function turquoiseGlaze({ metres, px }) {
  const slab = new Slab({ px, metres, wrap: true, ground: '#8fb3a6', look: { relief: 0.004, quality: 80 } });
  courses(slab, 6, 12, {
    gap: 0.0028,
    wobble: 0.0018,
    seed: 31,
    colors: ['#239a9c', '#27a19e', '#2ba9a2', '#1f8f97', '#2aa3a6', '#36aca3'],
    style: { glaze: 1, rough: 0.15, joint: 0, vary: 0.16, lean: 0.55 },
  });
  return slab;
}

/** Eight-pointed stars and crosses, the oldest glazed-tile pattern of the region, at the scale of the small cells. */
export function starCross(c) {
  const tip = c / 2,
    d = tip * Math.SQRT1_2,
    notch = tip - d,
    pts = [];
  for (let q = 0; q < 4; q++)
    for (const p of [
      [tip, 0],
      [d, notch],
      [d, d],
      [notch, d],
    ]) {
      const [x, y] = p,
        k = [
          [x, y],
          [-y, x],
          [-x, -y],
          [y, -x],
        ][q];
      pts.push(k);
    }
  return pts;
}
export function muqarnas({ metres, px }) {
  const slab = new Slab({ px, metres, wrap: true, ground: C.white, look: { relief: 0.005, jointH: 0.72, quality: 82 } });
  const n = 4,
    c = metres[0] / n;
  slab.layer(41, (s) => {
    s.mosaic(rect(0, 0, ...metres), [0, 0, ...metres], { color: C.turquoise, size: 0.09, vary: 0.14, jointColor: C.turquoise });
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const x = i * c,
          y = j * c,
          star = polygon(starCross(c).map(([a, b]) => [x + a, y + b]));
        s.piece(star, { color: (i + j) % 2 ? C.navy : C.deep, vary: 0.14, joint: 0.011, jointColor: C.white });
        flower(s, x, y, c * 0.25, 8, { petal: (i + j) % 2 ? C.white : C.sky, inner: (i + j) % 2 ? C.turquoise : C.navy, heart: C.ochre });
        flower(s, x + c / 2, y + c / 2, c * 0.13, 4, { petal: C.white, inner: null, heart: C.navy });
      }
  });
  return slab;
}

/** Pierced clay screen: six-sided openings in staggered rows, with softened rims. */
export function lattice({ metres, px }) {
  const slab = new Slab({ px, metres, wrap: true, ground: '#d8c39c', look: { relief: 0.02, bevel: 6, alpha: true, quality: 80 } });
  const cols = 5,
    rows = 6,
    cw = metres[0] / cols,
    ch = metres[1] / rows;
  slab.layer(51, (s, rnd) => {
    for (let r = 0; r < rows; r++)
      for (let i = 0; i < cols; i++) {
        const x = (i + (r % 2) / 2 + 0.25) * cw,
          y = (r + 0.5) * ch;
        const hex = (k) =>
          polygon(Array.from({ length: 6 }, (_, q) => [x + Math.cos(((q + 0.5) * TAU) / 6) * k, y + Math.sin(((q + 0.5) * TAU) / 6) * k]));
        s.piece(hex(0.079), { color: rnd.pick(['#d3bb92', '#dcc8a2', '#cdb48b']), ...CLAY, h: 0.95, vary: 0.08 });
        s.piece(hex(0.066), { color: '#c4a97e', ...CLAY, h: 0.45, vary: 0.04, lean: 0 });
        s.hole(hex(0.058));
      }
  });
  slab.each((g) => {
    g.setTransform(1, 0, 0, 1, 0, 0);
  });
  return slab;
}

export function spandrelSmall({ metres: [w, h], px }) {
  const slab = new Slab({ px, metres: [w, h], wrap: false, look: { relief: 0.005, jointH: 0.72, quality: 84 } });
  slab.rnd();
  spandrel(slab, w, h, { boss: { x: w * 0.36, y: h * 0.27, r: 0.3 }, r: 0.17, cut: 0.085, great: true });
  for (const [inset, width, color] of [
    [0.03, 0.06, C.white],
    [0.073, 0.02, C.turquoise],
  ])
    slab.ribbon(rect(inset, inset, w - inset * 2, h - inset * 2), width, { color, joint: 0.004 });
  const n = 50,
    m = 30;
  const stud = (x, y, i) => slab.piece(disc(x, y, 0.017), { color: i % 2 ? C.navy : C.turquoise, joint: 0.002 });
  for (let i = 0; i < n; i++) for (const y of [0.03, h - 0.03]) stud(((i + 0.5) * w) / n, y, i);
  for (let i = 1; i < m - 1; i++) for (const x of [0.03, w - 0.03]) stud(x, ((i + 0.5) * h) / m, i);
  return slab;
}
