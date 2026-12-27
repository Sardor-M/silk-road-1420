import * as THREE from 'three/webgpu';
import { rng } from '../../../world/bazaar/kit/random.js';
import { CANALS, FARMS, TRACKS } from './countryside.js';
import { DUST, STEPPE } from './soils.js';
import { LANDMARKS, OPEN, WALL_LINE } from './townplan.js';

/**
 * The land seen from above, painted once from the plans of the town and the country: a small sharp map
 * round the town and a wide one for the distance. `middle` and `size` are metres.
 */
const MAPS = [
  { middle: [120, 10], size: 1000, pixels: [1024, 2048, 2048], fine: true },
  { middle: [60, 20], size: 3800, pixels: [1024, 1024, 2048], fine: false },
];
const BANK = [0.1, 0.12, 0.045],
  WATER = [0.095, 0.118, 0.088],
  TRACK = [0.36, 0.27, 0.17],
  GRASS = [0.16, 0.165, 0.07],
  LEAF = [0.055, 0.085, 0.026],
  SHADE = [0.05, 0.05, 0.03];

const encoded = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
/** A colour in linear light as the canvas wants it. */
const css = (linear, alpha = 1) => `rgba(${linear.map((v) => Math.round(255 * encoded(Math.min(1, Math.max(0, v))))).join(',')},${alpha})`;

function shape(c, points) {
  c.beginPath();
  points.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z)));
}
function line(c, points, width, colour) {
  shape(c, points);
  Object.assign(c, { strokeStyle: colour, lineWidth: width, lineCap: 'round', lineJoin: 'round' });
  c.stroke();
}
function area(c, points, colour) {
  shape(c, points);
  c.closePath();
  c.fillStyle = colour;
  c.fill();
}
const between = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function paintField(c, { corners, colour, rows, hedge }, fine) {
  area(c, corners, css(colour));
  const [a, b, d, e] = corners;
  if (fine && rows)
    for (let i = 1, n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.2)); i < n; i++)
      line(
        c,
        [between(a, b, i / n), between(e, d, i / n)],
        0.8,
        css(
          colour.map((v) => v * 0.6),
          rows * 5,
        ),
      );
  line(c, [a, e], hedge ? 1.8 : 0.8, css(hedge ? BANK : GRASS, hedge ? 0.85 : 0.6));
  if (hedge) line(c, [e, d], 1.3, css(BANK, 0.6));
}

function paintGarden(c, { x, z, w, d, heading, kind }, r) {
  c.save();
  c.translate(x, z);
  c.rotate(-heading);
  const box = [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [w / 2, d / 2],
    [-w / 2, d / 2],
  ];
  area(c, box, css(kind === 'orchard' ? GRASS : [0.22, 0.17, 0.1]));
  if (kind !== 'orchard')
    for (let i = -w / 2 + 1.6; i < w / 2 - 1; i += kind === 'vines' ? 2.8 : 1.9)
      line(
        c,
        [
          [i, -d / 2 + 1.4],
          [i, d / 2 - 1.4],
        ],
        kind === 'vines' ? 1.5 : 1.2,
        css(kind === 'vines' ? [0.1, 0.13, 0.042] : r.pick([BANK, GRASS, [0.14, 0.17, 0.06], [0.25, 0.2, 0.09]])),
      );
  line(c, [...box, box[0]], 1.1, css([0.4, 0.3, 0.19]));
  c.restore();
}

/** Every tree with its shade, so that rows and orchards stay thick from far off. */
function paintTrees(c, trees) {
  for (const { x, z, kind, height } of trees) {
    const wide = height * (kind === 'poplar' ? 0.2 : 0.62);
    line(
      c,
      [
        [x, z],
        [x + height * 0.3, z - height * 0.36],
      ],
      wide,
      css(SHADE, 0.4),
    );
  }
  for (const { x, z, kind, height } of trees) {
    const wide = height * (kind === 'poplar' ? 0.2 : 0.62);
    line(
      c,
      [
        [x, z],
        [x + 0.1, z],
      ],
      wide,
      css(LEAF, 0.85),
    );
  }
}

function paint({ middle: [mx, mz], size, pixels, fine }, { town, country }, detail) {
  const canvas = document.createElement('canvas'),
    c = canvas.getContext('2d'),
    n = pixels[detail],
    r = rng('country map');
  canvas.width = canvas.height = n;
  c.fillStyle = css(STEPPE);
  c.fillRect(0, 0, n, n);
  c.setTransform(n / size, 0, 0, n / size, n / 2 - (mx * n) / size, n / 2 - (mz * n) / size);
  // wet meadows first: a green breath along all water, fading into the steppe
  for (const [width, alpha] of [
    [330, 0.16],
    [240, 0.2],
    [150, 0.3],
  ])
    for (const { points, half } of CANALS) line(c, points, width * (half > 2 ? 1 : 0.5), css([0.23, 0.205, 0.095], alpha));
  for (const strip of country.strips) paintField(c, strip, fine);
  for (const { points, half } of CANALS) {
    line(c, points, half * 2 + 6, css(BANK, 0.8));
    line(c, points, half * 2, css(WATER));
  }
  // trodden ground round the town and between its houses
  for (const [width, alpha] of [
    [44, 0.3],
    [30, 0.45],
    [18, 0.8],
  ])
    line(c, [...WALL_LINE, WALL_LINE[0]], width, css(DUST, alpha));
  for (const garden of country.gardens) paintGarden(c, garden, r);
  area(c, WALL_LINE, css(DUST));
  for (const { x, z } of FARMS) {
    line(
      c,
      [
        [x - 12, z],
        [x + 12, z + 3],
      ],
      34,
      css(DUST, 0.75),
    );
  }
  for (const { points, half } of TRACKS) {
    line(c, points, half * 2 + 3, css(DUST, 0.6));
    line(c, points, half * 2 - 0.6, css(TRACK));
  }
  for (const { points, half } of town.streets) line(c, points, half * 2, css(TRACK));
  for (const [x, z, size2] of OPEN)
    line(
      c,
      [
        [x, z],
        [x + 0.1, z],
      ],
      size2 * 1.8,
      css(TRACK),
    );
  for (const { x, z, w } of Object.values(LANDMARKS))
    line(
      c,
      [
        [x, z],
        [x + 0.1, z],
      ],
      w * 1.1,
      css(TRACK, 0.7),
    );
  paintTrees(c, country.trees);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.flipY = false;
  return { texture, middle: [mx, mz], size };
}

/** Returns [sharp map, wide map], each { texture, middle, size }. */
export const paintCountry = (plans, detail) => MAPS.map((map) => paint(map, plans, detail));
