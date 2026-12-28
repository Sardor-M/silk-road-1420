import * as THREE from 'three/webgpu';
import { attribute, texture, uv, vec3, mix, smoothstep, float, fract, max } from 'three/tsl';
import { Builder } from './builder.js';
import { landHeight } from './outskirts.js';
import { LAYOUT } from '../layout.js';

/**
 * The great buildings on the skyline, seen from half a kilometre and more.
 * They are drawn somewhat larger than life so that they read at that distance.
 */
const PAINT = {
  brick: [0.62, 0.47, 0.31],
  pale: [0.72, 0.6, 0.44],
  turquoise: [0.05, 0.42, 0.44],
  azure: [0.07, 0.3, 0.5],
  lapis: [0.035, 0.075, 0.28],
  white: [0.72, 0.72, 0.68],
  shade: [0.1, 0.085, 0.08],
  mud: [0.6, 0.48, 0.34],
};
const GLAZED = [0, 0, 1, 0],
  MATT = [0, 0, 0, 0],
  PATTERN = [0, 0, 0, 1];

/** Domes swell a little above the drum before they close to a point. */
const dome = (r, h, y, swell = 1.05) =>
  [
    [r, 0],
    [r * swell, h * 0.14],
    [r * swell * 1.005, h * 0.26],
    [r * 0.99, h * 0.42],
    [r * 0.87, h * 0.59],
    [r * 0.67, h * 0.75],
    [r * 0.42, h * 0.88],
    [r * 0.18, h * 0.97],
    [0.05, h * 1.03],
  ].map(([a, b]) => [a, y + b]);
const drum = (r, y0, y1) => [
  [r, y0],
  [r, y1],
];

class Mason extends Builder {
  paint(name) {
    this.tint = PAINT[name];
    return this;
  }
  block(x0, y0, z0, x1, y1, z1, name = 'brick', info = MATT) {
    this.paint(name).box(x0, y0, z0, x1, y1, z1, { info });
    return this;
  }
  turn(name, profile, segments, options) {
    this.paint(name).lathe(profile, segments, options);
    return this;
  }
  band(name, r, y0, y1, info = GLAZED) {
    return this.turn(name, drum(r, y0, y1), 40, { info });
  }

  /** Pishtaq: a tall slab with a deep pointed arch, facing +Z, its foot at y0. */
  portal(w, h, d, archW, archH, z, y0 = 0) {
    const n = 9,
      a = archW / 2,
      spring = archH * 0.58,
      curve = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      curve.push([a * Math.cos((t * Math.PI) / 2) ** 0.82, y0 + spring + (archH - spring) * Math.sin((t * Math.PI) / 2) ** 1.12]);
    }
    this.paint('brick').box(-w / 2, y0, z - d, w / 2, y0 + h, z, { info: MATT });
    const front = z + 0.02;
    const quad = (p, q, r2, s, info, name) => {
      this.paint(name);
      this.quad(p, q, r2, s, [p[0], p[1], r2[0], r2[1]], info);
    };
    // the arch is a dark niche with glazed jambs and spandrels round it
    for (const s of [-1, 1]) {
      const flip = (p, q, r2, t) => (s > 0 ? [p, q, r2, t] : [q, p, t, r2]);
      for (let i = 0; i < n; i++) {
        const [x0, h0] = curve[i],
          [x1, h1] = curve[i + 1];
        quad(...flip([s * x1, y0, front], [s * x0, y0, front], [s * x0, h0, front], [s * x1, h1, front]), MATT, 'shade');
        quad(...flip([s * x1, h1, front], [s * x0, h0, front], [s * a, h0, front], [s * a, h1, front]), PATTERN, 'azure');
      }
      quad(
        ...flip([s * a, y0, front], [s * w * 0.41, y0, front], [s * w * 0.41, y0 + archH, front], [s * a, y0 + archH, front]),
        PATTERN,
        'pale',
      );
      quad(
        ...flip(
          [s * w * 0.41, y0, front],
          [s * w * 0.49, y0, front],
          [s * w * 0.49, y0 + h * 0.97, front],
          [s * w * 0.41, y0 + h * 0.97, front],
        ),
        PATTERN,
        'azure',
      );
    }
    quad(
      [-w * 0.41, y0 + archH, front],
      [w * 0.41, y0 + archH, front],
      [w * 0.41, y0 + h * 0.97, front],
      [-w * 0.41, y0 + h * 0.97, front],
      PATTERN,
      'lapis',
    );
    return this;
  }

  minaret(x, z, r, h, place) {
    place(x, 0, z);
    this.turn(
      'pale',
      [
        [r * 1.15, 0],
        [r * 1.1, h * 0.12],
        [r, h * 0.13],
        [r * 0.8, h * 0.86],
      ],
      16,
      { info: PATTERN },
    );
    this.turn(
      'azure',
      [
        [r * 0.8, h * 0.86],
        [r * 1.12, h * 0.91],
        [r * 1.12, h * 0.94],
        [r * 0.72, h * 0.945],
        [r * 0.68, h * 0.98],
      ],
      16,
      { info: PATTERN },
    );
    this.turn('turquoise', dome(r * 0.68, h * 0.055, h * 0.98), 16, { info: GLAZED });
    return this;
  }
}

