/**
 * Draws the one small picture all finds share: carpets, a great-chess board, pages, an astrolabe, porcelain, bricks,
 * blankets, a melon's skin.
 *   node tools/finds/atlas.mjs      writes public/models/finds-atlas.webp and tools/finds/atlas.json
 * Writing is only suggested with strokes. Nothing here pretends to be real text.
 */
import sharp from 'sharp';
import { writeFileSync, mkdirSync } from 'node:fs';

const SIZE = [1024, 1824];
const RECTS = {
  white: [2, 2, 12, 12],
  carpetRed: [0, 24, 330, 490],
  carpetBlue: [340, 24, 330, 490],
  chess: [684, 24, 336, 258],
  euclid: [684, 292, 160, 212],
  poem: [854, 292, 160, 212],
  porcelain: [0, 524, 512, 120],
  astrolabe: [524, 524, 200, 200],
  ledger: [734, 524, 150, 200],
  brickPaw: [0, 654, 250, 130],
  brick: [260, 654, 250, 130],
  kite: [0, 794, 226, 226],
  linen: [236, 794, 226, 226],
  sacking: [474, 736, 546, 130],
  melon: [474, 876, 300, 144],
  slipper: [784, 876, 236, 144],
  ikatBlue: [0, 1034, 334, 480],
  ikatRed: [344, 1034, 334, 480],
  stripes: [688, 1034, 334, 480],
  bandsRust: [0, 1524, 250, 290],
  bandsDust: [258, 1524, 250, 290],
  bandsSlate: [516, 1524, 250, 290],
  bandsMadder: [774, 1524, 250, 290],
};
let seed = 5;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const between = (a, b) => a + (b - a) * rnd();
const poly = (n, r, turn = 0, r2 = r) =>
  Array.from({ length: n * (r2 === r ? 1 : 2) }, (_, i) => {
    const m = r2 === r ? n : n * 2,
      a = (i / m) * Math.PI * 2 + turn,
      q = r2 !== r && i % 2 ? r2 : r;
    return `${(Math.cos(a) * q).toFixed(1)},${(Math.sin(a) * q).toFixed(1)}`;
  }).join(' ');

/** Early Timurid carpets are known from paintings: small octagons in rows, knotted strapwork, angular borders. */
function carpet(w, h, c) {
  const out = [
    `<rect width="${w}" height="${h}" fill="${c.edge}"/>`,
    `<rect x="10" y="10" width="${w - 20}" height="${h - 20}" fill="${c.light}"/>`,
    `<rect x="14" y="14" width="${w - 28}" height="${h - 28}" fill="${c.border}"/>`,
  ];
  const step = 26,
    b = 34;
  const knot = (x, y) =>
    `<g transform="translate(${x} ${y})"><path d="M-9 -9H4V-3H-3V3H9V9H-9V3" fill="none" stroke="${c.light}" stroke-width="3.2"/></g>`;
  for (let x = b; x < w - b / 2; x += (w - 2 * b) / Math.round((w - 2 * b) / step)) out.push(knot(x, 33), knot(x, h - 33));
  for (let y = b + step; y < h - b; y += (h - 2 * b) / Math.round((h - 2 * b) / step)) out.push(knot(33, y), knot(w - 33, y));
  const i = 54;
  out.push(
    `<rect x="${i - 4}" y="${i - 4}" width="${w - 2 * i + 8}" height="${h - 2 * i + 8}" fill="${c.light}"/><rect x="${i}" y="${i}" width="${w - 2 * i}" height="${h - 2 * i}" fill="${c.field}"/>`,
  );
  const nx = 4,
    ny = 7,
    sx = (w - 2 * i) / nx,
    sy = (h - 2 * i) / ny;
  for (let y = 0; y < ny; y++)
    for (let x = 0; x < nx; x++) {
      const cx = i + (x + 0.5) * sx,
        cy = i + (y + 0.5) * sy,
        odd = (x + y) % 2;
      out.push(
        `<g transform="translate(${cx} ${cy})"><polygon points="${poly(8, 25, Math.PI / 8)}" fill="${odd ? c.a : c.b}" stroke="${c.light}" stroke-width="2.4"/><polygon points="${poly(8, 15, 0, 8)}" fill="${odd ? c.b : c.light}"/><polygon points="${poly(4, 6)}" fill="${c.field}"/></g>`,
      );
      if (x && y)
        out.push(
          `<g transform="translate(${i + x * sx} ${i + y * sy})"><polygon points="${poly(4, 9)}" fill="${c.light}"/><polygon points="${poly(4, 5)}" fill="${c.a}"/></g>`,
        );
    }
  for (let y = 0; y < h; y += 2)
    out.push(
      `<rect y="${y}" width="${w}" height="1" fill="${rnd() < 0.5 ? '#000' : '#fff'}" opacity="${between(0.02, 0.08).toFixed(3)}"/>`,
    );
  return out.join('');
}

