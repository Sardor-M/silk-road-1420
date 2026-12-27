import * as THREE from 'three/webgpu';
import { noise2, smoothstep, clamp01 } from '../../../world/landscape/noise.js';

/** The plan of the Zeravshan valley: where the river, the road, the canals and the plots lie. Everything drawn there asks here. */
const X0 = -2600,
  Z0 = -5900,
  SPAN = 5200,
  STEP = 20,
  N = SPAN / STEP + 1,
  PLOT = [215, 135];
export const FLOOR = -190,
  CITY = { x: 165, z: -2640 };
const hash = (a, b, c = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
const curve = (points, n) =>
  new THREE.CatmullRomCurve3(
    points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'centripetal',
  )
    .getSpacedPoints(n)
    .map(({ x, z }) => [x, z]);

/** The river comes out of the haze on the right, passes in front of the city and leaves on the left. */
export const RIVER = curve(
  [
    [4200, -5300],
    [2500, -4100],
    [1500, -3250],
    [980, -2560],
    [560, -2200],
    [170, -2120],
    [-240, -2240],
    [-640, -2420],
    [-1060, -2260],
    [-1420, -1900],
    [-1960, -1760],
    [-2700, -1960],
    [-3900, -1900],
  ],
  260,
);
export const ROAD = curve(
  [
    [0, -640],
    [-70, -800],
    [30, -1010],
    [-30, -1240],
    [95, -1470],
    [40, -1720],
    [150, -1960],
    [110, -2220],
    [CITY.x, CITY.z + 130],
  ],
  160,
);
export const CANALS = [
  [900, -2480, 0.25, 1500],
  [330, -2140, -0.35, 1150],
  [-420, -2330, 0.3, 1350],
  [-900, -2350, -0.15, 1200],
  [1350, -3100, -0.3, 1700],
].map(([x, z, lean, length], k) =>
  Array.from({ length: 90 }, (_, i) => {
    const t = i / 89,
      s = t * length;
    return [x + lean * s + 75 * Math.sin(s / 150 + k) * smoothstep(0, 0.15, t) + 28 * Math.sin(s / 57 + k * 2), z + s * 0.92];
  }),
);

/** Metres to a line, read from a coarse grid. */
function reach(lines) {
  const grid = new Float32Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = X0 + i * STEP,
        z = Z0 + j * STEP;
      let d = 1e9;
      for (const line of lines) for (const p of line) d = Math.min(d, (p[0] - x) ** 2 + (p[1] - z) ** 2);
      grid[j * N + i] = Math.sqrt(d);
    }
  return (x, z) => {
    const a = Math.min(N - 1.001, Math.max(0, (x - X0) / STEP)),
      b = Math.min(N - 1.001, Math.max(0, (z - Z0) / STEP)),
      i = Math.floor(a),
      j = Math.floor(b),
      u = a - i,
      v = b - j,
      k = j * N + i;
    return (grid[k] * (1 - u) + grid[k + 1] * u) * (1 - v) + (grid[k + N] * (1 - u) + grid[k + N + 1] * u) * v;
  };
}
export const toRiver = reach([RIVER]),
  toRoad = reach([ROAD]),
  toCanal = reach(CANALS);

// where the middle of every plot lies in its cell, and its number; worked out once, because the picture asks a million times
const CELLS = 256,
  plots = new Float32Array(CELLS * CELLS * 3);
for (let q = 0; q < CELLS; q++)
  for (let p = 0; p < CELLS; p++) {
    const a = p - CELLS / 2,
      b = q - CELLS / 2;
    plots.set([0.15 + 0.7 * hash(a, b), 0.15 + 0.7 * hash(a, b, 1), hash(a, b, 2)], (q * CELLS + p) * 3);
  }

/** The plot a point lies in: its number, metres to its edge, and a number for the hedge or row of trees on that edge. */
export function plotAt(x, z) {
  const wx = x + 85 * Math.sin(z / 330 + 1) + 34 * Math.sin(z / 127 + x / 410),
    wz = z + 70 * Math.sin(x / 290 + 2) + 26 * Math.sin(x / 113 - z / 370);
  const a = (wx * 0.92 + wz * 0.39) / PLOT[0],
    b = (wz * 0.92 - wx * 0.39) / PLOT[1],
    ca = Math.floor(a),
    cb = Math.floor(b);
  let d1 = 1e9,
    d2 = 1e9,
    one = 0,
    two = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const p = ca + i,
        q = cb + j,
        k = ((q + CELLS / 2) * CELLS + p + CELLS / 2) * 3,
        dx = (p + plots[k] - a) * PLOT[0],
        dz = (q + plots[k + 1] - b) * PLOT[1],
        d = Math.sqrt(dx * dx + dz * dz),
        id = plots[k + 2];
      if (d < d1) {
        d2 = d1;
        two = one;
        d1 = d;
        one = id;
      } else if (d < d2) {
        d2 = d;
        two = id;
      }
    }
  return { id: one, edge: (d2 - d1) / 2, row: hash(one + two, one * two) };
}
export const isOrchard = (id) => id < 0.34;

// young orchards and clover, ripening wheat, melon beds, a little ploughed earth: linear colours
const CROPS = [
  [0.34, [0.062, 0.098, 0.03]],
  [0.56, [0.085, 0.15, 0.036]],
  [0.7, [0.15, 0.19, 0.05]],
  [0.84, [0.3, 0.235, 0.085]],
  [0.93, [0.11, 0.14, 0.055]],
  [1.01, [0.19, 0.14, 0.085]],
];

/** The plots painted once from above. */
export function paintFields(size) {
  const data = new Uint8Array(size * size * 4),
    out = [0, 0, 0];
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = X0 + ((i + 0.5) / size) * SPAN,
        z = Z0 + ((j + 0.5) / size) * SPAN,
        { id, edge, row } = plotAt(x, z),
        crop = CROPS.find(([to]) => id < to)[1];
      const shade =
        0.82 + 0.36 * hash(id, 3) + 0.22 * noise2(x / 38, z / 38, 5) + 0.13 * Math.sin((x * Math.cos(id * 6) + z * Math.sin(id * 6)) / 2.9);
      // hedges and ditches between the plots, thickets and gravel along the river
      const green = Math.max(
        smoothstep(9, 2, edge) * (row > 0.25 ? 0.9 : 0.4),
        smoothstep(190, 95, toRiver(x, z) + 45 * noise2(x / 90, z / 90, 6)),
        smoothstep(26, 9, toCanal(x, z)),
      );
      const bar = smoothstep(82, 58, toRiver(x, z)),
        path = smoothstep(9, 4, toRoad(x, z));
      for (let c = 0; c < 3; c++) {
        out[c] = crop[c] * shade * (1 - green) + [0.042, 0.066, 0.024][c] * green;
        out[c] += ([0.3, 0.25, 0.18][c] - out[c]) * Math.max(bar, path);
        data[(j * size + i) * 4 + c] = 255 * clamp01(out[c] * 2) ** 0.5; // a square root keeps the dark greens apart
      }
      data[(j * size + i) * 4 + 3] = 255;
    }
  const map = new THREE.DataTexture(data, size, size);
  map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 16;
  map.needsUpdate = true;
  return map;
}
