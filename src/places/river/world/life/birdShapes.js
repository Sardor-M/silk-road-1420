import * as THREE from 'three/webgpu';
import { ball, lathe, tube } from '../../../../world/bazaar/kit/shapes.js';

const WHITE = [0.8, 0.78, 0.74],
  DARK = [0.035, 0.032, 0.03],
  BILL = [0.55, 0.36, 0.06];

/** Collects simple shapes into one. */
class Joined {
  position = [];
  normal = [];
  color = [];
  index = [];

  add(shape, color) {
    const first = this.position.length / 3;
    this.position.push(...shape.p);
    this.normal.push(...shape.n);
    if (color) for (let i = 0; i < shape.p.length / 3; i++) this.color.push(...color);
    this.index.push(...shape.i.map((corner) => corner + first));
  }

  into(geometry) {
    for (const name of ['position', 'normal', 'color']) {
      if (this[name].length) geometry.setAttribute(name, new THREE.Float32BufferAttribute(this[name], 3));
    }
    geometry.setIndex(this.index);
    return geometry;
  }
}

/** Runs change(y, z) → [y, z] over every corner. */
function bend(shape, change) {
  for (let k = 0; k < shape.p.length; k += 3) [shape.p[k + 1], shape.p[k + 2]] = change(shape.p[k + 1], shape.p[k + 2]);
  return shape;
}

function flyingBody(long, neck) {
  const body = lathe(
    [
      [0, -long * 0.5],
      [0.02, -long * 0.42],
      [0.052, -long * 0.12],
      [0.056, long * 0.1],
      [0.03, long * 0.3],
      [0.018, long * 0.36],
      [0.018, long * 0.36 + neck],
      [0.026, long * 0.4 + neck],
      [0.01, long * 0.47 + neck],
      [0, long * 0.56 + neck],
    ],
    7,
  );
  // turned on its side, which also turns the triangles round
  bend(body, (y, z) => [z, y]);
  for (let k = 0; k < body.n.length; k += 3) [body.n[k + 1], body.n[k + 2]] = [body.n[k + 2], body.n[k + 1]];
  body.i.reverse();
  return body;
}

function wing(side, long, reach, chord) {
  const z = long * 0.12,
    shape = { p: [], n: [], i: [] };
  // distance from the body, front edge, back edge
  const ribs = [
    [0.03, z + chord * 0.45, z - chord * 0.6],
    [reach * 0.45, z + chord * 0.6, z - chord * 0.45],
    [reach * 0.8, z + chord * 0.3, z - chord * 0.42],
    [reach, z - chord * 0.18, z - chord * 0.35],
  ];
  for (const [x, front, back] of ribs) {
    shape.p.push(side * x, 0.02, front, side * x, 0.02, back);
    shape.n.push(0, 1, 0, 0, 1, 0);
  }
  for (let k = 0; k < 6; k += 2) shape.i.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  return shape;
}

/** A flying bird seen from any side: slim body, tail, and two wings in two joints. */
export function flier({ neck = 0.1, long = 0.5, wing: reach = 0.5, chord = 0.17, legs = 0 }) {
  const bird = new Joined(),
    tail = [-long * 0.4, -long * 0.66];
  bird.add(flyingBody(long, neck));
  for (const side of [-1, 1]) bird.add(wing(side, long, reach, chord));
  bird.add({
    p: [0.02, 0, tail[0], -0.02, 0, tail[0], -0.06, 0, tail[1], 0.06, 0, tail[1]],
    n: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    i: [0, 1, 2, 0, 2, 3],
  });
  if (legs)
    bird.add(
      tube(
        [
          [0, -0.01, -long * 0.45],
          [0, -0.02, -long * 0.45 - legs],
        ],
        0.007,
        4,
      ),
    );
  return bird.into(new THREE.InstancedBufferGeometry());
}

/** An egret standing in the water, one leg after the other, neck in an S. */
export function stander() {
  const bird = new Joined(),
    slant = 1.05,
    cos = Math.cos(slant),
    sin = Math.sin(slant);
  bird.add(
    bend(ball(0.085, 0.2, 14, 10), (y, z) => [0.56 + (y - 0.2) * cos - z * sin * 0.9, (y - 0.2) * sin + z * cos]),
    WHITE,
  );
  const neck = [
    [0, 0.62, 0.13],
    [0, 0.7, 0.22],
    [0, 0.8, 0.2],
    [0, 0.9, 0.15],
    [0, 0.97, 0.19],
  ];
  bird.add(
    tube(neck, (t) => 0.036 - 0.019 * t, 9),
    WHITE,
  );
  bird.add(
    bend(ball(0.024, 0.036, 9, 7), (y, z) => [0.975 + z, 0.17 + y]),
    WHITE,
  );
  bird.add(
    tube(
      [
        [0, 0.975, 0.23],
        [0, 0.96, 0.35],
      ],
      (t) => 0.011 - 0.009 * t,
      6,
    ),
    BILL,
  );
  for (const x of [-0.035, 0.035])
    bird.add(
      tube(
        [
          [x, 0.48, 0],
          [x, 0.25, -0.86 * x],
          [x, -0.1, 0.86 * x],
        ],
        0.008,
        6,
      ),
      DARK,
    );
  bird.add(
    tube(
      [
        [0, 0.52, -0.14],
        [0, 0.44, -0.27],
      ],
      (t) => 0.05 - 0.04 * t,
      7,
    ),
    WHITE,
  );
  return bird.into(new THREE.BufferGeometry());
}
