/** Patterns that are easier to draw as vectors than to compute: returned as SVG text, 1024 px square. */
const P = 1024;
const svg = (body, bg = '#fff') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${P}" height="${P}" viewBox="0 0 ${P} ${P}"><rect width="${P}"
    height="${P}" fill="${bg}"/>${body}</svg>`;
const rot = (n, f) => Array.from({ length: n }, (_, i) => f(i, (i / n) * 360)).join('');

/** Blue-and-white ware. u runs around the pot, v from foot (bottom) to rim (top). */
export function porcelain() {
  const blue = '#1b3f9a',
    deep = '#122a78',
    pale = '#6d8fd0';
  let s = '';
  const line = (y, w = 6, c = blue) => {
    s += `<rect x="0" y="${y}" width="${P}" height="${w}" fill="${c}"/>`;
  };
  // rim: key fret
  line(18, 9);
  line(108, 7);
  for (let i = 0; i < 16; i++) {
    const x = i * 64;
    s += `<path d="M${x + 6} 94V40h46v40h-28v-20h12" fill="none" stroke="${blue}" stroke-width="7"/>`;
  }
  // clouds
  for (let i = 0; i < 8; i++) {
    const x = i * 128 + 64;
    s += `<path d="M${x - 44} 176c0-26 30-26 32-6 6-30 42-26 38 4 20-10 34 14 12 24-30 12-66 8-82-22z" fill="${pale}"
      stroke="${blue}" stroke-width="6"/>`;
  }
  line(222, 6);
  line(234, 12, deep);
  // main field: lotus scroll
  for (let i = 0; i < 4; i++) {
    const x = i * 256;
    s += `<path d="M${x} 480C${x + 50} 300 ${x + 206} 300 ${x + 256} 480" fill="none" stroke="${blue}" stroke-width="11"/>
      <path d="M${x} 480C${x + 50} 660 ${x + 206} 660 ${x + 256} 480" fill="none" stroke="${blue}" stroke-width="11"/>`;
    const cx = x + 128,
      cy = 480;
    s += rot(
      9,
      (_, a) =>
        `<path d="M${cx} ${cy}c-26-34-18-70 0-92 18 22 26 58 0 92z" fill="${a % 80 ? pale : '#9db4e2'}"
          stroke="${deep}" stroke-width="6" transform="rotate(${a} ${cx} ${cy})"/>`,
    );
    s += `<circle cx="${cx}" cy="${cy}" r="26" fill="${deep}"/><circle cx="${cx}" cy="${cy}" r="11" fill="#dfe8f8"/>`;
    for (const [lx, ly, a] of [
      [0, 480, 0],
      [46, 330, 50],
      [210, 330, 130],
      [46, 630, -50],
      [210, 630, -130],
      [0, 380, 90],
      [0, 580, -90],
    ]) {
      const px = (x + lx + P) % P;
      for (const o of [0, P])
        s += `<path d="M0 0c14-30 52-34 74-8-24 26-58 30-74 8z" fill="${blue}" transform="translate(${px + o} ${ly}) rotate(${a})"/>`;
    }
  }
  line(724, 12, deep);
  line(744, 6);
  // lotus petals round the foot
  for (let i = 0; i < 12; i++) {
    const x = i * (P / 12),
      w = P / 12;
    s += `<path d="M${x + 5} 936V840q0-56 ${w / 2 - 5}-74 ${w / 2 - 5} 18 ${w / 2 - 5} 74v96z" fill="#e8eefb"
      stroke="${blue}" stroke-width="8"/>
      <path d="M${x + 22} 926v-76q0-34 ${w / 2 - 22}-48 ${w / 2 - 22} 14 ${w / 2 - 22} 48v76z" fill="${pale}"/>
      <circle cx="${x + w / 2}" cy="${880}" r="12" fill="${deep}"/>`;
  }
  line(946, 9);
  line(970, 6);
  return svg(s, '#eef2f4');
}

/** Relief of a carved door or beam: interlaced stars filled with leaves. White is high. */
export function carved() {
  let s = '';
  const star = (cx, cy, r) => {
    const pts = (k, off = 0) =>
      Array.from({ length: 16 }, (_, i) => {
        const q = i % 2 ? r * k * 0.72 : r * k,
          a = (i / 16) * Math.PI * 2 + off;
        return `${cx + Math.cos(a) * q},${cy + Math.sin(a) * q}`;
      }).join(' ');
    let o = `<polygon points="${pts(1)}" fill="#4d4d4d" stroke="#f4f4f4" stroke-width="22"/><polygon points="${pts(0.66)}"
      fill="#8a8a8a" stroke="#dcdcdc" stroke-width="9"/>`;
    o += rot(
      8,
      (_, a) =>
        `<path d="M${cx} ${cy}c-20-30-16-62 0-84 16 22 20 54 0 84z" fill="#d6d6d6" stroke="#333" stroke-width="6"
          transform="rotate(${a} ${cx} ${cy})"/>`,
    );
    return o + `<circle cx="${cx}" cy="${cy}" r="22" fill="#fff" stroke="#333" stroke-width="6"/>`;
  };
  const leaf = (cx, cy, a) =>
    `<g transform="translate(${cx} ${cy}) rotate(${a})"><path d="M0 0c40-60 120-40 130 30-60-10-90 30-130-30z"
      fill="#bdbdbd" stroke="#2c2c2c" stroke-width="7"/><path d="M0 0c-10 60 40 110 100 92-20-50-60-46-100-92z"
      fill="#a6a6a6" stroke="#2c2c2c" stroke-width="7"/><path d="M8 6c40 14 70 14 110 18" stroke="#444" stroke-width="5"
      fill="none"/></g>`;
  for (const o of [
    [0, 0],
    [P, 0],
    [0, P],
    [P, P],
    [P / 2, P / 2],
  ])
    s += star(o[0], o[1], 235);
  for (const [cx, cy] of [
    [P / 2, 0],
    [P / 2, P],
    [0, P / 2],
    [P, P / 2],
  ])
    for (const a of [45, 135, 225, 315]) s += leaf(cx, cy, a - 20);
  for (const [cx, cy] of [
    [P / 2, 0],
    [P / 2, P],
    [0, P / 2],
    [P, P / 2],
  ])
    s += `<path d="M${cx - 120} ${cy}L${cx} ${cy - 120} ${cx + 120} ${cy} ${cx} ${cy + 120}z" fill="none"
      stroke="#f0f0f0" stroke-width="18"/><circle cx="${cx}" cy="${cy}" r="34" fill="#eee" stroke="#333" stroke-width="8"/>`;
  for (const cx of [256, 768])
    for (const cy of [256, 768]) {
      // leafy rosettes in the gaps between the stars
      s += `<circle cx="${cx}" cy="${cy}" r="104" fill="#5a5a5a" stroke="#e6e6e6" stroke-width="14"/>`;
      s += rot(
        6,
        (_, a) =>
          `<path d="M${cx} ${cy - 14}c-34-20-38-58 0-82 38 24 34 62 0 82z" fill="#cfcfcf" stroke="#2c2c2c"
            stroke-width="6" transform="rotate(${a} ${cx} ${cy})"/>`,
      );
      s += rot(
        4,
        (_, a) =>
          `<g transform="rotate(${a + 45} ${cx} ${cy})">
            <path d="M${cx} ${cy - 112}c-60-26-66-70-20-92 4 30 34 30 40 0 46 22 40 66-20 92z" fill="#bbb"
            stroke="#2c2c2c" stroke-width="7"/></g>`,
      );
      s += `<circle cx="${cx}" cy="${cy}" r="16" fill="#fff"/>`;
    }
  return svg(s, '#262626');
}

/** Stamped round bread: puffed rim, pricked centre. White is high. */
export function bread() {
  let s = `<defs><radialGradient id="g"><stop offset="0" stop-color="#555"/><stop offset=".56" stop-color="#6a6a6a"/>
    <stop offset=".68" stop-color="#c8c8c8"/><stop offset=".84" stop-color="#fff"/><stop offset="1" stop-color="#8a8a8a"/>
    </radialGradient></defs><circle cx="512" cy="512" r="512" fill="url(#g)"/>`;
  for (const [r, n, q] of [
    [60, 6, 15],
    [130, 12, 14],
    [205, 18, 14],
    [275, 26, 13],
  ])
    s += rot(n, (_, a) => `<circle cx="512" cy="${512 - r}" r="${q}" fill="#111" transform="rotate(${a} 512 512)"/>`);
  s += rot(
    8,
    (_, a) =>
      `<path d="M512 480q-30-70 0-150 30 80 0 150z" fill="none" stroke="#2a2a2a" stroke-width="10" transform="rotate(${a} 512 512)"/>`,
  );
  s += rot(
    24,
    (_, a) => `<path d="M512 150v-70" stroke="#777" stroke-width="16" stroke-linecap="round" transform="rotate(${a} 512 512)"/>`,
  );
  return svg(s, '#777');
}

/** Wooden window lattice. White is wood, black is the hole behind it. */
export function lattice() {
  let s = '';
  const n = 4,
    c = P / n;
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const x = i * c,
        y = j * c,
        r = c * 0.36;
      const pts = Array.from({ length: 16 }, (_, k) => {
        const q = k % 2 ? r * 0.74 : r,
          a = (k / 16) * Math.PI * 2 + Math.PI / 8;
        return `${x + Math.cos(a) * q},${y + Math.sin(a) * q}`;
      }).join(' ');
      s += `<path d="M${x - c / 2} ${y}H${x + c / 2}M${x} ${y - c / 2}V${y + c / 2}
          M${x - c / 2} ${y - c / 2}L${x + c / 2} ${y + c / 2}M${x + c / 2} ${y - c / 2}L${x - c / 2} ${y + c / 2}" stroke="#d2d2d2" stroke-width="20"/><polygon points="${pts}" fill="#000" stroke="#fff" stroke-width="24"/><path d="M${x - r} ${y}H${x + r}M${x} ${y - r}V${y + r}" stroke="#bbb" stroke-width="13"/>`;
    }
  return svg(s, '#000');
}

