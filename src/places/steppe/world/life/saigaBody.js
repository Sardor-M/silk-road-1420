import * as THREE from 'three/webgpu';
import { random } from '../../../../world/landscape/noise.js';

/** Sections of the body from the rump to the nose: z, y, half width, height above and below the middle, metres. */
const TRUNK = [
  [-0.462, 0.66, 0.01, 0.01, 0.01],
  [-0.445, 0.655, 0.075, 0.075, 0.085],
  [-0.38, 0.655, 0.12, 0.11, 0.14],
  [-0.24, 0.66, 0.13, 0.11, 0.145],
  [-0.06, 0.655, 0.125, 0.1, 0.14],
  [0.12, 0.645, 0.135, 0.112, 0.17],
  [0.27, 0.66, 0.12, 0.122, 0.175],
  [0.36, 0.7, 0.096, 0.11, 0.145],
  [0.44, 0.78, 0.072, 0.082, 0.105],
  [0.51, 0.86, 0.056, 0.066, 0.075],
  [0.565, 0.925, 0.05, 0.058, 0.06],
  [0.615, 0.955, 0.054, 0.055, 0.058],
  [0.675, 0.95, 0.05, 0.047, 0.055],
  [0.735, 0.925, 0.042, 0.044, 0.047],
  [0.785, 0.89, 0.046, 0.052, 0.046],
  [0.82, 0.85, 0.042, 0.046, 0.04],
  [0.84, 0.815, 0.029, 0.03, 0.026],
  [0.846, 0.798, 0.004, 0.004, 0.004],
];
/** Legs from the body to the hoof: y, z, radius; `joint` is the knee or the hock, `beat` the moment in the gallop. */
const FRONT = {
  line: [
    [0.66, 0.25, 0.06],
    [0.56, 0.24, 0.066],
    [0.45, 0.225, 0.04],
    [0.31, 0.25, 0.023],
    [0.28, 0.25, 0.021],
    [0.1, 0.245, 0.0125],
    [0.055, 0.25, 0.016],
    [0.03, 0.262, 0.019],
    [0, 0.27, 0.021],
  ],
  side: 0.078,
  joint: [0.3, 0.25],
  bend: -1,
};
const HIND = {
  line: [
    [0.68, -0.3, 0.07],
    [0.58, -0.29, 0.094],
    [0.46, -0.255, 0.056],
    [0.38, -0.3, 0.03],
    [0.31, -0.355, 0.024],
    [0.27, -0.353, 0.019],
    [0.1, -0.325, 0.013],
    [0.055, -0.318, 0.016],
    [0.03, -0.306, 0.019],
    [0, -0.298, 0.021],
  ],
  side: 0.082,
  joint: [0.31, -0.355],
  bend: 1,
};
const BEATS = { front: [2.5, 3.1], hind: [0, 0.55] };

const COAT = [0.33, 0.195, 0.085],
  BACK = [0.21, 0.122, 0.055],
  CREAM = [0.56, 0.46, 0.32],
  NOSE = [0.13, 0.085, 0.055],
  HOOF = [0.05, 0.04, 0.032],
  HORN = [0.6, 0.41, 0.17];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const step = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Skins of round sections, all in one geometry. `limb`: beat, joint y, joint z, bend; `hip`: y, z, 1 for a leg, 1 for a horn. */
class Skin {
  constructor() {
    this.lists = { position: [], color: [], limb: [], hip: [] };
    this.index = [];
  }