/** Eleven files, ten ranks and one citadel on each side: 112 squares. */
function chess(w, h) {
  const s = Math.min(w / 13.4, h / 10.4),
    ox = (w - 11 * s) / 2,
    oy = (h - 10 * s) / 2;
  const out = [`<rect width="${w}" height="${h}" fill="#6b4323"/>`];
  const cell = (x, y, dark) =>
    `<rect x="${(ox + x * s).toFixed(1)}" y="${(oy + y * s).toFixed(1)}" width="${s.toFixed(1)}" height="${s.toFixed(1)}" fill="${dark ? '#a8733c' : '#e2c088'}" stroke="#3b2413" stroke-width="1.4"/>`;
  for (let y = 0; y < 10; y++) for (let x = 0; x < 11; x++) out.push(cell(x, y, (x + y) % 2));
  out.push(cell(-1, 1, 1), cell(11, 8, 1));
  return out.join('');
}

function lines(x0, y0, w, count, gap, ink, two = false) {
  const out = [];
  for (let i = 0; i < count; i++)
    for (const half of two ? [0, 1] : [0]) {
      const lw = two ? w * 0.45 : w,
        bx = x0 + half * w * 0.55,
        y = y0 + i * gap;
      let x = bx;
      while (x < bx + lw - 6) {
        const l = Math.min(between(6, 20), bx + lw - x),
          dip = between(-3, 3);
        out.push(
          `<path d="M${x.toFixed(1)} ${y}q${(l / 2).toFixed(1)} ${dip.toFixed(1)} ${l.toFixed(1)} 0${rnd() < 0.4 ? `v${-between(3, 7).toFixed(1)}` : ''}" stroke="${ink}" stroke-width="${between(1.3, 2.3).toFixed(1)}" fill="none"/>`,
        );
        if (rnd() < 0.5) out.push(`<circle cx="${(x + l / 2).toFixed(1)}" cy="${y + (rnd() < 0.5 ? -4.5 : 4.5)}" r="1" fill="${ink}"/>`);
        x += l + between(2, 5);
      }
    }
  return out.join('');
}
const paper = (w, h, tone = '#ecdcb6') =>
  `<rect width="${w}" height="${h}" fill="${tone}"/>` +
  Array.from(
    { length: 26 },
    () =>
      `<circle cx="${between(0, w).toFixed(0)}" cy="${between(0, h).toFixed(0)}" r="${between(4, 26).toFixed(0)}" fill="#b98f4e" opacity=".045"/>`,
  ).join('');

const euclid = (w, h) =>
  `${paper(w, h)}${lines(18, 24, w - 36, 5, 13, '#2b1c12')}<path d="M${w / 2} 92L${w / 2 - 36} 154H${w / 2 + 36}Z" fill="none" stroke="#a3231c" stroke-width="2.6"/><circle cx="${w / 2 - 36}" cy="154" r="0" /><path d="M${w / 2 - 36} 154a72 72 0 0 1 36 -62M${w / 2 + 36} 154a72 72 0 0 0 -36 -62" fill="none" stroke="#2b1c12" stroke-width="1.3"/>${lines(18, 176, w - 36, 2, 13, '#2b1c12')}`;
const poem = (w, h) =>
  `${paper(w, h, '#f0e2c0')}<rect x="13" y="13" width="${w - 26}" height="${h - 26}" fill="none" stroke="#b8862e" stroke-width="2.4"/><rect x="17" y="17" width="${w - 34}" height="${h - 34}" fill="none" stroke="#274f9e" stroke-width="1.4"/><rect x="22" y="22" width="${w - 44}" height="24" fill="#274f9e"/><path d="M30 34h${w - 60}" stroke="#e5b84c" stroke-width="3" stroke-dasharray="9 5 3 5"/>${lines(24, 64, w - 48, 10, 13, '#21150d', true)}`;
const ledger = (w, h) =>
  `${paper(w, h, '#e3cfa2')}${[0.3, 0.62].map((k) => `<path d="M${w * k} 12V${h - 12}" stroke="#a3231c" stroke-width="1"/>`).join('')}${lines(14, 24, w - 28, 13, 13, '#3a2a1c')}`;

