import { around, CLOSE_KM, NEAR_KM, SPOTS } from '../../src/atlas/areas.js';
import { fractal, hash } from './noise.mjs';

/** Points traced on the 44 km picture around a place, in thousandths of its width from the north-west corner. */
const traced = (id, points) => {
  const area = around(SPOTS[id], NEAR_KM);
  return points.map(([x, y]) => [area.west + (x / 1000) * (area.east - area.west), area.north - (y / 1000) * (area.north - area.south)]);
};

/**
 * River beds traced by hand on the satellite picture. In kilometres, `half` is half the width kept as it is
 * and `belt` the reach of the thickets.
 */
export const BEDS = {
  syrDarya: {
    places: ['river'],
    half: 0.24,
    belt: 2.6,
    water: true,
    line: traced('river', [
      [0, 50],
      [13, 72],
      [30, 90],
      [48, 103],
      [73, 107],
      [88, 117],
      [95, 133],
      [103, 148],
      [117, 160],
      [133, 173],
      [152, 182],
      [155, 193],
      [143, 213],
      [133, 230],
      [132, 253],
      [138, 272],
      [150, 267],
      [157, 253],
      [165, 237],
      [177, 225],
      [192, 230],
      [195, 243],
      [187, 263],
      [170, 277],
      [168, 290],
      [180, 298],
      [200, 297],
      [213, 287],
      [230, 293],
      [238, 310],
      [250, 322],
      [273, 327],
      [292, 335],
      [300, 348],
      [317, 360],
      [337, 367],
      [357, 368],
      [363, 383],
      [353, 403],
      [352, 420],
      [362, 432],
      [375, 437],
      [386, 436],
      [402, 439],
      [425, 442],
      [447, 452],
      [460, 462],
      [472, 474],
      [482, 485],
      [489, 497],
      [491, 515],
      [495, 525],
      [502, 537],
      [506, 550],
      [511, 565],
      [512, 577],
      [509, 592],
      [512, 607],
      [521, 625],
      [530, 630],
      [553, 632],
      [580, 635],
      [595, 643],
      [597, 660],
      [605, 677],
      [613, 690],
      [618, 707],
      [603, 718],
      [598, 730],
      [605, 743],
      [617, 753],
      [637, 752],
      [660, 742],
      [683, 738],
      [698, 747],
      [702, 760],
      [687, 777],
      [670, 790],
      [665, 807],
      [677, 815],
      [700, 815],
      [723, 807],
      [747, 798],
      [773, 802],
      [797, 813],
      [808, 828],
      [793, 843],
      [790, 858],
      [803, 873],
      [817, 887],
      [830, 898],
      [850, 902],
      [862, 913],
      [858, 933],
      [840, 950],
      [813, 962],
      [800, 973],
      [803, 988],
      [813, 997],
    ]),
  },
  zarafshan: {
    places: ['samarkand'],
    half: 0.5,
    belt: 1.6,
    water: false,
    line: traced('samarkand', [
      [0, 120],
      [40, 140],
      [87, 163],
      [133, 190],
      [193, 207],
      [240, 227],
      [280, 257],
      [313, 280],
      [373, 293],
      [413, 317],
      [467, 337],
      [520, 357],
      [567, 373],
      [620, 383],
      [660, 413],
      [693, 447],
      [720, 483],
      [767, 517],
      [807, 540],
      [853, 557],
      [893, 593],
      [927, 630],
      [967, 647],
      [1000, 667],
    ]),
  },
  sanzar: {
    places: ['pass'],
    half: 0.075,
    belt: 0.7,
    water: false,
    line: traced('pass', [
      [440, 1000],
      [405, 960],
      [370, 930],
      [320, 890],
      [290, 850],
      [285, 800],
      [280, 740],
      [310, 690],
      [340, 640],
      [355, 600],
      [375, 585],
      [392, 582],
      [399, 572],
      [402, 560],
      [401, 550],
      [406, 537],
      [417, 522],
      [422, 517],
      [432, 507],
      [460, 505],
      [485, 501],
      [500, 496],
      [510, 489],
      [525, 480],
      [537, 472],
      [560, 465],
      [575, 455],
      [592, 450],
      [625, 452],
      [680, 435],
      [740, 455],
    ]),
  },
};

const inside = (x, y, shape) => {
  let odd = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [ax, ay] = shape[i],
      [bx, by] = shape[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  }
  return odd;
};
const toSegment = (x, y, [ax, ay], [bx, by]) => {
  const dx = bx - ax,
    dy = by - ay,
    t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
};

/**
 * What stands at each place in 1420, seen from high above. Kilometres east and south of the middle.
 * The line of Samarkand's walls and the bare mound of Afrasiab beside it are known; houses and lanes are not.
 */
