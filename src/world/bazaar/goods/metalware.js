import { curve, isFine, lathe, tube } from '../kit/shapes.js';

/** Copper, brass, dark copper and tinned copper, beaten and polished. */
const SHEET = [
  { layer: 'hammered', tint: 0xf09a6c, metal: 1 },
  { layer: 'hammered', tint: 0xf0c468, metal: 1 },
  { layer: 'hammered', tint: 0xc87a50, metal: 1, rough: 1.3 },
  { layer: 'hammered', tint: 0xd8d0c0, metal: 1 },
];
export const BRASS = SHEET[1];
const pickSheet = (k) => k.rnd.pick(SHEET);

/** Rows of the engraved picture, from its lower edge; each is 4 cm high. */
const FRIEZE = { braid: 0, scroll: 1, stars: 2, petals: 3 },
  ROW = 0.04;

const HALF_ROUND = 28;

/**
 * Engraved band laid round a vessel between two heights. `at(y)` gives the radius of the vessel there. The band's
 * own height is stretched over the drawing, so narrow bands stay whole.
 */
function band(m, at, y0, y1, frieze, style, scale = 1) {
  if (!isFine()) return;
  const steps = 4,
    lift = 0.0012 / scale;
  const profile = Array.from({ length: steps + 1 }, (_, i) => {
    const y = y0 + ((y1 - y0) * i) / steps;
    return [at(y) + lift, y];
  });
  const g = lathe(profile, HALF_ROUND),
    round = Math.PI * 2 * Math.max(...profile.map(([r]) => r)) * scale;
  const repeat = Math.max(1, Math.round((round * ROW) / ((y1 - y0) * scale) / 0.16)) * 0.16;
  for (let i = 0; i < g.uv.length; i += 2) {
    const along = (i / 2) % (HALF_ROUND + 1),
      up = Math.floor(i / 2 / (HALF_ROUND + 1)) / steps;
    g.uv[i] = (along / HALF_ROUND) * repeat;
    g.uv[i + 1] = (FRIEZE[frieze] + 0.02 + up * 0.96) * ROW;
  }
  m.detail(g, { ...style, layer: 'engraved' });
}

/** Radius of a profile at a height, taking the outermost point. */
const radiusOf = (profile) => (y) => {
  let r = 0;
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1],
      [r1, y1] = profile[i];
    if ((y - y0) * (y - y1) <= 0 && y0 !== y1) r = Math.max(r, r0 + ((r1 - r0) * (y - y0)) / (y1 - y0));
  }
  return r;
};

const EWER = {
  foot: [
    [0, 0],
    [0.205, 0],
    [0.218, 0.012],
    [0.21, 0.03],
    [0.15, 0.06],
    [0.118, 0.085],
  ],
  body: [
    [0.118, 0.085],
    [0.17, 0.125],
    [0.262, 0.22],
    [0.3, 0.34],
    [0.275, 0.46],
    [0.19, 0.57],
    [0.112, 0.66],
    [0.088, 0.75],
    [0.092, 0.81],
    [0.125, 0.87],
  ],
  lid: [
    [0.125, 0.87],
    [0.136, 0.878],
    [0.136, 0.89],
    [0.12, 0.898],
    [0.105, 0.925],
    [0.06, 0.965],
    [0.022, 0.985],
    [0.018, 1],
    [0.034, 1.022],
    [0.026, 1.045],
    [0, 1.06],
  ],
};

/** Water jug with a long spout. The body is drawn 1 m high and scaled to `h`. */
export function ewer(k, x, y, z, { h = 0.36, style, turn } = {}) {
  style ||= pickSheet(k);
  const m = k.within(x, y, z, turn ?? k.rnd.next() * 6.3, h);
  const body = curve(EWER.body, 3),
    at = radiusOf(body);
  m.detail(lathe([...curve(EWER.foot, 2), ...body.slice(1), ...curve(EWER.lid, 2).slice(1)], HALF_ROUND), style);
  band(m, at, 0.3, 0.42, SHEET.indexOf(style) % 2 ? 'scroll' : 'stars', style, h);
  band(m, at, 0.47, 0.54, 'petals', style, h);
  band(m, at, 0.72, 0.785, 'braid', style, h);

  const spout = curve(
    [
      [0, 0.3, 0.27],
      [0, 0.37, 0.37],
      [0, 0.52, 0.44],
      [0, 0.68, 0.485],
      [0, 0.8, 0.54],
      [0, 0.85, 0.6],
    ],
    3,
  );
  m.detail(
    tube(spout, (t) => 0.05 - 0.032 * t ** 0.7 + 0.008 * t ** 8, 12),
    style,
  );
  const handle = curve(
    [
      [0, 0.85, -0.11],
      [0, 0.93, -0.2],
      [0, 0.9, -0.36],
      [0, 0.72, -0.44],
      [0, 0.52, -0.41],
      [0, 0.38, -0.285],
    ],
    3,
  );
  m.detail(
    tube(handle, (t) => 0.019 + 0.007 * Math.abs(2 * t - 1) ** 3, 9),
    style,
  );
}