  /** sections: middle [x, y, z], and a function from the angle to the edge; the sections stand across the way of the middles. */
  loft(sections, sides, { colour, limb = [0, 0, 0, 0], hip = [0, 0, 0, 0] }) {
    const { position, color, limb: limbs, hip: hips } = this.lists,
      first = position.length / 3,
      along = new THREE.Vector3(),
      across = new THREE.Vector3(1, 0, 0),
      up = new THREE.Vector3();
    sections.forEach(({ at, wide, above, below }, i) => {
      const before = sections[Math.max(0, i - 1)].at,
        after = sections[Math.min(sections.length - 1, i + 1)].at;
      along.set(after[0] - before[0], after[1] - before[1], after[2] - before[2]).normalize();
      across.set(1, 0, 0).addScaledVector(along, -along.x).normalize();
      up.crossVectors(along, across);
      for (let s = 0; s < sides; s++) {
        const a = (s / sides) * 2 * Math.PI,
          c = Math.cos(a) * wide,
          d = Math.sin(a) * (Math.sin(a) > 0 ? above : below);
        const p = at.map((v, k) => v + across.getComponent(k) * c + up.getComponent(k) * d);
        position.push(...p);
        color.push(...colour(p, Math.sin(a), i / (sections.length - 1)));
        limbs.push(...limb);
        hips.push(...hip);
      }
    });
    for (let i = 0; i < sections.length - 1; i++) {
      for (let s = 0; s < sides; s++) {
        const a = first + i * sides + s,
          b = first + i * sides + ((s + 1) % sides);
        this.index.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }

  tube(points, sides, look) {
    this.loft(
      smooth(points, 2).map(([x, y, z, r]) => ({ at: [x, y, z], wide: r, above: r, below: r })),
      sides,
      look,
    );
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    for (const [name, list] of Object.entries(this.lists)) {
      g.setAttribute(name, new THREE.Float32BufferAttribute(list, name === 'limb' || name === 'hip' ? 4 : 3));
    }
    g.setIndex(this.index);
    g.computeVertexNormals();
    return g;
  }
}

/** More rows between the given ones, on a curve through all of them. */
function smooth(rows, more) {
  const out = [],
    get = (i) => rows[Math.min(rows.length - 1, Math.max(0, i))];
  for (let i = 0; i < rows.length - 1; i++) {
    for (let k = 0; k < more; k++) {
      const t = k / more,
        [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
      out.push(
        b.map(
          (_, n) =>
            0.5 *
            (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3),
        ),
      );
    }
  }
  return [...out, rows.at(-1)];
}

/** A saiga antelope, 0.77 m at the shoulder, standing on its origin and looking along +z. */
export function saigaBody() {
  const skin = new Skin(),
    r = random(5);
  const fur = (p, up) => {
    const cream = Math.max(step(-0.25, -0.8, up) * step(0.5, 0.3, p[2]), step(-0.4, -0.45, p[2]), step(0.2, -0.7, up) * 0.6);
    const base = mix(COAT, BACK, step(0.45, 1, up)),
      face = step(0.77, 0.835, p[2]);
    return mix(mix(base, CREAM, cream), NOSE, face * 0.75).map((v) => v * r.range(0.92, 1.08));
  };
  skin.loft(
    smooth(TRUNK, 4).map(([z, y, wide, above, below]) => ({ at: [0, y, z], wide, above, below })),
    22,
    { colour: fur },
  );

  for (const [name, { line, side, joint, bend }] of Object.entries({ front: FRONT, hind: HIND })) {
    [1, -1].forEach((s, i) => {
      const [, hipZ] = line[0];
      skin.tube(
        line.map(([y, z, radius]) => [s * (side - (y > 0.5 ? (y - 0.5) * 0.12 : 0)), y, z, radius]),
        12,
        {
          colour: (p) => (p[1] < 0.034 ? HOOF : mix(mix(CREAM, COAT, 0.35), COAT, step(0.12, 0.5, p[1]))),
          limb: [BEATS[name][i], ...joint, bend],
          hip: [0.62, hipZ, 1, 0],
        },
      );
    });
  }
  for (const s of [1, -1]) {
    // the wide nostrils under the hanging nose
    skin.loft(
      [-1, 0, 1].map((k) => ({
        at: [s * 0.019, 0.806 + k * 0.004, 0.838 + k * 0.004],
        wide: k ? 0.002 : 0.011,
        above: 0.012,
        below: 0.012,
      })),
      8,
      { colour: () => [0.02, 0.014, 0.01] },
    );
    const horn = [
      [0.022, 0.995, 0.632],
      [0.036, 1.06, 0.612],
      [0.052, 1.13, 0.585],
      [0.05, 1.19, 0.575],
      [0.034, 1.24, 0.588],
    ];
    skin.tube(
      horn.map(([x, y, z], i) => [s * x, y, z, 0.0125 - i * 0.0024]),
      9,
      {
        colour: (p, up, along) => mix(HORN, HOOF, step(0.82, 1, along)).map((v) => v * (0.82 + 0.18 * Math.sin(along * 70))),
        hip: [0, 0, 0, 1],
      },
    );
    const ear = [
      [0.045, 0.985, 0.6],
      [0.075, 1.01, 0.585],
      [0.098, 1.035, 0.575],
      [0.108, 1.05, 0.57],
    ];
    skin.loft(
      ear.map(([x, y, z], i) => ({ at: [s * x, y, z], wide: [0.008, 0.022, 0.018, 0.002][i], above: 0.005, below: 0.005 })),
      8,
      { colour: () => COAT },
    );
    skin.loft(
      [-1, -0.6, 0, 0.6, 1].map((k) => ({
        at: [s * 0.045, 0.966, 0.683 + k * 0.011],
        wide: 0.0085 * Math.sqrt(1.02 - k * k),
        above: 0.009 * Math.sqrt(1.02 - k * k),
        below: 0.009 * Math.sqrt(1.02 - k * k),
      })),
      8,
      { colour: () => [0.012, 0.009, 0.007] },
    );
  }
  skin.tube(
    [
      [0, 0.7, -0.44, 0.02],
      [0, 0.65, -0.485, 0.018],
      [0, 0.59, -0.49, 0.006],
    ],
    7,
    { colour: () => CREAM },
  );
  return skin.geometry();
}