const TOWNS = {
  samarkand: {
    wall: [
      [-1.35, -0.55],
      [-0.7, -1.0],
      [0.25, -1.12],
      [0.95, -0.75],
      [1.3, 0.1],
      [1.15, 0.85],
      [0.35, 1.2],
      [-0.6, 1.1],
      [-1.25, 0.6],
    ],
    streets: [
      [
        [0, 0],
        [0.62, -0.95],
      ],
      [
        [0, 0],
        [1.28, 0.22],
      ],
      [
        [0, 0],
        [0.3, 1.2],
      ],
      [
        [0, 0],
        [-0.75, 1.05],
      ],
      [
        [0, 0],
        [-1.3, -0.1],
      ],
      [
        [0, 0],
        [-0.45, -1.05],
      ],
    ],
    roads: [
      [
        [0.62, -0.95],
        [1.6, -2.3],
        [3.2, -5.5],
      ],
      [
        [1.28, 0.22],
        [5.5, 0.9],
      ],
      [
        [0.3, 1.2],
        [0.8, 5.5],
      ],
      [
        [-0.75, 1.05],
        [-2.4, 5.5],
      ],
      [
        [-1.3, -0.1],
        [-5.5, -1.2],
      ],
    ],
    mounds: [
      [
        [0.5, -1.2],
        [1.2, -0.95],
        [1.95, -1.3],
        [2.0, -2.0],
        [1.3, -2.5],
        [0.75, -2.1],
      ],
      [
        [2.3, -2.6],
        [3.4, -4.4],
        [5.5, -4.8],
        [5.5, -2.7],
        [3.4, -2.3],
      ],
    ],
    great: [
      [0.02, -0.02, 0.075, 0.055],
      [0.42, -0.72, 0.13, 0.17],
      [-0.42, 0.52, 0.06, 0.06],
      [-0.95, -0.2, 0.2, 0.3],
    ],
    squares: [[-0.06, 0.0, 0.1, 0.09]],
  },
  tashkent: {
    wall: [
      [-0.75, -0.55],
      [-0.1, -0.85],
      [0.6, -0.65],
      [0.9, 0.05],
      [0.6, 0.7],
      [-0.1, 0.85],
      [-0.8, 0.5],
    ],
    streets: [
      [
        [0, 0],
        [0.6, -0.65],
      ],
      [
        [0, 0],
        [0.85, 0.2],
      ],
      [
        [0, 0],
        [-0.1, 0.85],
      ],
      [
        [0, 0],
        [-0.8, 0.1],
      ],
      [
        [0, 0],
        [-0.1, -0.85],
      ],
    ],
    roads: [
      [
        [0.6, -0.65],
        [2.6, -5.5],
      ],
      [
        [0.85, 0.2],
        [5.5, 1.4],
      ],
      [
        [-0.1, 0.85],
        [-1.2, 2.8],
        [-2.4, 5.5],
      ],
      [
        [-0.8, 0.1],
        [-5.5, -0.8],
      ],
    ],
    great: [[0.04, 0.05, 0.05, 0.05]],
    squares: [[-0.05, 0.02, 0.07, 0.07]],
  },
  river: {
    wall: [
      [0.22, 0.25],
      [0.62, 0.05],
      [0.95, 0.35],
      [0.85, 0.85],
      [0.5, 0.95],
    ],
    streets: [
      [
        [0.55, 0.5],
        [0.24, 0.45],
      ],
      [
        [0.55, 0.5],
        [0.8, 0.2],
      ],
    ],
    roads: [
      [
        [0.8, 0.2],
        [2.4, -1.6],
        [5.5, -5.2],
      ],
      [
        [-0.5, 0.75],
        [-2.2, 1.6],
        [-5.5, 3.6],
      ],
    ],
  },
  steppe: {
    roads: [
      [
        [5.5, -3.8],
        [1.4, -0.9],
        [0, 0],
        [-2.1, 1.0],
        [-5.5, 3.9],
      ],
      [
        [0, 0],
        [1.2, 2.2],
        [0.8, 5.5],
      ],
      [
        [0, 0],
        [-2.6, -1.8],
        [-5.5, -2.4],
      ],
    ],
    wells: [[0.05, 0.04]],
  },
  inn: {
    roads: [
      [
        [5.5, -3.7],
        [1.6, -0.7],
        [0, 0],
        [-1.7, 0.8],
        [-5.5, 2.9],
      ],
      [
        [0, 0],
        [-0.8, -2.4],
        [-0.3, -5.5],
      ],
    ],
    great: [[0, 0, 0.075, 0.075]],
    wells: [[0.12, 0.06]],
  },
  pass: { roads: [] },
};

