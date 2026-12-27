import * as THREE from 'three/webgpu';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { random } from '../../world/landscape/noise.js';

const { cos, sin, max, min, PI } = Math;
const MIDDLE = [0.47, -0.36],
  TOP = 1.985; // the goat stands here, on the one level face
const DIP = [0.1, 0.045]; // how much the beds rise per metre along x and z
/** Outline of the whole rock at its foot: distance from the middle in twelve directions. No side is parallel to another. */
const OUTLINE = [0.98, 0.86, 0.72, 0.66, 0.6, 0.7, 0.86, 0.82, 0.9, 0.84, 0.96, 1.02];
/**
 * Beds from the ground up: thickness, how far the outline has shrunk, a crack (its direction and place) and what has
 * broken away: beyond this distance in that direction nothing is left.
 */
const BEDS = [
  { thick: 0.5, size: 1.0, crack: [0.5, 0.1] },
  { thick: 0.16, size: 0.93 },
  { thick: 0.07, size: 0.97 },
  { thick: 0.42, size: 0.9, crack: [2.0, -0.12], gone: [0.35, 0.6] },
  { thick: 0.11, size: 0.84, gone: [0.35, 0.44] },
  { thick: 0.34, size: 0.8, crack: [0.9, 0.16], gone: [0.3, 0.42] },
  { thick: 0.06, size: 0.75, gone: [0.3, 0.36] },
  { thick: 0.45, size: 0.74, gone: [0.42, 0.38] },
];
/** Pieces lying about: x, z, size. */
const FALLEN = [
  [1.42, 0.2, 0.3],
  [1.12, 0.62, 0.17],
  [1.72, 0.52, 0.12],
  [-0.45, -0.95, 0.24],
  [0.42, 0.62, 0.08],
  [0.02, 0.7, 0.05],
  [1.36, 0.78, 0.06],
  [2.0, 0.24, 0.07],
];

/** What is left of a convex outline on the near side of a line: direction and distance. */
function cut(shape, angle, at) {
  const c = cos(angle),
    s = sin(angle),
    out = [],
    far = ([x, z]) => x * c + z * s - at;
  shape.forEach((p, i) => {
    const q = shape[(i + 1) % shape.length],
      a = far(p),
      b = far(q);
    if (a <= 0) out.push(p);
    if (a < 0 !== b < 0) out.push([p[0] + (q[0] - p[0]) * (a / (a - b)), p[1] + (q[1] - p[1]) * (a / (a - b))]);
  });
  return out;
}

/**
 * The goat's rock: tilted beds, cracked through and broken back on one side, in the gorge's own stone.
 * material: that of the fallen blocks. It reads the place in the unbroken rock (rest), the turn since (spin) and the
 * height above the ground (high).
 */
export function createOutcrop(material, heading) {
  const r = random(61),
    position = [],
    normal = [],
    rest = [],
    spin = [],
    high = [];
  const lies = new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, heading),
    full = new THREE.Quaternion(),
    a = new THREE.Vector3(),
    n = new THREE.Vector3();

  function add(points, turn = null, place = null) {
    const hull = new ConvexGeometry(points),
      P = hull.attributes.position,
      N = hull.attributes.normal;
    full.copy(lies);
    if (turn) full.multiply(turn);
    for (let i = 0; i < P.count; i++) {
      a.fromBufferAttribute(P, i);
      n.fromBufferAttribute(N, i);
      rest.push(a.x, a.y - a.x * DIP[0] - a.z * DIP[1], a.z);
      spin.push(full.x, full.y, full.z, full.w);
      if (turn) {
        a.applyQuaternion(turn).add(place);
        n.applyQuaternion(turn);
      }
      position.push(a.x, a.y, a.z);
      normal.push(n.x, n.y, n.z);
      high.push(max(0, a.y));
    }
  }

  let y = TOP - BEDS.reduce((sum, { thick }) => sum + thick, 0);
  BEDS.forEach(({ thick, size, crack, gone }, bed) => {
    let shape = OUTLINE.map((d, i) => {
      const t = (i / 12) * 2 * PI,
        q = d * size * r.range(0.95, 1.04);
      return [cos(t) * q, sin(t) * q];
    });
    if (gone) shape = cut(shape, ...gone);
    const pieces = crack ? [cut(shape, crack[0], crack[1] - 0.007), cut(shape, crack[0] + PI, -crack[1] - 0.007)] : [shape],
      last = bed === BEDS.length - 1;
    for (const piece of pieces) {
      const slip = pieces.length > 1 ? [r.range(-0.025, 0.025), r.range(-0.025, 0.025)] : [0, 0],
        points = [];
      for (const [x, z] of piece) {
        const d = Math.hypot(x, z),
          lean = r.range(-0.03, 0.03),
          chip = r() < 0.3 ? r.range(0.05, 0.12) : r.range(0.008, 0.03);
        for (const upper of [false, true]) {
          const k = 1 + ((upper ? -1 : 1) * lean) / d,
            level = upper ? y + thick : y,
            slope = last && upper ? 0 : x * DIP[0] + z * DIP[1];
          const put = (reach, h) =>
            points.push(new THREE.Vector3(MIDDLE[0] + slip[0] + x * reach, h + slope, MIDDLE[1] + slip[1] + z * reach));
          put(k, level + (upper ? -1 : 1) * min(chip, thick * 0.4));
          put(k - chip / d, level); // the edge is knocked off, more at some corners
        }
      }
      add(points);
    }
    y += thick;
  });
  for (const [x, z, size] of FALLEN) {
    const points = Array.from({ length: 15 }, () =>
      new THREE.Vector3(r.range(-1, 1), 0, r.range(-0.8, 0.8))
        .normalize()
        .multiplyScalar(size * r.range(0.75, 1.05))
        .setY(size * r.pick([-0.42, 0.4, r.range(-0.3, 0.3)])),
    );
    add(
      points,
      new THREE.Quaternion().setFromEuler(new THREE.Euler(r.range(-0.4, 0.4), r() * 6.3, r.range(-0.4, 0.4))),
      new THREE.Vector3(x, size * 0.24, z),
    );
  }

  const g = new THREE.BufferGeometry();
  for (const [name, size, data] of [
    ['position', 3, position],
    ['normal', 3, normal],
    ['rest', 3, rest],
    ['spin', 4, spin],
    ['high', 1, high],
  ])
    g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  const mesh = new THREE.Mesh(g, material);
  mesh.name = 'outcrop';
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
