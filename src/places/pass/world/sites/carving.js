import * as THREE from 'three/webgpu';
import { ball, box, lathe, rod, sheet, tube } from '../../../../world/bazaar/kit/shapes.js';
import { bowl, jar, papers } from '../../../../world/bazaar/goods/pieces.js';
import { STYLES } from '../../../../surfaces/styles.js';
import { fbm, smoothstep } from '../../../../world/landscape/noise.js';
import { CARVING } from '../../sites.js';

const CELL = 0.05,
  RIM = 0.34,
  SUNK = 0.42;

/**
 * The boss of rock that is being smoothed. `panel` is the place on it in metres from the lower left corner, `made` runs
 * from raw rock (0) to finished face (1). The rim curves back into the wall behind.
 */
export function carvedWall(material) {
  const { wide, high } = CARVING,
    across = Math.round((wide + 2 * RIM) / CELL),
    up = Math.round((high + 2 * RIM) / CELL);
  const position = [],
    panel = [],
    made = [],
    index = [];
  for (let j = 0; j <= up; j++) {
    for (let i = 0; i <= across; i++) {
      const u = i * CELL - RIM,
        v = j * CELL - RIM,
        inside = Math.min(u, v, wide - u, high - v) + 0.16 * fbm(u * 2.3, v * 2.3, 3, 8);
      const flat = smoothstep(-0.06, 0.1, inside),
        out = -SUNK * (1 - smoothstep(-RIM, 0.02, inside)) ** 1.5;
      const rough = (1 - flat) * (0.09 * fbm(u * 3.1, v * 3.1, 3, 2) + 0.03);
      position.push(u - wide / 2, v, out + rough);
      panel.push(u, v);
      made.push(flat);
      if (i < across && j < up) {
        const a = j * (across + 1) + i,
          b = a + across + 1;
        index.push(a, a + 1, b + 1, a, b + 1, b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('panel', new THREE.Float32BufferAttribute(panel, 2));
  g.setAttribute('made', new THREE.Float32BufferAttribute(made, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.position.set(CARVING.x, CARVING.y, CARVING.z);
  mesh.rotation.y = CARVING.heading;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'carved wall';
  return mesh;
}

const FRESH = { layer: 'ground', tint: 0xf2e2c8 },
  WOOD = { layer: 'planks', tint: 0xf4dcc0 };

/** What lies at the foot of the wall: tools on a felt, colour for the cord, the drawing, and a season of chips. */
export function buildCarversPlace(k) {
  const { rnd } = k;
  for (let i = 0; i < 260; i++) {
    const x = rnd.around(-0.1, 1.5),
      z = 0.1 + 1.3 * rnd.next() ** 1.4,
      size = 0.01 + 0.045 * rnd.next() ** 3;
    k.detail(ball(size, size * rnd.range(0.3, 0.6), 6, 4, { wobble: 0.35, seed: i }), FRESH, x, -0.004, z, [
      rnd.around(0, 0.4),
      rnd.next() * 6,
      0,
    ]);
  }
  // a beam on two blocks to stand on for the upper lines
  for (const x of [-1.0, 0.75])
    k.solid(box(0.34, 0.34, 0.42, { bevel: 0.03 }), { layer: 'ground', tint: 0xfff4e2 }, x, 0, 0.42, rnd.around(0, 0.2));
  k.solid(box(2.3, 0.07, 0.3, { bevel: 0.01, grain: 'u' }), WOOD, -0.1, 0.34, 0.42, 0.02);

  const felt = k.within(1.75, 0.012, 1.35, 0.35);
  felt.cloth(
    sheet((u, v) => [(u - 0.5) * 1.3, 0.012 + 0.012 * Math.sin(u * 9 + v * 4), (v - 0.5) * 0.85], 12, 8, 1.3, 0.85),
    STYLES.felt,
  );
  mallet(felt, -0.35, 0.03, 0.12, 0.4);
  for (let i = 0; i < 4; i++) chisel(felt, 0.02 + i * 0.075, 0.034, -0.05 + 0.02 * (i % 2), 0.1 * (i - 1.5), 0.17 + 0.02 * i);
  bowl(felt, 0.42, 0.02, 0.2, { r: 0.075, h: 0.05, what: 'madder', peak: 0.1 });
  spool(felt, 0.42, 0.03, -0.2);
  k.detail(
    lathe(
      [
        [0, 0],
        [0.2, 0],
        [0.22, 0.02],
        [0.2, 0.4],
        [0.17, 0.41],
        [0, 0.4],
      ],
      14,
      { wobble: 0.05 },
    ),
    { layer: 'ground', tint: 0xfff4e2 },
    1.5,
    0,
    2.05,
  );
  papers(k, 1.5, 0.41, 2.05, { w: 0.34, d: 0.24, h: 0.012, turn: 0.5 });
  k.detail(ball(0.045, 0.025, 9, 6, { wobble: 0.2, seed: 4 }), FRESH, 1.58, 0.422, 2.0);
  jar(k, 2.35, 0, 0.75, { h: 0.46, kind: 0 });
  // the straight edge leans on the wall
  k.solid(rod([2.05, 0, 0.42], [2.12, 1.9, 0.12], 0.014, 4), WOOD);
  k.collideBox(-0.1, 0.42, 2.4, 0.4);
  k.collideCircle(1.5, 2.05, 0.25);
  k.collideCircle(2.35, 0.75, 0.24);
}

function mallet(k, x, y, z, turn) {
  const m = k.within(x, y, z, turn);
  m.detail(rod([0, 0.045, -0.02], [0, 0.03, 0.27], 0.014, 8), WOOD);
  m.detail(
    tube(
      [
        [-0.075, 0.045, 0],
        [-0.07, 0.045, 0],
        [0.07, 0.045, 0],
        [0.075, 0.045, 0],
      ],
      (t) => 0.046 - 0.004 * Math.abs(t - 0.5),
      12,
    ),
    {
      layer: 'log',
      tint: 0xe8ccaa,
    },
  );
}

/** A stone chisel, its head spread by the blows. */
export function chisel(k, x, y, z, turn, long = 0.19) {
  const c = k.within(x, y, z, turn);
  c.detail(
    tube(
      [
        [0, 0, -long / 2],
        [0, 0, long * 0.25],
        [0, 0, long / 2 - 0.004],
      ],
      (t) => 0.0085 - 0.0015 * t,
      8,
    ),
    STYLES.iron,
  );
  c.detail(box(0.021, 0.0045, 0.035, { bevel: 0.0015 }), STYLES.iron, 0, -0.0022, long / 2 + 0.008);
  c.detail(ball(0.0125, 0.004, 10, 5, { wobble: 0.12, seed: 2 }), STYLES.iron, 0, 0.0, -long / 2, [-Math.PI / 2, 0, 0]);
}

function spool(k, x, y, z) {
  k.detail(rod([x - 0.06, y + 0.022, z], [x + 0.06, y + 0.022, z], 0.009, 7), WOOD);
  const cord = Array.from({ length: 90 }, (_, i) => [
    x - 0.035 + (0.07 * i) / 89,
    y + 0.022 + Math.sin(i * 0.9) * 0.015,
    z + Math.cos(i * 0.9) * 0.015,
  ]);
  k.detail(tube(cord, 0.0022, 4), { layer: 'cloth', tint: 0xa23a28 });
}
