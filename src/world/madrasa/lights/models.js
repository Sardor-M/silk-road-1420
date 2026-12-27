import { Builder, Frame } from '../kit/builder.js';
import { reveal, slab, wall } from '../kit/walls.js';
import { muqarnasTier, ring, turned } from '../kit/turned.js';
import { archPath, box2 } from '../kit/arch.js';

/*
 * Lights of a Timurid court, about 1420: pierced brass lanterns on low marble stands,
 * bell-based candlesticks, enamelled glass oil lamps on chains, and little glazed lamps on ledges.
 * Each function draws one into a builder and returns where its flame sits.
 */

/** Bar of square metal between two points. */
function rod(b, material, p, q, r = 0.02) {
  const s = b.sheet(material),
    d = q.map((v, i) => v - p[i]),
    l = Math.hypot(...d),
    t = d.map((v) => v / l);
  const side = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const cross = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
  const unit = (v) => {
      const m = Math.hypot(...v);
      return v.map((x) => x / m);
    },
    u = unit(cross(t, side)),
    w = cross(t, u);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2,
      n = u.map((v, k) => v * Math.cos(a) + w[k] * Math.sin(a)),
      e = u.map((v, k) => -v * Math.sin(a) + w[k] * Math.cos(a));
    const at = (o, k) =>
      s.add(
        o.map((v, j) => v + (n[j] + e[j] * k) * r),
        n,
        k,
        0,
      );
    s.quad(at(p, -1), at(p, 1), at(q, 1), at(q, -1));
  }
}

/** A spot in the marble tile with no joint for 0.3 m to the left and right and 0.5 m up: each stand is one stone. */
const PLAIN = [1.1, 0.15];

/** Eight flat sides through a profile of [radius of the corners, height]. `tiles` = [columns, rows] of a pattern on each side. */
function octagon(b, material, x, z, profile, tiles) {
  const s = b.sheet(material),
    step = Math.PI / 4;
  for (let k = 1; k < profile.length; k++) {
    for (let i = 0; i < 8; i++) {
      const [r0, y0] = profile[k - 1],
        [r1, y1] = profile[k],
        l = Math.hypot(y1 - y0, r1 - r0),
        m = i * step,
        wide = 2 * r0 * Math.sin(step / 2);
      const n = [(Math.cos(m) * (y1 - y0)) / l, -(r1 - r0) / l, (Math.sin(m) * (y1 - y0)) / l],
        [columns, rows] = tiles ?? [wide, l],
        [u0, v0] = tiles ? [0, 0] : PLAIN;
      const put = (r, y, e, u, v) => s.add([x + r * Math.cos(m + e * step), y, z + r * Math.sin(m + e * step)], n, u0 + u, v0 + v);
      s.quad(put(r0, y0, -0.5, 0, 0), put(r0, y0, 0.5, columns, 0), put(r1, y1, 0.5, columns, rows), put(r1, y1, -0.5, 0, rows));
    }
  }
}

/** Eight-pointed star cut in facets that rise from the ground of a panel (n0) to its middle (n1). */
function carvedStar(b, material, f, y, r, n0, n1) {
  const s = b.sheet(material),
    tip = (i) => {
      const a = (i * Math.PI) / 8,
        q = i % 2 ? r * 0.765 : r;
      return [q * Math.sin(a), q * Math.cos(a)];
    };
  for (let i = 0; i < 16; i++) {
    const [ax, ay] = tip(i),
      [cx, cy] = tip(i + 1),
      h = n1 - n0,
      area = ay * cx - ax * cy;
    const slope = [(h * (ay - cy)) / area, (h * (cx - ax)) / area, 1],
      l = Math.hypot(...slope),
      n = f.dir(...slope.map((v) => v / l));
    s.tri(
      ...[
        [0, 0, n1],
        [ax, ay, n0],
        [cx, cy, n0],
      ].map(([u, v, w]) => s.add(f.at(u, y + v, w), n, PLAIN[0] + u, PLAIN[1] + 0.2 + v)),
    );
  }
}

