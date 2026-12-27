/** Long bands: the knotted strap border, the floral mosaic border, and the two bands of writing. */
import { Slab, C, TAU, polygon, line, disc, rect } from './kit.js';
import { flower, bud, leaf, roundel, scroll, vine } from './floral.js';
import { layBricks } from './bannai.js';

/** Closed strap outlines drawn as pieces of navy tile on brick, long cartouches tied together by cross-shaped knots. */
export function strapBorder({ metres: [w, h], px }) {
  const slab = new Slab({ px, metres: [w, h], wrap: true, look: { relief: 0.008, quality: 82 } });
  layBricks(slab, 16, 44, () => 'b', { seed: 5 });
  const cx = w / 2,
    knot = 0.92,
    cart = h - knot;
  // right half of each outline, from its top crossing on the axis to its middle
  const cartouche = [
    [0, 0],
    [0.09, 0.09],
    [0.2, 0.09],
    [0.2, 0.17],
    [0.3, 0.17],
    [0.36, 0.23],
    [0.3, 0.29],
    [0.24, 0.29],
    [0.24, cart / 2],
  ];
  const cross = [
    [0, 0],
    [0.1, 0.1],
    [0.19, 0.1],
    [0.19, 0.22],
    [0.3, 0.22],
    [0.3, 0.33],
    [0.385, knot / 2],
  ];
  const full = (half, len) => {
    const right = [
      ...half,
      ...half
        .slice(0, -1)
        .reverse()
        .map(([x, y]) => [x, len - y]),
    ];
    return [
      ...right,
      ...right
        .slice(1, -1)
        .reverse()
        .map(([x, y]) => [-x, y]),
    ];
  };
  const move = (pts, y0) => pts.map(([x, y]) => [cx + x, y0 + y]);
  const outlines = [
    [full(cross, knot), h - knot / 2, 'cross'],
    [full(cartouche, cart), knot / 2, 'cart'],
    [full(cross, knot), -knot / 2, 'cross'],
  ];
  slab.layer(8, () => {
    for (const [pts, y0, kind] of outlines) {
      const shape = polygon(move(pts, y0)),
        mid = y0 + (kind === 'cart' ? cart : knot) / 2;
      slab.mosaic(shape, [0, y0, w, kind === 'cart' ? cart : knot], {
        color: kind === 'cart' ? '#bfae8c' : '#c9ab7c',
        size: 0.12,
        glaze: 0.1,
        rough: 0.7,
        jointColor: C.mortar,
        joint: 0.004,
      });
      if (kind === 'cart') {
        const l = 0.135,
          t = y0 + 0.36,
          b = y0 + cart - 0.36,
          inner = polygon([
            [cx, t - 0.12],
            [cx + l, t],
            [cx + l, b],
            [cx, b + 0.12],
            [cx - l, b],
            [cx - l, t],
          ]);
        slab.mosaic(inner, [cx - l, t - 0.12, l * 2, b - t + 0.24], { color: C.turquoise, size: 0.075, joint: 0.003, jointColor: C.grout });
        slab.ribbon(inner, 0.016, { color: C.white, joint: 0.004 });
        const n = 4;
        for (let i = 0; i < n; i++)
          flower(slab, cx, t + ((b - t) * (i + 0.5)) / n, 0.075, 8, { petal: C.navy, inner: C.white, heart: C.ochre });
      } else {
        flower(slab, cx, mid, 0.13, 8, { petal: C.turquoise, inner: C.navy, heart: C.white });
        for (const s of [-1, 1]) {
          slab.piece(disc(cx + s * 0.27, mid, 0.024), { color: C.turquoise });
          slab.piece(disc(cx, mid + s * 0.235, 0.024), { color: C.turquoise });
        }
      }
      slab.ribbon(shape, 0.062, { color: C.navy, joint: 0.005 });
      slab.ribbon(shape, 0.012, { color: '#c6cfd8', joint: 0 });
    }
    // the outlines pass over and under each other on the axis
    for (const y of [knot / 2, h - knot / 2]) {
      const d = 0.075,
        over = line([
          [cx - d, y - d],
          [cx + d, y + d],
        ]);
      slab.ribbon(over, 0.062, { color: C.navy, joint: 0.005 });
      slab.ribbon(over, 0.012, { color: '#c6cfd8', joint: 0 });
    }
    for (const s of [-1, 1]) {
      slab.ribbon(
        line([
          [cx + s * 0.462, -0.1],
          [cx + s * 0.462, h + 0.1],
        ]),
        0.034,
        { color: C.navy, joint: 0.005 },
      );
      slab.ribbon(
        line([
          [cx + s * 0.4945, -0.1],
          [cx + s * 0.4945, h + 0.1],
        ]),
        0.02,
        { color: C.turquoise, joint: 0.004 },
      );
    }
  });
  return slab;
}