/** Puts parts down in the building's own axes, scaled and turned. */
function site({ x, z }, angle, scale, sink = 0) {
  const b = new Mason(),
    c = Math.cos(angle),
    s = Math.sin(angle),
    y = landHeight(x, z) - sink;
  const place = (px = 0, py = 0, pz = 0, turn = 0) => {
    b.place(x + (px * c + pz * s) * scale, y + py * scale, z + (-px * s + pz * c) * scale, angle + turn);
    b.matrix.scale(new THREE.Vector3(scale, scale, scale));
  };
  place();
  return { b, place };
}

/** Timur's great mosque: court, entrance portal with two minarets, sanctuary with the main dome and two side domes. */
function bibiKhanym() {
  const { b, place } = site(LAYOUT.skyline.bibiKhanym, 0.25, 1.4);
  for (const s of [-1, 1]) b.block(s * 50 - 7, 0, -76, s * 50 + 7, 11, 76);
  b.block(-50, 0, -78, 50, 11, -64).block(-50, 0, 64, 50, 11, 78);
  b.portal(46, 36, 13, 19, 27, 86);
  b.block(-19, 0, -92, 19, 25, -52, 'pale', PATTERN).portal(42, 41, 12, 18, 30, -44);
  for (const [x, z, r, h] of [
    [-25, 84, 3.4, 50],
    [25, 84, 3.4, 50],
    [-23, -46, 2.8, 47],
    [23, -46, 2.8, 47],
    [-57, 80, 2.8, 34],
    [57, 80, 2.8, 34],
    [-57, -80, 2.8, 34],
    [57, -80, 2.8, 34],
  ])
    b.minaret(x, z, r, h, place);
  place(0, 0, -74);
  b.band('pale', 12.4, 24, 28, PATTERN).band('lapis', 12.5, 28, 31.5, PATTERN).band('azure', 12.4, 31.5, 33, GLAZED);
  b.turn('turquoise', dome(12.4, 19, 33), 48, { info: GLAZED });
  for (const s of [-1, 1]) {
    // side sanctuaries, with ribbed domes
    place(s * 48, 0, 0);
    b.block(-11, 0, -13, 11, 17, 13, 'pale', PATTERN).band('lapis', 7.4, 17, 21.5, PATTERN);
    b.turn('turquoise', dome(7.4, 11.5, 21.5), 72, { ribs: 28, depth: 0.09, info: GLAZED });
  }
  return b;
}

/** Timur's tomb: an octagon, a tall lettered drum and the ribbed melon dome. */
function gurEmir() {
  const { b, place } = site(LAYOUT.skyline.gurEmir, 0.62, 2.1);
  b.turn(
    'pale',
    [
      [13, 0],
      [13, 12.6],
      [12.4, 13],
    ],
    8,
    { info: PATTERN },
  );
  b.turn(
    'brick',
    [
      [12.4, 13],
      [0.1, 13.4],
    ],
    8,
    { info: MATT },
  );
  b.block(-17, 0, 10, 17, 8, 34).portal(15, 16, 4, 7.5, 11.5, 36);
  for (const x of [-15, 15]) b.minaret(x, 11, 1.7, 25, place);
  place();
  b.band('pale', 8.0, 13, 14.4, MATT)
    .band('lapis', 8.05, 14.4, 15.6, PATTERN)
    .band('white', 8.1, 15.6, 20.2, PATTERN)
    .band('lapis', 8.05, 20.2, 21.4, PATTERN);
  b.turn(
    'azure',
    [
      [8.05, 21.4],
      [8.75, 22.3],
      [8.75, 22.8],
    ],
    48,
    { info: PATTERN },
  );
  b.turn('turquoise', dome(8.5, 13.6, 22.8, 1.07), 160, { ribs: 56, depth: 0.1, info: GLAZED });
  b.turn(
    'pale',
    [
      [0.3, 36.6],
      [0.5, 37.3],
      [0.1, 38],
      [0.35, 38.6],
      [0.04, 40],
    ],
    8,
    { info: GLAZED },
  );
  return b;
}

