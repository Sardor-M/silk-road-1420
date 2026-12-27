import { Shapes } from '../shapes.js';

/** Simple figures for animals that are seen from far away. info: which leg swings (its sign gives the side), height of its hip, wing. */
const legs = (b, list, hip, foot, r0, r1) =>
  list.forEach(([x, z, phase]) =>
    b.tube(
      [
        [x * 0.9, hip + 0.12, z, r0],
        [x, hip * 0.52, z, r1 * 1.2],
        [x, 0.05, z - 0.01, r1],
        [x, 0.0, z + foot, r1 * 1.3],
      ],
      5,
      { steps: 1, info: [phase, hip, 0, 0] },
    ),
  );

export function camelShape(kind) {
  const b = new Shapes(),
    coat = [
      [0.2, 0.125, 0.065],
      [0.13, 0.08, 0.045],
      [0.27, 0.18, 0.1],
    ][kind % 3],
    load = kind % 4;
  b.tint = coat;
  b.place(0, 0, 0);
  b.blob(0, 1.52, -0.05, 0.36, 0.42, 0.88, { fine: true });
  b.blob(0, 1.93, 0.34, 0.17, 0.33, 0.24);
  b.blob(0, 1.95, -0.42, 0.17, 0.34, 0.25);
  b.tube(
    [
      [0, 1.5, 0.7, 0.23],
      [0, 1.24, 1.12, 0.165],
      [0, 1.52, 1.5, 0.125],
      [0, 2.02, 1.58, 0.1],
      [0, 2.14, 1.66, 0.095],
    ],
    7,
  );
  b.blob(0, 2.14, 1.82, 0.105, 0.115, 0.27, { tilt: [0.18, 0, 0] });
  b.tint = coat.map((c) => c * 0.6);
  b.tube(
    [
      [0, 1.3, 1.12, 0.14],
      [0, 1.18, 1.24, 0.05],
    ],
    5,
  );
  b.tube(
    [
      [0, 1.6, -0.92, 0.03],
      [0, 1.15, -1.0, 0.045],
    ],
    5,
  );
  b.tint = coat.map((c) => c * 0.85);
  legs(
    b,
    [
      [0.19, 0.52, 1],
      [-0.19, 0.52, -1],
      [0.19, -0.58, 1.6],
      [-0.19, -0.58, -1.6],
    ],
    1.32,
    0.05,
    0.16,
    0.085,
  );
  if (load < 3) {
    for (const s of [1, -1]) {
      b.tint = [
        [0.34, 0.25, 0.14],
        [0.3, 0.06, 0.04],
        [0.2, 0.17, 0.13],
      ][(kind + (s > 0 ? 1 : 0)) % 3];
      b.blob(s * 0.52, 1.48, -0.03, 0.25, 0.36, 0.52, { fine: true });
    }
    b.tint = [0.45, 0.1, 0.07];
    b.blob(0, 1.88, -0.04, 0.4, 0.09, 0.3);
  }
  if (load === 0 || load === 3) {
    // a rider between the humps, in a white turban
    b.tint = [
      [0.1, 0.12, 0.17],
      [0.45, 0.1, 0.07],
      [0.55, 0.46, 0.33],
    ][kind % 3];
    b.blob(0, 2.3, -0.02, 0.23, 0.42, 0.18, { fine: true });
    for (const s of [1, -1])
      (b.tube(
        [
          [s * 0.2, 2.5, 0, 0.07],
          [s * 0.2, 2.22, 0.18, 0.055],
          [s * 0.05, 2.14, 0.34, 0.04],
        ],
        5,
      ),
        b.tube(
          [
            [s * 0.16, 2.02, 0.02, 0.1],
            [s * 0.42, 1.8, 0.2, 0.08],
            [s * 0.44, 1.42, 0.16, 0.05],
          ],
          5,
        ));
    b.tint = [0.42, 0.27, 0.18];
    b.blob(0, 2.78, 0.02, 0.085, 0.11, 0.095);
    b.tint = [0.75, 0.7, 0.6];
    b.blob(0, 2.88, 0, 0.16, 0.085, 0.16);
  }
  return b.geometry();
}