/** Fillets along both edges of a band that runs along V (`up`) or U. */
function fillets(slab, [w, h], up, list) {
  const width = up ? w : h,
    length = up ? h : w;
  let at = 0;
  for (const [size, color, studs] of list) {
    for (const s of [at, width - at - size]) {
      const pieces = Math.round(length / 0.26),
        long = length / pieces;
      for (let i = 0; i < pieces; i++)
        slab.piece(up ? rect(s, i * long, size, long) : rect(i * long, s, long, size), { color, joint: 0.0025, lean: 0.2, vary: 0.1 });
      if (studs)
        for (let i = 0; i < Math.round(length / studs); i++) {
          const l = (i + 0.5) * (length / Math.round(length / studs)),
            c = s + size / 2,
            k = size * 0.36;
          const pts = [
            [l - k * 1.6, c],
            [l, c - k],
            [l + k * 1.6, c],
            [l, c + k],
          ].map(([a, b]) => (up ? [b, a] : [a, b]));
          slab.piece(polygon(pts), { color: i % 2 ? C.navy : C.turquoise, joint: 0.002 });
        }
    }
    at += size;
  }
}

/** Two stems wind round each other; medallions fill the wide places and small flowers mark the crossings. */
export function mosaicBorder({ metres: [w, h], px }) {
  const slab = new Slab({ px, metres: [w, h], wrap: true, look: { relief: 0.005, jointH: 0.72, quality: 84 } });
  slab.layer(4, () => slab.mosaic(rect(0, 0, w, h), [0, 0, w, h], { color: C.navy, size: 0.055, vary: 0.2 }));
  slab.layer(5, () => {
    const cx = w / 2,
      amp = w * 0.29,
      n = 80;
    for (const s of [-1, 1]) {
      const pts = Array.from({ length: n + 1 }, (_, i) => [cx + s * amp * Math.sin((i / n) * TAU), (i / n) * h]);
      vine(slab, pts, {
        width: 0.011,
        stem: s > 0 ? C.turquoise : C.ochre,
        every: 0.062,
        size: 0.062,
        leaves: s > 0 ? [C.turquoise, C.sky, C.white] : [C.ochre, C.turquoise, C.sky],
      });
    }
    for (const [i, y] of [h * 0.25, h * 0.75].entries()) {
      flower(slab, cx, y, 0.105, 8, { petal: i ? C.turquoise : C.white, inner: i ? C.white : C.turquoise, heart: C.ochre });
      for (const s of [-1, 1]) bud(slab, cx, y + s * 0.145, 0.022, (s * Math.PI) / 2, { petal: C.white, heart: C.ochre, leaf: C.sky });
      for (const s of [-1, 1])
        for (const t of [-1, 1]) leaf(slab, cx + s * 0.03, y + t * 0.1, (t * Math.PI) / 2 - s * t * 0.7, 0.07, -s * t, C.sky);
    }
    for (const y of [0, h / 2, h]) flower(slab, cx, y, 0.052, 6, { petal: C.white, inner: null, heart: C.ochre });
    fillets(slab, [w, h], true, [
      [0.012, C.navy],
      [0.03, C.white, 0.0833],
      [0.011, C.turquoise],
    ]);
  });
  return slab;
}

async function font(family, file, weight) {
  const face = new FontFace(family, `url(/node_modules/@fontsource/${file})`, { weight });
  document.fonts.add(await face.load());
}