/** Low octagonal marble stand: a sunk pointed panel with an eight-pointed star on each side, muqarnas under the top. */
export function marbleStand(b, x, y, z) {
  const lift = (p) => p.map(([r, h]) => [r, y + h]),
    R = 0.33,
    near = R * Math.cos(Math.PI / 8),
    half = R * Math.sin(Math.PI / 8);
  octagon(
    b,
    'marble',
    x,
    z,
    lift([
      [0.44, -0.08],
      [0.44, 0.09],
      [0.425, 0.105],
      [0.385, 0.105],
      [0.375, 0.135],
      [R, 0.16],
    ]),
  );
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      n = [Math.cos(a), 0, Math.sin(a)],
      f = new Frame([x + near * n[0], y, z + near * n[2]], n);
    const panel = archPath({ base: 0.2, half: half - 0.024, spring: 0.485, apex: 0.605, steps: 8 }),
      uv = (u, v) => [PLAIN[0] + u, v];
    wall(b, 'marble', f, box2(-half, 0.16, half, 0.64), [panel], { uv });
    reveal(b, 'marble', f, panel, 0, -0.022, { closed: true, ao1: 0.4, uv: (d, _, [u, v]) => uv(u + d, v + d) });
    wall(b, 'marble', f, panel, [], { n: -0.022, ao: 0.62, uv });
    carvedStar(b, 'marble', f, 0.365, 0.09, -0.022, 0.008);
  }
  muqarnasTier(b, 'marble', x, z, 0.295, 0.35, y + 0.63, y + 0.72, 16, false, { across: 6, up: 4, hollow: 0.008, plain: PLAIN });
  muqarnasTier(b, 'marble', x, z, 0.345, 0.41, y + 0.71, y + 0.805, 16, true, { across: 6, up: 4, hollow: 0.008, plain: PLAIN });
  octagon(
    b,
    'marble',
    x,
    z,
    lift([
      [0.38, 0.8],
      [0.445, 0.805],
      [0.455, 0.82],
      [0.455, 0.875],
      [0.435, 0.9],
      [0.01, 0.9],
    ]),
  );
  return y + 0.9;
}

/** Large standing lantern of pierced brass, 0.8 m tall, modelled once with its foot at the origin. Drawn many times. */
export function lanternModel() {
  const b = new Builder('lantern');
  octagon(b, 'brass', 0, 0, [
    [0.225, 0],
    [0.225, 0.022],
    [0.205, 0.032],
    [0.195, 0.05],
  ]);
  octagon(
    b,
    'engraved',
    0,
    0,
    [
      [0.195, 0.05],
      [0.193, 0.12],
    ],
    [2, 1],
  );
  octagon(b, 'brass', 0, 0, [
    [0.193, 0.12],
    [0.203, 0.124],
    [0.203, 0.134],
    [0.19, 0.138],
  ]);
  octagon(
    b,
    'pierced',
    0,
    0,
    [
      [0.19, 0.138],
      [0.182, 0.488],
    ],
    [2, 5],
  );
  octagon(b, 'brass', 0, 0, [
    [0.182, 0.488],
    [0.2, 0.494],
    [0.226, 0.51],
    [0.226, 0.524],
    [0.19, 0.534],
    [0.168, 0.536],
  ]);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4,
      c = Math.cos(a),
      s = Math.sin(a);
    rod(b, 'brass', [0.19 * c, 0.13, 0.19 * s], [0.183 * c, 0.495, 0.183 * s], 0.0065);
  }
  turned(
    b,
    'pierced',
    0,
    0,
    [
      [0.158, 0.534],
      [0.156, 0.582],
    ],
    { segments: 32, repeats: 20 },
  );
  turned(
    b,
    'brass',
    0,
    0,
    [
      [0.156, 0.582],
      [0.166, 0.586],
      [0.166, 0.594],
      [0.156, 0.598],
    ],
    { segments: 32, repeats: 1 },
  );
  // ribbed like the turquoise domes behind it
  turned(
    b,
    'brass',
    0,
    0,
    [
      [0.154, 0.598],
      [0.164, 0.615],
      [0.164, 0.635],
      [0.15, 0.662],
      [0.118, 0.69],
      [0.074, 0.712],
      [0.032, 0.728],
      [0.014, 0.736],
    ],
    { segments: 80, repeats: 1, lobes: 16, lobeDepth: 0.1 },
  );
  turned(
    b,
    'brass',
    0,
    0,
    [
      [0.012, 0.732],
      [0.02, 0.744],
      [0.02, 0.75],
      [0.008, 0.76],
      [0.014, 0.77],
      [0.006, 0.78],
      [0.001, 0.805],
    ],
    {
      segments: 12,
      repeats: 1,
    },
  );
  return b;
}