const EARTH = ['#a98f69', '#b89d74', '#97805c', '#c4ab81', '#8a7452', '#b0976f'];
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** An SVG of the place, `side` pixels wide and CLOSE_KM across. */
export function townPlan(id, side) {
  const town = TOWNS[id],
    scale = side / CLOSE_KM,
    half = CLOSE_KM / 2,
    parts = [];
  const n = (v) => ((v + half) * scale).toFixed(1),
    path = (points, close = false) => `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}${close ? 'Z' : ''}`;
  const wander = (points) =>
    points.flatMap((p, i) =>
      i
        ? Array.from({ length: 14 }, (_, k) => {
            const [ax, ay] = points[i - 1],
              t = (k + 1) / 14,
              off = Math.sin(Math.PI * t) * 0.5,
              x = ax + (p[0] - ax) * t,
              y = ay + (p[1] - ay) * t;
            return [x + (fractal(x * 1.3, y * 1.3, 5, 3) - 0.5) * off, y + (fractal(x * 1.3, y * 1.3, 6, 3) - 0.5) * off];
          })
        : [p],
    );
  const line = (points, colour, km, opacity = 1) =>
    parts.push(
      `<path d="${path(wander(points))}" fill="none" stroke="${colour}" stroke-width="${(km * scale).toFixed(
        1,
      )}" stroke-linejoin="round" stroke-linecap="round" opacity="${opacity}"/>`,
    );
  for (const mound of town.mounds ?? []) {
    parts.push(`<path d="${path(wander([...mound, mound[0]]), true)}" fill="#a5845c" opacity="0.8" filter="url(#soft)"/>`);
  }
  for (const road of town.roads) {
    line(road, '#d3b688', 0.03, 0.45);
    line(road, '#e0c79c', 0.011, 0.8);
  }
  for (const [x, y] of town.wells ?? []) {
    parts.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${0.16 * scale}" fill="#d8bd91" opacity="0.5" filter="url(#soft)"/>`);
  }
  if (town.wall) {
    const walls = wander([...town.wall, town.wall[0]]);
    parts.push(`<path d="${path(walls, true)}" fill="#8a7352"/>`);
    const pitch = 0.026,
      streets = town.streets.map((s) => wander(s));
    for (let y = -1.4; y < 1.4; y += pitch) {
      for (let x = -1.6; x < 1.6; x += pitch) {
        const i = Math.round(x / pitch),
          j = Math.round(y / pitch),
          turn = fractal(x / 0.6, y / 0.6, 91, 3) * 1.4;
        const px = x + Math.sin(turn * 6) * 0.03 + (hash(i, j, 1) - 0.5) * 0.012,
          py = y + Math.cos(turn * 5) * 0.03 + (hash(i, j, 2) - 0.5) * 0.012;
        if (!inside(px, py, walls) || streets.some((s) => s.some((p, k) => k && toSegment(px, py, s[k - 1], p) < 0.017))) continue;
        const kind = hash(i, j, 3) - smooth(0.52, 0.68, fractal(px / 0.5, py / 0.5, 61, 3)) * 0.5,
          w = 0.017 + hash(i, j, 4) * 0.008,
          h = 0.017 + hash(i, j, 5) * 0.008;
        const colour = kind < 0.16 ? '#66704a' : EARTH[Math.floor(hash(i, j, 6) * EARTH.length)];
        parts.push(
          `<rect x="${n(px - w / 2)}" y="${n(py - h / 2)}" width="${(w * scale).toFixed(1)}" height="${(h * scale).toFixed(
            1,
          )}" fill="${colour}"/>`,
        );
        if (kind > 0.4) {
          parts.push(
            `<rect x="${n(px - w / 5)}" y="${n(py - h / 5)}" width="${(w * scale * 0.4).toFixed(1)}" height="${(h * scale * 0.4).toFixed(
              1,
            )}" fill="#6e5a3f"/>`,
          );
        }
      }
    }
    for (const s of town.streets) line(s, '#d9c194', 0.016);
    parts.push(
      `<path d="${path(walls, true)}" fill="none" stroke="#5f4d35" stroke-width="${
        0.034 * scale
      }" stroke-linejoin="round" transform="translate(1 1.5)"/>`,
    );
    parts.push(`<path d="${path(walls, true)}" fill="none" stroke="#c9ae82" stroke-width="${0.018 * scale}" stroke-linejoin="round"/>`);
  }
  for (const [x, y, w, h] of town.squares ?? []) {
    parts.push(`<rect x="${n(x)}" y="${n(y)}" width="${w * scale}" height="${h * scale}" fill="#dcc79d"/>`);
  }
  for (const [x, y, w, h] of town.great ?? []) {
    parts.push(
      `<rect x="${n(x - w / 2)}" y="${n(y - h / 2)}" width="${w * scale}" height="${
        h * scale
      }" fill="#cdb48a" stroke="#6a573c" stroke-width="1.5"/>`,
    );
    parts.push(`<rect x="${n(x - w / 4)}" y="${n(y - h / 4)}" width="${(w * scale) / 2}" height="${(h * scale) / 2}" fill="#8f7a57"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}"><filter id="soft"><feGaussianBlur stdDeviation="${
    0.06 * scale
  }"/></filter>${parts.join('')}</svg>`;
}