/** The saying "seeking knowledge is a duty for every Muslim", in white over fine turquoise scrolls. */
export const SAYING = 'طلب العلم فريضة على كل مسلم';
export async function inscription({ metres: [w, h], px }) {
  await font('Amiri', 'amiri/files/amiri-arabic-700-normal.woff2', '700');
  const slab = new Slab({ px, metres: [w, h], wrap: true, look: { relief: 0.005, jointH: 0.72, quality: 86 } });
  slab.layer(2, () => slab.mosaic(rect(0, 0, w, h), [0, 0, w, h], { color: C.navy, size: 0.1, vary: 0.18 }));
  slab.layer(3, () => {
    // fine scrolls in three staggered rows; kept darker than the writing so that the words stay clear
    const n = 14,
      step = w / n,
      row = (h - 0.36) / 3;
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < n; i++) {
        const x = (i + (j % 2 ? 1 : 0.5)) * step,
          y = 0.18 + (j + 0.5) * row,
          dir = (i + j) % 2 ? 1 : -1;
        scroll(slab, x, y, step * 0.46, dir > 0 ? Math.PI : 0, dir, 1, {
          tint: ['#2b8f93', '#3a7fa0', '#2b8f93'],
          stem: '#2b8f93',
          petal: '#5aa9b4',
          heart: C.ochre,
        });
      }
    fillets(slab, [w, h], false, [
      [0.03, C.turquoise],
      [0.012, C.white],
      [0.07, C.deep],
      [0.012, C.white],
      [0.028, C.turquoise],
    ]);
    for (const y of [0.077, h - 0.077])
      for (let i = 0; i < 60; i++) {
        const x = ((i + 0.5) * w) / 60;
        if (i % 2) flower(slab, x, y, 0.026, 5, { petal: C.white, inner: null, heart: C.ochre });
        else
          slab.piece(
            polygon([
              [x - 0.03, y],
              [x, y - 0.017],
              [x + 0.03, y],
              [x, y + 0.017],
            ]),
            { color: C.turquoise, joint: 0.002 },
          );
      }
  });
  // the writing is one drawing, centred in the repeat with a rosette between repeats, so no word is ever cut
  const g = slab.layers.color;
  g.font = '700 100px Amiri';
  g.direction = 'rtl';
  const box = g.measureText(SAYING),
    wide = box.actualBoundingBoxLeft + box.actualBoundingBoxRight,
    high = box.actualBoundingBoxAscent + box.actualBoundingBoxDescent;
  const room = [w - 0.62, h - 0.36],
    sx = room[0] / wide,
    sy = Math.min(room[1] / high, sx * 1.55);
  console.log(`inscription: text ${wide.toFixed(0)} x ${high.toFixed(0)}, stretch ${(sy / sx).toFixed(2)}`);
  const kx = px[0] / w,
    ky = px[1] / h,
    left = 0.31,
    top = (h - high * sy) / 2;
  const write = (style, op) =>
    slab.paint(
      (q) => {
        q.setTransform(sx * kx, 0, 0, sy * ky, (left + box.actualBoundingBoxLeft * sx) * kx, (top + box.actualBoundingBoxAscent * sy) * ky);
        q.font = '700 100px Amiri';
        q.direction = 'rtl';
        q.textAlign = 'start';
        op(q);
      },
      style,
      [128, 128],
    );
  write({ color: C.deep, h: 0.35, glaze: 1, rough: 0.2 }, (q) => {
    q.lineWidth = 0.022 / sx;
    q.strokeText(SAYING, 0, 0);
  });
  write({ color: '#ebe8dc', h: 1, glaze: 1, rough: 0.26 }, (q) => q.fillText(SAYING, 0, 0));
  slab.frame(0, 0);
  slab.layer(6, () => {
    slab.rnd();
    roundel(slab, 0, h / 2, 0.19);
  });
  return slab;
}

/**
 * "Al-mulku lillah" (sovereignty belongs to God) in stepped kufic. Strokes are listed right to left as
 * [distance from the right, height above the base line, width, height], in modules.
 */
const KUFIC = [
  [0, 0, 2, 26], // alif
  [6, 0, 2, 26],
  [6, 0, 37, 2], // lam, and the base line of al-mulk
  [12, 0, 2, 8],
  [17, 0, 2, 8],
  [12, 6, 7, 2], // mim, a closed eye
  [23, 0, 2, 26], // lam
  [29, 0, 2, 10],
  [29, 8, 14, 2], // kaf: two level strokes joined at the right
  ...Array.from({ length: 9 }, (_, i) => [40 - i, 10 + i, 3, 1]),
  [32, 18, 2, 5], // and its slanting arm
  [50, 0, 2, 26],
  [50, 0, 20, 2],
  [56, 0, 2, 26], // lam, lam
  [62, 0, 2, 9],
  [68, 0, 2, 9],
  [62, 7, 8, 2], // ha, a closed ring
];
export function kuficBand({ metres, px }) {
  const slab = new Slab({ px, metres, wrap: true, look: { relief: 0.007, quality: 82 } });
  const cols = 80,
    rows = 40,
    margin = 5,
    base = 33;
  const ink = new Set();
  for (const [r, up, w, h] of KUFIC)
    for (let x = r; x < r + w; x++) for (let y = up; y < up + h; y++) ink.add(`${cols - 1 - margin - x},${base - 1 - y}`);
  const has = (x, y) => ink.has(`${x},${y}`);
  const near = (x, y, r) => {
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (has((((x + i) % cols) + cols) % cols, y + j)) return true;
    return false;
  };
  // stepped lozenges rest in the open spaces above the short letters and between two sayings
  const studs = [
    [15, 17, 5],
    [43, 21, 4],
    [66, 18, 5],
    [74.5, 6, 3],
  ].map(([r, up, size]) => [cols - 1 - margin - Math.floor(r), base - 1 - up, size]);
  const stud = (x, y) =>
    Math.min(
      ...studs.map(([a, b, size]) => {
        const d = Math.abs(((x - a + cols * 1.5) % cols) - cols / 2) + Math.abs(y - b);
        return d <= size ? d : 99;
      }),
    );
  layBricks(slab, cols, rows, (x, y) => {
    if (y === 0 || y === 3 || y === rows - 1 || y === rows - 4) return 'n';
    if (y < 4 || y > rows - 5) return x % 4 < 2 ? 't' : 'b';
    if (has(x, y)) return 'w';
    if (near(x, y, 1)) return 'n';
    const s = stud(x, y);
    return s === 99 ? 'b' : s < 1 ? 'w' : s === 2 ? 'b' : 't';
  });
  return slab;
}
