/** Small helpers that write SVG as a painter would: flat colour, a thin dark outline, never a perfectly straight line. */
export const INK = '#3a2430';
export const C = {
  ground: '#e7c39c',
  groundLight: '#efd3b2',
  steppe: '#d9c077',
  green: '#7f9f6a',
  leaf: '#4c7550',
  lapis: '#1f4693',
  deep: '#152d66',
  turquoise: '#3f9fa0',
  gold: '#d8a23c',
  white: '#f6efe0',
  brick: '#cf9258',
  mud: '#dcae78',
  shade: '#a9693f',
  red: '#b4412f',
  rose: '#d98f83',
  lilac: '#a88dba',
  violet: '#7f6a9f',
  mint: '#9cc4ad',
  night: '#16244f',
};

let seed = 1420;
export const reseed = (n) => {
  seed = n;
};
export const rnd = (a = 0, b = 1) => {
  seed = (seed * 16807) % 2147483647;
  return a + (seed / 2147483647) * (b - a);
};
const n = (v) => Math.round(v * 10) / 10;

export const shape = (d, fill, { line = 1.6, stroke = INK, more = '' } = {}) =>
  `<path d="${d}" fill="${fill}"${
    line ? ` stroke="${stroke}" stroke-width="${line}"` : ''
  } stroke-linejoin="round" stroke-linecap="round" ${more}/>`;
export const stroke = (d, color = INK, width = 1.6, more = '') => shape(d, 'none', { line: width, stroke: color, more });
export const poly = (points) => `M${points.map(([x, y]) => `${n(x + rnd(-0.6, 0.6))} ${n(y + rnd(-0.6, 0.6))}`).join('L')}Z`;
export const box = (x, y, w, h) =>
  poly([
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ]);
export const dot = (x, y, r, fill, line = 0) =>
  `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${fill}"${line ? ` stroke="${INK}" stroke-width="${line}"` : ''}/>`;
/** Four-centred arch standing on y, w wide and h high. */
export const arch = (x, y, w, h) => {
  const r = w / 2,
    s = y - h * 0.58;
  return `M${x - r} ${y}V${s}C${x - r} ${s - h * 0.22} ${x - r * 0.45} ${y - h * 0.93} ${x} ${y - h}C${x + r * 0.45} ${
    y - h * 0.93
  } ${x + r} ${s - h * 0.22} ${x + r} ${s}V${y}Z`;
};
export const dome = (x, y, w, h) => {
  const r = w / 2;
  return `M${x - r} ${y}C${x - r * 1.14} ${y - h * 0.45} ${x - r * 0.62} ${y - h * 0.86} ${x} ${y - h}C${x + r * 0.62} ${
    y - h * 0.86
  } ${x + r * 1.14} ${y - h * 0.45} ${x + r} ${y}Z`;
};
export const at = (x, y, body, scale = 1) => `<g transform="translate(${x} ${y})${scale === 1 ? '' : ` scale(${scale})`}">${body}</g>`;

/**
 * A part that lives: it sways, bobs, twinkles and so on, as scenes.css says for each kind. `from` is the point it turns about,
 * `delay` and `time` are seconds, and `by` is how far it goes.
 */
export const live = (kind, body, { from = [0, 0], delay = 0, time, by } = {}) => {
  const style = [
    `transform-origin:${n(from[0])}px ${n(from[1])}px`,
    delay && `animation-delay:${-delay}s`,
    time && `animation-duration:${time}s`,
    by !== undefined && `--by:${by}`,
  ];
  return `<g class="live ${kind}" style="${style.filter(Boolean).join(';')}">${body}</g>`;
};
/** Several copies of a drawing: draw(value, index) for each value. */
export const each = (values, draw) => values.map(draw).join('');
export const steps = (count, from, to) => Array.from({ length: count }, (_, i) => from + ((to - from) * i) / Math.max(1, count - 1));

/** Smooth line through points (Catmull-Rom). */
export function through(p) {
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i],
      b = p[i],
      c = p[i + 1],
      e = p[i + 2] || c;
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(
      c[1] - (e[1] - b[1]) / 6,
    )} ${c[0]} ${c[1]}`;
  }
  return d;
}