/** White body, cobalt scroll: the kind of bowl that came west in the early 1400s. */
function porcelain(w, h) {
  const out = [
      `<rect width="${w}" height="${h}" fill="#eef1f0"/>`,
      `<path d="M0 6H${w}M0 12H${w}M0 ${h - 8}H${w}" stroke="#24469c" stroke-width="3"/>`,
    ],
    n = 8,
    s = w / n;
  for (let i = 0; i < n; i++) {
    const x = i * s,
      up = i % 2 ? 1 : -1,
      cy = h / 2 + up * 6;
    out.push(
      `<path d="M${x} ${h / 2}c${s * 0.3} ${-up * 44} ${s * 0.7} ${-up * 44} ${s} 0" fill="none" stroke="#24469c" stroke-width="3.4"/>`,
    );
    out.push(
      `<g transform="translate(${x + s / 2} ${cy})">${Array.from({ length: 8 }, (_, k) => `<ellipse cx="0" cy="-11" rx="5" ry="9" fill="${k % 2 ? '#1c3a8c' : '#3f66bd'}" transform="rotate(${k * 45})"/>`).join('')}<circle r="5" fill="#eef1f0"/><circle r="2.6" fill="#1c3a8c"/></g>`,
    );
    for (const k of [0.16, 0.84])
      out.push(`<path d="M${x + s * k} ${h / 2 - up * 16}q9 ${-up * 15} 0 ${-up * 23}q-9 ${up * 8} 0 ${up * 23}" fill="#2c50a8"/>`);
  }
  return out.join('');
}

function astrolabe(w) {
  const c = w / 2,
    out = [`<rect width="${w}" height="${w}" fill="#b98a3a"/><g transform="translate(${c} ${c})" fill="none" stroke="#4b3110">`];
  for (const r of [96, 88, 76, 60, 41, 22]) out.push(`<circle r="${r}" stroke-width="${r > 80 ? 2.4 : 1.6}"/>`);
  for (let i = 0; i < 72; i++) out.push(`<path d="M0 ${i % 6 ? -92 : -88}V-96" transform="rotate(${i * 5})" stroke-width="1.4"/>`);
  for (let i = 0; i < 5; i++)
    out.push(`<path d="M${-74 + i * 6} ${-14 + i * 17}Q0 ${-46 + i * 30} ${74 - i * 6} ${-14 + i * 17}" stroke-width="1.4"/>`);
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + 0.3,
      r = 34 + ((i * 19) % 44);
    out.push(
      `<path d="M0 0Q${Math.cos(a + 0.5) * r * 0.6} ${Math.sin(a + 0.5) * r * 0.6} ${Math.cos(a) * r} ${Math.sin(a) * r}" stroke-width="4" stroke="#f0cd7a"/>`,
    );
  }
  out.push('<path d="M-90 0H90" transform="rotate(24)" stroke-width="7" stroke="#7a5520"/><circle r="7" fill="#4b3110"/></g>');
  return out.join('');
}

function brick(w, h, paw) {
  const out = [`<rect width="${w}" height="${h}" fill="#a9774d"/>`];
  for (let i = 0; i < 160; i++)
    out.push(
      `<circle cx="${between(0, w).toFixed(0)}" cy="${between(0, h).toFixed(0)}" r="${between(1, 7).toFixed(1)}" fill="${rnd() < 0.5 ? '#c99868' : '#7d5232'}" opacity=".16"/>`,
    );
  const print = (x, y, t) =>
    `<g transform="translate(${x} ${y}) rotate(${t}) scale(1.25)"><g fill="#4d2f1c"><ellipse cy="5" rx="10" ry="8"/><ellipse cx="-11" cy="-7" rx="4" ry="6"/><ellipse cx="-4" cy="-13" rx="4" ry="6.500"/><ellipse cx="5" cy="-13" rx="4" ry="6.500"/><ellipse cx="12" cy="-7" rx="4" ry="6"/></g><path d="M-10 9a10 8 0 0 0 20 0" fill="none" stroke="#d2a273" stroke-width="2"/></g>`;
  if (paw) out.push(print(70, 80, 78), print(180, 48, 94));
  return out.join('');
}
const kite = (w) =>
  `${paper(w, w, '#f2e8cf')}<circle cx="${w / 2}" cy="${w / 2}" r="46" fill="#b3271e"/><circle cx="${w / 2}" cy="${w / 2}" r="46" fill="none" stroke="#1f4a9c" stroke-width="7"/>${lines(18, 24, 64, 5, 14, '#46362a')}${lines(w - 84, w - 74, 64, 5, 14, '#46362a')}`;