/** Small flowers in a staggered repeat. Returns ink on white; the colours are chosen later. */
export function brocade() {
  let s = '';
  for (let j = 0; j <= 6; j++)
    for (let i = 0; i <= 6; i++) {
      const x = i * (P / 6),
        y = j * (P / 6),
        odd = (i + j) & 1;
      s += odd
        ? rot(6, (_, a) => `<ellipse cx="${x}" cy="${y - 30}" rx="15" ry="25" fill="#000" transform="rotate(${a} ${x} ${y})"/>`) +
          `<circle cx="${x}" cy="${y}" r="12" fill="#fff"/>`
        : `<path d="M${x} ${y - 52}q34 30 0 104q-34-74 0-104z" fill="#555"/>
          <path d="M${x} ${y + 34}q36 0 48-34M${x} ${y + 34}q-36 0-48-34" stroke="#555" stroke-width="10" fill="none"/>`;
    }
  return svg(s);
}

/**
 * Four engraved borders under each other in the upper half, metal white and the cut ground black; every one repeats
 * along x. They are drawn upside down, because height on a vessel runs against y.
 */
export function friezes() {
  const H = 128,
    line = (d, w) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round"/>`,
    cut = (d, w) => `<path d="${d}" fill="none" stroke="#000" stroke-width="${w}"/>`;
  const every = (step, draw) => Array.from({ length: P / step }, (_, i) => draw(i * step, i)).join('');
  const leaf = (x, y, turn, size) =>
    `<path transform="translate(${x} ${y}) rotate(${turn}) scale(${size})" d="M0 0C10 -8 12 -22 0 -34C-12 -22 -10 -8 0 0z" fill="#fff"/>`;
  const wave = (shift) =>
    every(
      128,
      (x) =>
        `M${x} ${64 + shift}C${x + 32} ${64 - shift} ${x + 32} ${64 - shift} ${x + 64} ${64 - shift}` +
        `S${x + 96} ${64 + shift} ${x + 128} ${64 + shift}`,
    );

  const braid =
    line(wave(26), 17) +
    cut(wave(26), 3) +
    line(wave(-26), 17) +
    cut(wave(-26), 3) +
    every(64, (x) => `<circle cx="${x + 32}" cy="64" r="6" fill="#fff"/>`);
  const scroll =
    line(wave(24), 6) +
    every(128, (x) =>
      [
        line(`M${x + 6} 88C${x + 34} 96 ${x + 52} 74 ${x + 36} 60S${x + 10} 62 ${x + 20} 74`, 5),
        line(`M${x + 70} 40C${x + 98} 32 ${x + 116} 54 ${x + 100} 68S${x + 74} 66 ${x + 84} 54`, 5),
        leaf(x + 30, 72, 20, 0.62),
        leaf(x + 94, 56, 200, 0.62),
        leaf(x + 56, 44, -60, 0.7),
        leaf(x + 120, 84, 120, 0.7),
        leaf(x + 50, 96, 100, 0.55),
        leaf(x + 114, 32, -80, 0.55),
      ].join(''),
    );
  const star = (x, r) =>
    Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2,
        q = i % 2 ? r * 0.62 : r;
      return `${(x + Math.cos(a) * q).toFixed(1)},${(64 + Math.sin(a) * q).toFixed(1)}`;
    }).join(' ');
  const stars = every(
    128,
    (x) =>
      `<polygon points="${star(x + 64, 40)}" fill="#fff"/><polygon points="${star(x + 64, 27)}" fill="#000"/>` +
      `<circle cx="${x + 64}" cy="64" r="11" fill="#fff"/>${rot(8, (_, a) => `<g transform="rotate(${a} ${x + 64} 64)">${leaf(x + 64, 50, 0, 0.3)}</g>`)}` +
      [x, x + 128].map((c) => line(`M${c} 34v60M${c - 16} 48l32 32M${c + 16} 48l-32 32M${c - 24} 64h48`, 5)).join(''),
  );
  const petals = every(
    64,
    (x) =>
      `<path d="M${x + 4} 18C${x + 4} 74 ${x + 20} 92 ${x + 32} 112C${x + 44} 92 ${x + 60} 74 ${x + 60} 18z" fill="#fff"/>` +
      `<path d="M${x + 14} 24C${x + 14} 66 ${x + 24} 78 ${x + 32} 92C${x + 40} 78 ${x + 50} 66 ${x + 50} 24z" fill="#000"/>` +
      leaf(x + 32, 28, 180, 1.3) +
      `<circle cx="${x}" cy="104" r="5" fill="#fff"/><circle cx="${x + 64}" cy="104" r="5" fill="#fff"/>`,
  );

  const rows = [braid, scroll, stars, petals].map(
    (body, i) => `<svg y="${i * H}" width="${P}" height="${H}" viewBox="0 0 ${P} ${H}">${body}
    <rect width="${P}" height="8" fill="#fff"/><rect y="11" width="${P}" height="3" fill="#fff"/>
    <rect y="${H - 8}" width="${P}" height="8" fill="#fff"/><rect y="${H - 14}" width="${P}" height="3" fill="#fff"/></svg>`,
  );
  return svg(rows.join(''), '#000');
}
