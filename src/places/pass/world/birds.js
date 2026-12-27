import * as THREE from 'three/webgpu';
import {
  attribute,
  cameraViewMatrix,
  mix,
  normalLocal,
  positionGeometry,
  positionLocal,
  sin,
  smoothstep,
  time,
  transformDirection,
  vec3,
} from 'three/tsl';

/** Centre, height, radius and speed of every circle. */
const VULTURES = [
  [-2, 88, -262, 34, 0.085],
  [18, 97, -238, 46, -0.07],
  [6, 80, -285, 26, 0.1],
  [-24, 46, -418, 24, 0.12],
  [2, 62, -404, 34, -0.09],
];
const CROWS = Array.from({ length: 9 }, (_, i) => [
  [-24, 24, -40][i % 3] + i * 1.7,
  30 + ((i * 7) % 13),
  [-185, -205, -262][i % 3] + i,
  8 + ((i * 5) % 9),
  (i % 2 ? 0.42 : -0.36) * (1 + 0.04 * i),
]);
const FINGERS = 6;

/** A soaring bird, half a metre long: x runs along the wings, z ahead. Colour is how pale a feather is. */
function shape() {
  const position = [],
    pale = [],
    index = [];
  const strip = (rows, shade) => {
    const first = position.length / 3,
      across = rows[0].length / 3;
    rows.forEach((row, i) => {
      position.push(...row);
      for (let k = 0; k < across; k++) {
        pale.push(shade(i, k));
        if (!i || !k) continue;
        const a = first + i * across + k;
        index.push(a, a - 1, a - across - 1, a, a - across - 1, a - across);
      }
    });
  };
  // body: from the bill over the ruff to the fanned tail
  const along = [
    [0.47, 0.01, 0.02],
    [0.43, 0.035, 0.045],
    [0.35, 0.04, 0.05],
    [0.29, 0.085, 0.08],
    [0.1, 0.11, 0.1],
    [-0.12, 0.085, 0.07],
    [-0.24, 0.07, 0.03],
  ];
  strip(
    along.map(([z, w, h]) =>
      [0, 1, 2, 3, 4, 5, 6].flatMap((i) => [Math.cos((i * Math.PI) / 3) * w, Math.sin((i * Math.PI) / 3) * h - 0.02, z]),
    ),
    (i) => (i < 4 ? 0.8 : 0.25),
  );
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) * 0.13,
      c = Math.sin(a),
      d = Math.cos(a),
      side = 0.03;
    strip(
      [
        [c * 0.15 - side, 0, -0.17, c * 0.15 + side, 0, -0.17],
        [c * 0.52 - side, -0.004 * i, -0.17 - d * 0.36, c * 0.52 + side, -0.004 * i, -0.17 - d * 0.36],
      ],
      () => 0,
    );
  }
  for (const s of [1, -1]) {
    const wing = [
      [0.07, 0.17, -0.16],
      [0.28, 0.235, -0.2],
      [0.52, 0.24, -0.19],
      [0.74, 0.2, -0.17],
      [0.92, 0.165, -0.13],
    ];
    strip(
      wing.map(([x, front, back]) => [s * x, 0, front, s * x, 0.012, front * 0.55 + back * 0.45, s * x, 0, back]),
      (i, k) => [0.35, 0.75, 0][k],
    );
    for (let f = 0; f < FINGERS; f++) {
      const z = 0.15 - f * 0.05,
        long = 1.3 - Math.abs(f - 1.6) * 0.055,
        back = z - 0.05 - f * 0.028;
      strip(
        [
          [s * 0.86, 0, z, s * 0.86, 0, z - 0.055],
          [s * (long - 0.12), 0.01, (z + back) / 2 + 0.014, s * (long - 0.12), 0.01, (z + back) / 2 - 0.02],
          [s * long, 0.03, back + 0.006, s * long, 0.03, back - 0.006],
        ],
        () => 0,
      );
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('pale', new THREE.Float32BufferAttribute(pale, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Vultures that ride the warm air over the cliffs without a beat, and crows about their ledges. */
export function createBirds() {
  const make =
    (size, flap) =>
    ([x, y, z, r, turn], i) => ({ x, y, z, r, turn, size, flap, phase: i * 2.1 });
  const birds = [...VULTURES.map(make(1.05, 0.08)), ...CROWS.map(make(0.36, 1))],
    g = shape();
  g.setAttribute('beat', new THREE.InstancedBufferAttribute(Float32Array.from(birds.flatMap((b) => [b.flap, b.phase])), 2));
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.85 });
  const beat = attribute('beat', 'vec2'),
    wing = positionGeometry.x.abs(),
    crow = smoothstep(0.4, 0.6, beat.x);
  const stroke = sin(time.mul(9).add(beat.y.mul(5))).mul(smoothstep(-0.2, 0.5, sin(time.mul(0.8).add(beat.y.mul(3)))));
  m.positionNode = positionLocal.add(vec3(0, wing.mul(wing).mul(0.13).add(wing.mul(stroke).mul(beat.x).mul(0.38)), 0));
  m.normalNode = transformDirection(normalLocal, cameraViewMatrix);
  m.colorNode = mix(mix(vec3(0.028, 0.021, 0.017), vec3(0.21, 0.15, 0.09), attribute('pale', 'float')), vec3(0.012), crow);
  const mesh = new THREE.InstancedMesh(g, m, birds.length);
  mesh.name = 'birds';
  mesh.userData.moves = true;
  mesh.frustumCulled = false;

  const matrix = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler(0, 0, 0, 'YXZ'),
    p = new THREE.Vector3(),
    s = new THREE.Vector3();
  return {
    object: mesh,
    update(t) {
      birds.forEach((b, i) => {
        const a = b.phase + t * b.turn,
          r = b.r * (1 + 0.22 * Math.sin(t * 0.13 + b.phase)),
          way = Math.sign(b.turn);
        p.set(b.x + Math.cos(a) * r, b.y + 2.5 * Math.sin(t * 0.21 + b.phase * 2), b.z + Math.sin(a) * r * 0.85);
        e.set(0, Math.atan2(-Math.sin(a) * way, Math.cos(a) * way), -0.36 * way);
        mesh.setMatrixAt(i, matrix.compose(p, q.setFromEuler(e), s.setScalar(b.size)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