/** Bell-based brass candlestick (shamdan). The socket repeats the shape of the base. */
export function candlestick(b, x, y, z) {
  const lift = (p) => p.map(([r, h]) => [r, y + h]),
    o = { segments: 36, repeats: 1 };
  const band = (p, repeats) => turned(b, 'engraved', x, z, lift(p), { segments: 36, repeats });
  const metal = (p, segments = 36) => turned(b, 'brass', x, z, lift(p), { ...o, segments });
  metal([
    [0.36, 0],
    [0.385, 0.012],
    [0.385, 0.045],
    [0.365, 0.06],
    [0.352, 0.075],
  ]);
  band(
    [
      [0.352, 0.075],
      [0.32, 0.19],
      [0.297, 0.33],
    ],
    16,
  );
  metal([
    [0.297, 0.33],
    [0.302, 0.338],
    [0.302, 0.352],
    [0.29, 0.362],
    [0.284, 0.385],
    [0.296, 0.4],
    [0.296, 0.412],
    [0.27, 0.425],
  ]);
  band(
    [
      [0.27, 0.425],
      [0.12, 0.45],
    ],
    12,
  );
  metal(
    [
      [0.12, 0.45],
      [0.09, 0.458],
      [0.07, 0.48],
      [0.056, 0.52],
      [0.054, 0.6],
      [0.075, 0.625],
      [0.092, 0.655],
      [0.075, 0.685],
      [0.054, 0.71],
      [0.052, 0.8],
      [0.062, 0.835],
      [0.118, 0.85],
      [0.125, 0.86],
      [0.125, 0.875],
      [0.112, 0.885],
    ],
    24,
  );
  band(
    [
      [0.112, 0.885],
      [0.098, 1.0],
    ],
    8,
  );
  metal(
    [
      [0.098, 1.0],
      [0.104, 1.005],
      [0.104, 1.025],
      [0.092, 1.035],
      [0.112, 1.075],
      [0.115, 1.09],
      [0.1, 1.09],
      [0.05, 1.08],
    ],
    24,
  );
  turned(
    b,
    'wax',
    x,
    z,
    lift([
      [0.045, 1.07],
      [0.043, 1.31],
      [0.036, 1.325],
      [0.006, 1.318],
    ]),
    { segments: 14, repeats: 1 },
  );
  rod(b, 'iron', [x, y + 1.31, z], [x + 0.004, y + 1.345, z], 0.003);
  turned(
    b,
    'glass',
    x,
    z,
    lift([
      [0.088, 1.09],
      [0.096, 1.13],
      [0.112, 1.25],
      [0.108, 1.38],
      [0.078, 1.5],
      [0.07, 1.58],
      [0.08, 1.62],
    ]),
    {
      segments: 24,
      repeats: 5,
      ao: 0.12,
    },
  );
  return [x, y + 1.33, z];
}

/** Flared glass oil lamp with enamel, hung by three fine chains from (x, top, z). `y` is the oil level. */
export function glassLamp(b, x, y, z, top, k = 1) {
  const g = (p) => p.map(([r, h]) => [r * k, y + h * k]);
  turned(
    b,
    'glass',
    x,
    z,
    g([
      [0.035, -0.17],
      [0.05, -0.165],
      [0.028, -0.14],
      [0.05, -0.125],
      [0.094, -0.08],
      [0.108, -0.03],
      [0.096, 0.02],
      [0.062, 0.055],
      [0.066, 0.08],
      [0.09, 0.13],
      [0.118, 0.175],
    ]),
    { segments: 18, repeats: 6 },
  );
  turned(
    b,
    'brass',
    x,
    z,
    g([
      [0.117, 0.17],
      [0.122, 0.174],
      [0.121, 0.182],
      [0.115, 0.179],
    ]),
    { segments: 18, repeats: 1 },
  );
  const join = y + 0.52 * k;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * 2 * Math.PI + 0.5;
    rod(
      b,
      'brass',
      [x + 0.108 * k * Math.cos(a), y - 0.02 * k, z + 0.108 * k * Math.sin(a)],
      [x + 0.122 * k * Math.cos(a), y + 0.17 * k, z + 0.122 * k * Math.sin(a)],
      0.005,
    );
    rod(b, 'iron', [x + 0.122 * k * Math.cos(a), y + 0.17 * k, z + 0.122 * k * Math.sin(a)], [x, join, z], 0.006);
  }
  turned(
    b,
    'brass',
    x,
    z,
    [
      [0.004, join - 0.015],
      [0.03 * k, join],
      [0.036 * k, join + 0.03 * k],
      [0.02 * k, join + 0.055 * k],
      [0.005, join + 0.08 * k],
    ],
    { segments: 10, repeats: 1 },
  );
  if (top > join + 0.1) rod(b, 'iron', [x, join + 0.05, z], [x, top, z], 0.008);
  return [x, y - 0.01 * k, z];
}