function linen(w) {
  const out = [`<rect width="${w}" height="${w}" fill="#d8c8a4"/>`];
  for (let i = 0; i < w; i += 3)
    out.push(`<path d="M0 ${i}H${w}M${i} 0V${w}" stroke="#7d6a45" stroke-width="1" opacity="${between(0.08, 0.3).toFixed(2)}"/>`);
  return out.join('');
}

/** Ikat: the threads are dyed before weaving, so every upright edge is clean and every slanted one is feathered. */
function ikat(w, h, c) {
  const out = [`<rect width="${w}" height="${h}" fill="${c.field}"/>`],
    thread = 3,
    nx = 3,
    ny = 3,
    W = w / nx,
    H = h / ny;
  for (let x = 0; x < w; x += thread) {
    const slip = between(-4, 4),
      column = Math.floor(x / W),
      dx = Math.abs(((x + thread / 2) % W) / W - 0.5) * 2;
    for (let row = -1; row <= ny; row++) {
      const cy = (row + 0.5 + (column % 2) * 0.5) * H + slip;
      for (const [reach, tall, tone] of [
        [0.92, 0.47, c.light],
        [0.76, 0.39, c.a],
        [0.5, 0.26, c.light],
        [0.36, 0.18, c.b],
      ]) {
        const half = H * tall * (1 - dx / reach);
        if (half > 0)
          out.push(
            `<rect x="${x}" y="${(cy - half + between(-2, 2)).toFixed(1)}" width="${thread}" height="${(half * 2).toFixed(1)}" fill="${tone}"/>`,
          );
      }
    }
  }
  for (let i = 0; i <= nx; i++)
    out.push(
      `<path d="M${i * W} 0V${h}" stroke="${c.line}" stroke-width="7"/><path d="M${i * W} 0V${h}" stroke="${c.light}" stroke-width="2"/>`,
    );
  return out.join('') + weave(w, h);
}
const weave = (w, h) =>
  Array.from(
    { length: Math.floor(h / 2) },
    (_, y) => `<rect y="${y * 2}" width="${w}" height="1" fill="${y % 2 ? '#000' : '#fff'}" opacity="${between(0.03, 0.09).toFixed(3)}"/>`,
  ).join('');

/** Bands of coloured warp. widths and tones repeat across the cloth. */
function bands(w, h, pattern) {
  const out = [];
  for (let x = 0, i = 0; x < w; i++) {
    const [wide, tone] = pattern[i % pattern.length];
    out.push(`<rect x="${x}" width="${wide + 0.5}" height="${h}" fill="${tone}"/>`);
    x += wide;
  }
  return out.join('');
}
/** Flat-woven sacking: broad bands, and between them rows of small lozenges. */
function sacking(w, h) {
  const out = [
      bands(w, h, [
        [22, '#8e2f27'],
        [3, '#e2cf9c'],
        [15, '#25405c'],
        [3, '#e2cf9c'],
        [22, '#8e2f27'],
        [3, '#2d1c1a'],
        [20, '#d9b66a'],
        [3, '#2d1c1a'],
      ]),
    ],
    step = 91;
  for (let x = 78; x < w; x += step)
    for (let y = 7; y < h; y += 13) out.push(`<polygon points="${x},${y - 6} ${x + 7},${y} ${x},${y + 6} ${x - 7},${y}" fill="#8e2f27"/>`);
  for (let x = 32.5; x < w; x += step)
    for (let y = 7; y < h; y += 13) out.push(`<polygon points="${x},${y - 4} ${x + 5},${y} ${x},${y + 4} ${x - 5},${y}" fill="#d9b66a"/>`);
  return out.join('') + weave(w, h);
}
/** The skin of a netted melon, once round from left to right, stalk to blossom from top to bottom. */
function melon(w, h) {
  const out = [`<rect width="${w}" height="${h}" fill="#c9922c"/>`];
  for (let i = 0; i < 10; i++)
    out.push(`<rect x="${((i + 0.36) * w) / 10}" width="${w / 36}" height="${h}" fill="#7f7a2c" opacity=".55"/>`);
  const line = (x, y, dx, dy, n) => {
    let d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
    for (let i = 0; i < n; i++) d += `l${(dx + between(-4, 4)).toFixed(1)} ${(dy + between(-4, 4)).toFixed(1)}`;
    return `<path d="${d}" fill="none" stroke="#ecdfb4" stroke-width="${between(1.1, 2.4).toFixed(1)}" stroke-linejoin="round"/>`;
  };
  for (let x = -h; x < w + 10; x += 9) out.push(line(x, 0, 7, 9, 17), line(x + h, 0, -7, 9, 17));
  return out.join('');
}
/** Red leather with couched gold thread. The heel is left, the toe right. */
function slipper(w, h) {
  const gold = '#e2b64e',
    c = h / 2,
    x = w * 0.6;
  const petals = Array.from(
    { length: 8 },
    (_, i) =>
      `<path d="M0 0C9 -8 9 -22 0 -29C-9 -22 -9 -8 0 0Z" transform="rotate(${i * 45})" fill="${i % 2 ? '#1f4a5e' : 'none'}" stroke="${gold}" stroke-width="2.6"/>`,
  ).join('');
  const scroll = (s) =>
    `<path d="M${w * 0.42} ${c + s * 34}C${w * 0.58} ${c + s * 58} ${w * 0.74} ${c + s * 44} ${w * 0.86} ${c + s * 8}" fill="none" stroke="${gold}" stroke-width="2.6"/>`;
  return `<rect width="${w}" height="${h}" fill="#9c2a25"/>${scroll(1)}${scroll(-1)}<g transform="translate(${x} ${c})">${petals}<circle r="5" fill="${gold}"/></g><path d="M${x + 36} ${c}h26m-9 -7l9 7l-9 7" fill="none" stroke="${gold}" stroke-width="2.6"/>`;
}