/** A man on foot; a shepherd carries a long staff. */
export function walkerShape({ staff = false } = {}) {
  const b = new Shapes();
  b.tint = [0.2, 0.14, 0.09];
  b.place(0, 0, 0);
  b.blob(0, 1.12, 0, 0.22, 0.42, 0.16, { fine: true });
  b.blob(0, 0.72, 0, 0.23, 0.3, 0.19);
  legs(
    b,
    [
      [0.09, 0, 1],
      [-0.09, 0, -1],
    ],
    0.7,
    0.06,
    0.09,
    0.055,
  );
  for (const s of [1, -1])
    b.tube(
      [
        [s * 0.2, 1.36, 0, 0.065],
        [s * 0.27, 1.1, 0.04, 0.05],
        [s * 0.22, 0.92, 0.2, 0.04],
      ],
      5,
    );
  b.tint = [0.42, 0.27, 0.18];
  b.blob(0, 1.58, 0.02, 0.08, 0.11, 0.09);
  b.tint = [0.72, 0.66, 0.55];
  b.blob(0, 1.68, 0, 0.15, 0.08, 0.15);
  if (staff) {
    b.tint = [0.24, 0.16, 0.09];
    b.tube(
      [
        [0.24, 0, 0.3, 0.02],
        [0.23, 0.95, 0.23, 0.02],
        [0.2, 1.85, 0.14, 0.017],
      ],
      5,
    );
  }
  return b.geometry();
}

/** A fat-tailed sheep in one of three colours; the second looks up, the others have their heads in the grass. */
export function sheepShape(kind) {
  const b = new Shapes(),
    wool = [
      [0.43, 0.325, 0.215],
      [0.6, 0.52, 0.4],
      [0.24, 0.165, 0.11],
    ][kind],
    looks = kind === 1;
  b.place(0, 0, 0);
  b.tint = wool;
  b.blob(0, 0.6, -0.04, 0.215, 0.2, 0.38, { rough: 0.07, seed: 3 + kind, fine: true });
  b.blob(0, 0.55, -0.43, 0.15, 0.15, 0.09);
  b.tube(
    looks
      ? [
          [0, 0.66, 0.26, 0.12],
          [0, 0.73, 0.37, 0.095],
          [0, 0.8, 0.43, 0.075],
        ]
      : [
          [0, 0.62, 0.26, 0.12],
          [0, 0.48, 0.44, 0.075],
          [0, 0.3, 0.52, 0.055],
        ],
    7,
  );
  b.tint = wool.map((c) => c * 0.4);
  const [y, z] = looks ? [0.81, 0.51] : [0.2, 0.57];
  b.blob(0, y, z, 0.05, looks ? 0.055 : 0.11, looks ? 0.12 : 0.055, { tilt: [looks ? 0.35 : -0.35, 0, 0] });
  for (const s of [1, -1]) b.blob(s * 0.085, y + (looks ? 0.03 : 0.09), z - 0.07, 0.06, 0.018, 0.032, { tilt: [0, 0, -s * 0.5] });
  legs(
    b,
    [
      [0.11, 0.21, 1],
      [-0.11, 0.21, -1],
      [0.11, -0.28, 1.6],
      [-0.11, -0.28, -1.6],
    ],
    0.46,
    0.03,
    0.036,
    0.02,
  );
  return b.geometry();
}

export function eagleShape() {
  const b = new Shapes();
  b.tint = [0.13, 0.085, 0.05];
  b.place(0, 0, 0);
  b.blob(0, 0, 0, 0.1, 0.09, 0.36, { fine: true });
  b.tint = [0.33, 0.22, 0.1];
  b.blob(0, 0.03, 0.36, 0.06, 0.06, 0.1);
  b.tint = [0.1, 0.065, 0.04];
  b.quad([-0.05, 0, -0.28], [0.05, 0, -0.28], [0.17, 0, -0.66], [-0.17, 0, -0.66], [0, 0, 1, 1]);
  for (const s of [1, -1]) {
    const row = [
        [0.06, 0.2, -0.2],
        [0.42, 0.25, -0.22],
        [0.8, 0.17, -0.22],
        [0.98, 0.09, -0.16],
      ].map(([x, f, k]) => [x * s, f, k]),
      w = (x) => [0, 0, Math.abs(x), 0];
    for (let i = 0; i < 3; i++) {
      const [a, c] = [row[i], row[i + 1]];
      b.quad([a[0], 0, a[2]], [a[0], 0, a[1]], [c[0], 0, c[1]], [c[0], 0, c[2]], [0, 0, 1, 1], [w(a[0]), w(a[0]), w(c[0]), w(c[0])]);
    }
    for (let i = 0; i < 5; i++) {
      const x = 0.9 + i * 0.02,
        z = 0.08 - i * 0.055;
      b.quad(
        [x * s, 0, z - 0.02],
        [x * s, 0, z + 0.02],
        [(1.2 - i * 0.03) * s, 0.03, z - 0.07 - i * 0.05],
        [(1.19 - i * 0.03) * s, 0.03, z - 0.1 - i * 0.05],
        [0, 0, 1, 1],
        [w(1), w(1), w(1.2), w(1.2)],
      );
    }
  }
  return b.geometry();
}