/** Engraved brass ring with iron rims on dark chains, which stand out from the tiles, and glass oil lamps clear below it. */
export function lampRing(b, x, y, z, top, r, cups) {
  const fires = [],
    o = { segments: 48, repeats: 1 },
    crown = y + r * 1.35;
  turned(
    b,
    'engraved',
    x,
    z,
    [
      [r + 0.012, y - 0.05],
      [r + 0.012, y + 0.05],
    ],
    { segments: 48, repeats: Math.round(r * 90) },
  );
  turned(
    b,
    'brass',
    x,
    z,
    [
      [r - 0.012, y + 0.05],
      [r - 0.012, y - 0.05],
    ],
    o,
  );
  for (const h of [y - 0.05, y + 0.05]) {
    turned(
      b,
      'iron',
      x,
      z,
      [
        [r - 0.02, h - 0.014],
        [r + 0.026, h - 0.014],
        [r + 0.026, h + 0.014],
        [r - 0.02, h + 0.014],
      ],
      o,
    );
    ring(b, 'iron', x, z, r - 0.02, r + 0.026, h + (h > y ? 0.014 : -0.014), h > y, { segments: 48 });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    rod(b, 'iron', [x + r * Math.cos(a), y + 0.05, z + r * Math.sin(a)], [x + 0.07 * Math.cos(a), crown, z + 0.07 * Math.sin(a)], 0.013);
  }
  turned(
    b,
    'brass',
    x,
    z,
    [
      [0.02, crown - 0.05],
      [0.085, crown - 0.02],
      [0.09, crown + 0.01],
      [0.05, crown + 0.05],
      [0.06, crown + 0.09],
      [0.012, crown + 0.15],
    ],
    { segments: 16, repeats: 1 },
  );
  rod(b, 'iron', [x, crown + 0.1, z], [x, top, z], 0.016);
  for (let i = 0; i < cups; i++) {
    const a = ((i + 0.5) / cups) * 2 * Math.PI;
    fires.push(glassLamp(b, x + r * Math.cos(a), y - 0.5, z + r * Math.sin(a), 0, 0.92));
  }
  return fires;
}

/** Glazed clay oil lamp with a pinched spout, small enough for a palm, on its own stone ledge. */
export function ledgeLamp(b, f, u, v, n) {
  slab(b, 'marble', f, u - 0.15, v - 0.07, u + 0.15, v, n, n + 0.2, { bevel: 0.02 });
  const [x, y, z] = f.at(u, v, n + 0.095);
  turned(
    b,
    'turquoise_glaze',
    x,
    z,
    [
      [0.036, y],
      [0.036, y + 0.012],
      [0.028, y + 0.02],
      [0.056, y + 0.036],
      [0.063, y + 0.052],
      [0.05, y + 0.068],
      [0.02, y + 0.072],
      [0.016, y + 0.09],
      [0.022, y + 0.096],
      [0.004, y + 0.097],
    ],
    { segments: 14, repeats: 1 },
  );
  // spout toward the room, tapering to the wick
  const g = new Frame([x, y, z], f.n),
    s = b.sheet('turquoise_glaze'),
    rows = [
      [0.03, 0.045, 0.026],
      [0.07, 0.056, 0.019],
      [0.1, 0.068, 0.013],
    ].map(([d, h, r]) =>
      Array.from({ length: 7 }, (_, i) => {
        const a = (i / 6) * 2 * Math.PI;
        return s.add(g.at(r * Math.cos(a), h + r * Math.sin(a), d), g.dir(Math.cos(a), Math.sin(a), 0.2), i * 0.02, d);
      }),
    );
  for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) s.quad(rows[k][i], rows[k][i + 1], rows[k + 1][i + 1], rows[k + 1][i]);
  return g.at(0, 0.072, 0.098);
}