const draw = {
  white: (w, h) => `<rect width="${w}" height="${h}" fill="#fff"/>`,
  carpetRed: (w, h) => carpet(w, h, { edge: '#2d1c1a', border: '#1f3156', light: '#dbbf8c', field: '#8e211c', a: '#1f3f6e', b: '#c07f2e' }),
  carpetBlue: (w, h) =>
    carpet(w, h, { edge: '#35201a', border: '#8a2a20', light: '#dcc899', field: '#1d3a5c', a: '#a5332a', b: '#3c6b5a' }),
  chess,
  euclid,
  poem,
  ledger,
  porcelain,
  astrolabe,
  kite,
  linen,
  sacking,
  melon,
  slipper,
  ikatBlue: (w, h) => ikat(w, h, { field: '#24506a', light: '#ead9ac', a: '#a8342a', b: '#d79a35', line: '#17303f' }),
  ikatRed: (w, h) => ikat(w, h, { field: '#8c2a24', light: '#ecdcb2', a: '#27506a', b: '#cf8f2f', line: '#4a1815' }),
  stripes: (w, h) =>
    bands(w, h, [
      [30, '#4b6a3b'],
      [4, '#e6d5a2'],
      [9, '#8e2f27'],
      [4, '#e6d5a2'],
      [30, '#4b6a3b'],
      [5, '#d2a043'],
    ]) + weave(w, h),
  bandsRust: (w, h) =>
    bands(w, h, [
      [13, '#8a3324'],
      [2, '#ead9b0'],
      [7, '#c98a35'],
      [2, '#ead9b0'],
      [13, '#8a3324'],
      [5, '#3a2a35'],
    ]) + weave(w, h),
  bandsDust: (w, h) =>
    bands(w, h, [
      [11, '#7d6a4c'],
      [3, '#b19a6d'],
      [4, '#5f4f38'],
      [3, '#b19a6d'],
    ]) + weave(w, h),
  bandsSlate: (w, h) =>
    bands(w, h, [
      [10, '#4d6470'],
      [2, '#d8c79a'],
      [6, '#7f98a0'],
      [2, '#d8c79a'],
      [10, '#4d6470'],
      [3, '#2f3f49'],
    ]) + weave(w, h),
  bandsMadder: (w, h) =>
    bands(w, h, [
      [16, '#7e2620'],
      [2, '#e8d8b0'],
      [6, '#b98540'],
      [2, '#e8d8b0'],
      [16, '#7e2620'],
      [6, '#24405a'],
    ]) + weave(w, h),
  brickPaw: (w, h) => brick(w, h, true),
  brick: (w, h) => brick(w, h, false),
};
const parts = Object.entries(RECTS).map(
  ([name, [x, y, w, h]]) => `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${draw[name](w, h)}</svg>`,
);
const root = new URL('../../', import.meta.url);
mkdirSync(new URL('public/models/', root), { recursive: true });
await sharp(
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE[0]}" height="${SIZE[1]}"><rect width="100%" height="100%" fill="#fff"/>${parts.join('')}</svg>`,
  ),
)
  .webp({ quality: 88 })
  .toFile(decodeURIComponent(new URL('public/models/finds-atlas.webp', root).pathname));
writeFileSync(new URL('tools/finds/atlas.json', root), JSON.stringify({ size: SIZE, rects: RECTS }));
console.log('atlas written');