/** The citadel on its mound, with the four-storey Kok Saray, the "blue palace". */
function citadel() {
  const { b, place } = site(LAYOUT.skyline.citadel, -0.12, 1.25, 1);
  const wall = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0),
      turn = Math.atan2(-(z1 - z0), x1 - x0);
    place(x0, 0, z0, turn);
    b.block(0, -14, -2, len, 13, 2, 'mud');
    for (let i = 0; i < len / 2.6; i++) b.block(i * 2.6, 13, 1, i * 2.6 + 1.5, 14.6, 2, 'mud');
  };
  const c = [
    [-118, 72],
    [-30, 86],
    [64, 80],
    [120, 60],
    [118, -70],
    [-110, -76],
  ];
  c.forEach(([x, z], i) => {
    const [x1, z1] = c[(i + 1) % c.length];
    wall(x, z, x1, z1);
  });
  for (const [x, z] of [...c, [18, 83], [-74, 79]]) {
    place(x, 0, z);
    b.turn(
      'mud',
      [
        [8.4, -14],
        [6.6, 16],
        [7.2, 16.6],
        [7.2, 18.4],
        [6.4, 18.5],
        [0.1, 17.5],
      ],
      14,
      { info: MATT },
    );
  }
  place(20, 0, 0, 0.1); // Kok Saray
  b.block(-15, 0, -13, 15, 41, 13, 'pale', PATTERN);
  for (const [y0, y1, name] of [
    [8.6, 9.8, 'azure'],
    [18.4, 19.8, 'azure'],
    [28.4, 29.8, 'azure'],
    [37.4, 40.6, 'lapis'],
  ])
    b.block(-15.1, y0, -13.1, 15.1, y1, 13.1, name, PATTERN);
  for (let f = 0; f < 4; f++)
    for (let i = -2; i <= 2; i++) {
      b.block(i * 5.4 - 1.3, 2 + f * 9.8, 13, i * 5.4 + 1.3, 7.2 + f * 9.8, 13.05, 'shade')
        .block(15, 2 + f * 9.8, i * 4.6 - 1.1, 15.05, 7.2 + f * 9.8, i * 4.6 + 1.1, 'shade')
        .block(-15.05, 2 + f * 9.8, i * 4.6 - 1.1, -15, 7.2 + f * 9.8, i * 4.6 + 1.1, 'shade');
    }
  // a flat roof behind a parapet, with a look-out room set back on it
  for (const z of [-13, 12.2]) b.block(-15, 41, z, 15, 42.6, z + 0.8, 'pale', PATTERN);
  for (const x of [-15, 14.2]) b.block(x, 41, -13, x + 0.8, 42.6, 13, 'pale', PATTERN);
  b.block(-6, 41, -6, 6, 46, 6, 'pale').block(-6.6, 46, -6.6, 6.6, 46.5, 6.6, 'brick');
  for (const [x, z, w, h] of [
    [-60, 10, 34, 17],
    [-40, -36, 26, 21],
    [70, -20, 30, 18],
    [66, 32, 24, 15],
    [-88, -30, 20, 16],
  ]) {
    place(x, 0, z, x * 0.004);
    b.block(-w / 2, 0, -9, w / 2, h, 9, x < -50 ? 'mud' : 'pale');
  }
  return b;
}

/** Uses the tiles module's glaze and brick when they exist; otherwise paints with plain colours. */
export function createMonuments(tex, haze) {
  const material = new THREE.MeshStandardNodeMaterial();
  const info = attribute('info', 'vec4'),
    tint = attribute('color', 'vec3');
  const grain = texture(tex.brick, uv().div(9)).b.sub(0.5);
  // from this far a tiled wall reads as a net of lozenges
  const p = uv().div(3.4),
    net = max(fract(p.x.add(p.y)).sub(0.5).abs(), fract(p.x.sub(p.y)).sub(0.5).abs());
  const lozenge = smoothstep(0.4, 0.47, net).mul(info.w);
  const base = tint.mul(grain.mul(info.z.oneMinus().mul(0.8).add(0.35)).add(1));
  material.colorNode = mix(base, mix(vec3(0.05, 0.25, 0.42), vec3(0.62, 0.62, 0.56), smoothstep(0.35, 0.05, tint.r)), lozenge.mul(0.62));
  material.roughnessNode = mix(mix(float(0.92), 0.5, info.w), 0.24, info.z);
  haze.apply(material, { strength: 0.5, most: 0.7 });
  return [bibiKhanym(), gurEmir(), citadel()].map((b) => new THREE.Mesh(b.geometry(), material));
}
