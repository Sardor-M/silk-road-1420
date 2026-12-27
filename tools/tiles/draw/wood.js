/** Carved elm: the same star nets and scrolls as the tiles, cut in relief. */
import { Slab, polygon, line, disc, rect } from './kit.js';
import { flower, scroll, roundel } from './floral.js';
import { starCross } from './masonry.js';

const ELM = '#4b2d1a',
  PALE = '#62402a',
  DEEP = '#1c0f08';
const LOOK = { relief: 0.012, bevel: 1, mottle: 0.16, grain: 0.0002, quality: 80 };
const cut = (color, h) => ({ color, h, glaze: 0.12, rough: 0.55, jointColor: '#3c2414' });

function grain(slab, x, y, w, h, along = 'y') {
  const r = slab.rnd,
    up = along === 'y',
    long = up ? h : w,
    wide = up ? w : h;
  for (let i = 0; i < wide * 420; i++) {
    const s = r() * wide,
      a = r() * long,
      l = r.between(0.1, 0.5),
      bend = (r() - 0.5) * 0.012;
    const pts = [
      [s, a],
      [s + bend, a + l / 2],
      [s, a + l],
    ].map(([p, q]) => (up ? [x + p, y + q] : [x + q, y + p]));
    slab.stain(line(pts), r.between(0.0008, 0.003), r() < 0.6 ? '#24140a' : '#a87750', 0.17);
  }
}

/** Star net in relief over a sunk ground. Cells are `c` metres wide and start at x, y. */
function starField(slab, x, y, w, h, c) {
  slab.paint((g) => g.fill(rect(x, y, w, h)), cut(DEEP, 0.12), [128, 128]);
  const nx = Math.round(w / c),
    ny = Math.round(h / c);
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= ny; j++) {
      const cx = x + i * c,
        cy = y + j * c;
      slab.carving = cut(ELM, 0.55);
      flower(slab, cx, cy, c * 0.3, 8);
      flower(slab, cx + c / 2, cy + c / 2, c * 0.2, 4);
      slab.carving = null;
    }
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= ny; j++) {
      const star = polygon(starCross(c).map(([a, b]) => [x + i * c + a, y + j * c + b]));
      slab.ribbon(star, c * 0.085, { ...cut(PALE, 1), joint: 0.002 });
      slab.ribbon(star, c * 0.016, { ...cut(ELM, 0.78), joint: 0 });
    }
}

export function woodCarved({ metres, px }) {
  const slab = new Slab({ px, metres, wrap: true, ground: DEEP, look: LOOK });
  slab.layer(61, () => {
    starField(slab, 0, 0, ...metres, metres[0] / 4);
    grain(slab, 0, 0, ...metres);
  });
  return slab;
}

function plank(slab, x, y, w, h, along) {
  slab.piece(rect(x, y, w, h), { ...cut(ELM, 0.9), joint: 0.004, vary: 0.12, lean: 0.1 });
  slab.clip(rect(x, y, w, h), () => grain(slab, x, y, w, h, along));
}

/** A sunk panel with a stepped moulding, filled by `fill`. */
function sunk(slab, x, y, w, h, fill) {
  for (const [i, k] of [0.35, 0.8, 0.25].entries())
    slab.paint((g) => g.fill(rect(x + i * 0.014, y + i * 0.014, w - i * 0.028, h - i * 0.028)), cut(k > 0.5 ? PALE : DEEP, k), [128, 128]);
  const m = 0.05;
  slab.clip(rect(x + m, y + m, w - 2 * m, h - 2 * m), () => fill(x + m, y + m, w - 2 * m, h - 2 * m));
}

export function door({ metres: [w, h], px }) {
  const slab = new Slab({ px, metres: [w, h], wrap: false, ground: DEEP, look: { ...LOOK, relief: 0.016 } });
  slab.rnd();
  const jamb = 0.13,
    leaf = w / 2 - jamb;
  plank(slab, 0, 0, w, jamb, 'x');
  plank(slab, 0, jamb, jamb, h - jamb);
  plank(slab, w - jamb, jamb, jamb, h - jamb);
  const scrolls = (x, y, pw, ph) => {
    slab.paint((g) => g.fill(rect(x, y, pw, ph)), cut(DEEP, 0.12), [128, 128]);
    slab.carving = cut(PALE, 0.85);
    const n = Math.max(2, 2 * Math.round(pw / 0.62)),
      s = pw / n,
      m = Math.max(1, Math.round(ph / s)),
      t = ph / m;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const mirror = i >= n / 2,
          d = (Math.min(i, n - 1 - i) + j) % 2 ? 1 : -1;
        scroll(slab, x + (i + 0.5) * s, y + (j + 0.5) * t, s * 0.46, mirror ? 0 : Math.PI, mirror ? -d : d, i);
      }
    slab.carving = null;
  };
  const stars = (x, y, pw, ph) => {
    const c = pw / 4;
    starField(slab, x, y - (Math.ceil(ph / c) * c - ph) / 2, pw, Math.ceil(ph / c) * c, c);
  };
  const boss = (x, y, pw, ph) => {
    scrolls(x, y, pw, ph);
    slab.carving = cut(PALE, 1);
    roundel(slab, x + pw / 2, y + ph / 2, Math.min(pw, ph) * 0.4);
    slab.carving = null;
  };
  for (const side of [0, 1]) {
    const x = jamb + side * leaf,
      top = jamb,
      tall = h - jamb,
      stile = 0.1;
    plank(slab, x, top, leaf, tall);
    const pw = leaf - stile * 2,
      rows = [
        [0.12, 0.62, scrolls],
        [0.86, 1.9, stars],
        [2.88, 1.05, boss],
      ];
    for (const [y, ph, fill] of rows) sunk(slab, x + stile, top + y, pw, ph, fill);
    for (const y of [0.06, 0.8, 2.82, 3.99])
      for (let i = 0; i < 7; i++)
        slab.piece(disc(x + 0.08 + (i * (leaf - 0.16)) / 6, top + y, 0.017), {
          color: '#4a4038',
          h: 1,
          glaze: 0.5,
          rough: 0.4,
          joint: 0.004,
          jointColor: '#1c120b',
        });
  }
  // cover strip between the leaves, with a ring pull on each side
  plank(slab, w / 2 - 0.045, jamb, 0.09, h - jamb);
  slab.stain(
    line([
      [w / 2 + 0.047, jamb],
      [w / 2 + 0.047, h],
    ]),
    0.006,
    '#0c0704',
    0.9,
  );
  for (const s of [-1, 1]) {
    const x = w / 2 + s * 0.1,
      y = 2.93,
      metal = { color: '#6a5a44', h: 1, glaze: 0.6, rough: 0.35, jointColor: '#140c07' };
    slab.piece(disc(x, y, 0.04), { ...metal, joint: 0.006 });
    slab.ribbon(disc(x, y + 0.075, 0.062), 0.016, { ...metal, joint: 0.004 });
  }
  return slab;
}
