import { at, C, dot, INK, reseed, rnd, shape, stroke, through } from './brush.js';
import { camel, person } from './scenes/figures.js';
import { paintScene } from './scenes/index.js';
import { crag } from './scenes/rocks.js';
import { BENDS, STOPS } from './stops.js';

const EDGE = 1700; // the landscape goes on this far past the page, so that any screen shape is filled

/** Where each picture sits relative to its stop, and how large it is. */
const PLACE = {
  wide: {
    tashkent: [0, -14, 1.08],
    river: [0, 34, 1.05],
    steppe: [0, -14, 1],
    inn: [0, -14, 1.0],
    pass: [0, -14, 1.02],
    samarkand: [0, -14, 1.32],
  },
  tall: {
    tashkent: [0, -14, 1.05],
    river: [0, 34, 1.05],
    steppe: [0, -14, 0.98],
    inn: [0, -14, 0.98],
    pass: [0, -14, 0.98],
    samarkand: [0, -14, 1.28],
  },
};
const LAND = {
  wide: {
    w: 1600,
    h: 900,
    river: [
      [-200, -500],
      [560, -190],
      [900, -40],
      [1075, 130],
      [1100, 300],
      [1165, 440],
      [1330, 620],
      [1480, 760],
      [1800, 1000],
      [2700, 1300],
    ],
    crags: [
      [60, 215],
      [-120, 260],
      [250, 175],
      [430, 150],
      [-330, 330],
      [-560, 380],
    ]
      .map(([x, y]) => [x, y, 1])
      .concat(
        [
          [700, 900],
          [560, 935],
          [860, 940],
          [1010, 905],
          [400, 950],
          [1150, 960],
          [240, 960],
          [1310, 985],
          [80, 970],
          [-90, 980],
        ].map(([x, y]) => [x, y, 0.9]),
      ),
    fields: [
      [60, 830],
      [170, 845],
      [420, 800],
      [30, 560],
    ],
    grass: [650, 200, 420, 260],
    herd: [[735, 235]],
  },
  tall: {
    w: 900,
    h: 1600,
    river: [
      [-900, 120],
      [-200, 250],
      [60, 345],
      [330, 425],
      [560, 490],
      [820, 470],
      [1100, 560],
      [2300, 800],
    ],
    crags: [
      [90, 1010, 0.9],
      [-40, 1040, 0.9],
      [860, 1070, 0.9],
      [980, 1110, 0.9],
      [120, 120, 0.9],
      [270, 85, 0.9],
      [-20, 150, 0.9],
      [-200, 200, 1],
    ],
    fields: [
      [90, 1240],
      [610, 1250],
      [740, 1290],
      [60, 1330],
    ],
    grass: [430, 480, 420, 220],
    herd: [[470, 690]],
  },
};
const TINTS = [C.lilac, C.rose, C.mint, C.turquoise, C.violet];

/** The road up to each stop: { d, from, to }. */
export function legs(layout) {
  const ids = Object.keys(STOPS);
  return ids.slice(1).map((to, i) => ({
    from: ids[i],
    to,
    d: through([STOPS[ids[i]][layout], ...BENDS[layout][to], STOPS[to][layout]]),
  }));
}

/** The painting as SVG text. The red line of the journey goes between `land` and `stops`. */
export function paint(layout) {
  reseed(1420);
  const land = LAND[layout],
    { w, h } = land;
  let s = `<rect x="${-EDGE}" y="${-EDGE}" width="${w + EDGE * 2}" height="${h + EDGE * 2}" fill="${C.ground}"/>`;
  // broad washes of colour
  for (let i = 0; i < 44; i++) {
    const x = rnd(-500, w + 500),
      y = rnd(-300, h + 300),
      rx = rnd(90, 260);
    s += `<ellipse cx="${x | 0}" cy="${y | 0}" rx="${rx | 0}" ry="${(rx * rnd(0.16, 0.32)) | 0}" fill="${
      i % 3 ? C.groundLight : '#deb489'
    }" opacity=".5"/>`;
  }
  const [gx, gy, gw, gh] = land.grass;
  s += `<ellipse cx="${gx + gw / 2}" cy="${gy + gh / 2}" rx="${gw * 0.62}" ry="${gh * 0.62}" fill="${C.steppe}" opacity=".75"/>`;
  // tufts of flowers, as on every painted ground of the time
  for (let i = 0; i < 150; i++) {
    const x = rnd(-500, w + 500),
      y = rnd(-300, h + 300),
      red = i % 4;
    s +=
      stroke(`M${x | 0} ${y | 0}q-4 -5 -6 -11m6 11q0 -7 1 -14m-1 14q4 -4 7 -10`, i % 2 ? C.leaf : '#97823f', 1.3) +
      (red ? '' : dot(x + 1, y - 15, 2.6, C.red) + dot(x - 6, y - 12, 2, C.white));
  }
  // the great river: lapis, with the white curling lines painters used for running water
  const river = through(land.river);
  s += stroke(river, C.leaf, 78, 'opacity=".55"') + stroke(river, INK, 65) + stroke(river, C.lapis, 62);
  for (const [o, q] of [
    [-20, 0.75],
    [-10, 0.5],
    [0, 0.85],
    [11, 0.5],
    [21, 0.7],
  ]) {
    s += stroke(
      through(land.river.map(([x, y], i) => [x - o * 0.6 + (i % 2 ? 2 : -2), y + o * 0.8])),
      C.white,
      1.5,
      `opacity="${q * 0.7}" stroke-dasharray="${34 + Math.abs(o)} ${14 + Math.abs(o) * 0.8}"`,
    );
  }
  // fields round Samarkand
  for (const [x, y] of land.fields) {
    s += at(
      x,
      y,
      shape('M-54 0L-40 -30H46L60 0Z', C.green, { line: 1.3 }) +
        [-24, -17, -9].map((k) => stroke(`M${-50 - k * 0.1} ${k}H${54}`, C.mint, 1.4)).join(''),
    );
  }
  land.crags
    .sort((a, b) => a[1] - b[1])
    .forEach(([x, y, k], i) => {
      s +=
        crag(x, y, 190 * k, (150 + rnd(-24, 30)) * k, TINTS[i % 5], rnd(-0.5, 0.6)) +
        crag(x + 62 * k, y + 14, 120 * k, 88 * k, TINTS[(i + 2) % 5], rnd(-0.4, 0.4));
    });
  // the road, before anyone has ridden it
  for (const { d } of legs(layout)) {
    s += stroke(d, C.groundLight, 11) + stroke(d, C.shade, 2, 'stroke-dasharray="1 9" opacity=".8"');
  }
  const ground = s;
  s = '';
  for (const id of Object.keys(STOPS)) {
    const [x, y] = STOPS[id][layout],
      [dx, dy, k] = PLACE[layout][id];
    s += `<g data-stop="${id}">${at(x + dx, y + dy, paintScene(id), k)}</g>`;
  }
  return { land: ground, stops: s };
}

/** The caravan that moves along the road: a man leading two camels. Drawn walking left. */
export const caravan = () =>
  person(-34, 0, C.lapis, { carry: 'staff', still: true }) +
  stroke('M-28 -14Q-20 -8 -16 -22', INK, 1) +
  camel(14, 0, 0.62) +
  stroke('M31 -16Q38 -8 45 -20', INK, 1) +
  camel(74, 0, 0.58, { coat: C.mud, load: C.lapis });