/** Flat dish with a raised rim: a star of petals in the middle and a scroll round the edge. */
export function tray(k, x, y, z, { r = 0.24, lean = 0, turn = 0, style } = {}) {
  style ||= pickSheet(k);
  const profile = [
    [0, 0.004],
    [r * 0.7, 0],
    [r * 0.9, 0.008],
    [r, 0.03],
    [r * 1.005, 0.034],
    [r * 0.985, 0.036],
    [r * 0.89, 0.014],
    [r * 0.72, 0.008],
    [r * 0.4, 0.008],
    [r * 0.34, 0.012],
    [r * 0.3, 0.016],
    [0, 0.015],
  ];
  const m = k.within(x, y, z, [lean, turn, 0]);
  m.detail(lathe(profile, HALF_ROUND + 4), style);
  flatBand(m, r * 0.44, r * 0.68, 0.0095, 'scroll', style);
  flatBand(m, r * 0.08, r * 0.29, 0.0175, 'petals', style);
}

/** An engraved ring lying on a dish. */
function flatBand(m, r0, r1, y, frieze, style) {
  if (!isFine()) return;
  const n = HALF_ROUND + 4,
    g = lathe(
      [
        [r1, y],
        [r0, y],
      ],
      n,
    );
  const repeat = Math.max(1, Math.round((Math.PI * (r0 + r1) * ROW) / (r1 - r0) / 0.16)) * 0.16;
  for (let i = 0; i < g.uv.length; i += 2) {
    const q = i / 2;
    g.uv[i] = ((q % (n + 1)) / n) * repeat;
    g.uv[i + 1] = (FRIEZE[frieze] + (q > n ? 0.02 : 0.98)) * ROW;
  }
  m.detail(g, { ...style, layer: 'engraved' });
}

export function cauldron(k, x, y, z, { r = 0.26, style, h = 0.7 } = {}) {
  style ||= pickSheet(k);
  const outside = curve(
    [
      [r * 0.42, 0.002],
      [r * 0.6, r * 0.07],
      [r * 0.86, h * r * 0.4],
      [r * 0.99, r * h * 0.8],
      [r * 0.97, r * h * 1.05],
    ],
    4,
  );
  const lip = [
    [r * 1.0, r * h * 1.1],
    [r * 1.09, r * h * 1.15],
    [r * 1.105, r * h * 1.19],
    [r * 1.09, r * h * 1.22],
    [r * 0.99, r * h * 1.17],
  ];
  const inside = curve(
    [
      [r * 0.94, r * h * 1.08],
      [r * 0.95, r * h * 0.8],
      [r * 0.82, r * h * 0.44],
      [r * 0.56, r * 0.13],
      [r * 0.3, r * 0.06],
      [0, r * 0.05],
    ],
    3,
  );
  const m = k.within(x, y, z);
  m.detail(lathe([[0, 0], ...outside, ...lip, ...inside], HALF_ROUND + 4), style);
  if (r * h > 0.09) band(m, radiusOf(outside), r * h * 0.68, r * h * 0.95, 'stars', style);
}

const CANDLESTICK = [
  [0.42, 0],
  [0.425, 0.02],
  [0.41, 0.045],
  [0.35, 0.16],
  [0.31, 0.3],
  [0.335, 0.325],
  [0.335, 0.345],
  [0.25, 0.37],
  [0.12, 0.4],
  [0.085, 0.47],
  [0.088, 0.53],
  [0.125, 0.59],
  [0.095, 0.65],
  [0.075, 0.74],
  [0.095, 0.82],
  [0.13, 0.86],
  [0.132, 0.99],
  [0.12, 1],
  [0.1, 0.99],
  [0, 0.95],
];

export function candleStand(k, x, y, z, { h = 0.3, style } = {}) {
  style ||= pickSheet(k);
  const m = k.within(x, y, z, 0, h),
    profile = curve(CANDLESTICK, 2);
  m.detail(lathe([[0, 0], ...profile], HALF_ROUND), style);
  band(m, radiusOf(profile), 0.07, 0.25, 'scroll', style, h);
  band(m, radiusOf(profile), 0.875, 0.965, 'braid', style, h);
}
