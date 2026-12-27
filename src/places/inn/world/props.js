import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, color, float, mix, mx_noise_float, normalLocal, positionLocal, smoothstep, vec3 } from 'three/tsl';

const lathe = (profile, segments = 56) =>
  new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );
const tube = (points, radius, steps = 40) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), steps, radius, 10);

/** One mesh of several parts; `part` tells the material which is which. */
function joined(parts, material) {
  parts.forEach((geometry, i) => {
    const { count } = geometry.attributes.position;
    geometry.setAttribute('part', new THREE.BufferAttribute(new Float32Array(count).fill(i), 1));
  });
  const mesh = new THREE.Mesh(mergeGeometries(parts), material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
const part = attribute('part', 'float');

/** A cast bronze bell with its clapper and a loop of rope, for the neck of the last camel. */
export function camelBell() {
  const body = lathe(
    [
      [0, 0.112],
      [0.018, 0.111],
      [0.03, 0.104],
      [0.036, 0.09],
      [0.04, 0.07],
      [0.043, 0.069],
      [0.043, 0.064],
      [0.041, 0.062],
      [0.047, 0.03],
      [0.055, 0.008],
      [0.061, 0.002],
      [0.06, 0],
      [0.056, 0.002],
      [0.05, 0.012],
      [0.042, 0.035],
      [0.036, 0.07],
      [0.028, 0.096],
      [0, 0.104],
    ].reverse(),
  );
  const loop = tube(
    Array.from({ length: 13 }, (_, i) => [Math.cos((i / 12) * Math.PI) * 0.014, 0.108 + Math.sin((i / 12) * Math.PI) * 0.022, 0]),
    0.0042,
  );
  const clapper = mergeGeometries([
    tube(
      [
        [0, 0.1, 0],
        [0.004, 0.06, 0],
        [0.012, 0.024, 0],
      ],
      0.0028,
    ),
    new THREE.SphereGeometry(0.011, 20, 14).translate(0.014, 0.014, 0),
  ]);
  const rope = tube(
    [
      [0, 0.126, 0.002],
      [0.03, 0.125, 0.03],
      [0.078, 0.02, 0.06],
      [0.1, 0.006, 0],
      [0.075, 0.006, -0.06],
      [0.03, 0.122, -0.028],
      [0, 0.126, 0.002],
    ],
    0.0052,
    90,
  );
  const material = new THREE.MeshStandardNodeMaterial(),
    isRope = smoothstep(2.4, 2.6, part);
  const cast = mx_noise_float(positionLocal.mul(180)).mul(0.5).add(0.5),
    stained = mx_noise_float(positionLocal.mul(38)).mul(0.5).add(0.5);
  const verdigris = smoothstep(0.55, 0.85, stained).mul(smoothstep(0.075, 0.03, positionLocal.y).mul(0.6).add(0.25));
  const bronze = mix(mix(color(0x9a6a34), color(0x5a3a1c), cast.mul(0.5)), color(0x4f7a68), verdigris.mul(0.7));
  const strands = positionLocal.x.add(positionLocal.y).add(positionLocal.z).mul(620).sin().mul(0.5).add(0.5);
  material.colorNode = mix(bronze, mix(color(0x4a2f1c), color(0xb08a5a), strands), isRope);
  material.metalnessNode = float(0.9).mul(verdigris.mul(0.8).oneMinus()).mul(isRope.oneMinus());
  material.roughnessNode = mix(cast.mul(0.18).add(0.34).add(verdigris.mul(0.4)), float(0.95), isRope);
  return joined([body, loop, clapper, rope], material);
}

/** Chess elephant as Muslim players carved it: a domed piece with two blunt tusks, red-stained ivory. */
export function chessElephant() {
  const body = lathe([
    [0, 0],
    [0.0165, 0],
    [0.0175, 0.002],
    [0.017, 0.006],
    [0.0155, 0.0085],
    [0.0158, 0.022],
    [0.0145, 0.033],
    [0.0105, 0.041],
    [0.005, 0.0455],
    [0, 0.0465],
  ]);
  const tusks = [-1, 1].map((s) =>
    tube(
      [
        [s * 0.0045, 0.034, 0.008],
        [s * 0.0052, 0.038, 0.014],
        [s * 0.0058, 0.0435, 0.0175],
      ],
      0.0034,
      16,
    ),
  );
  const caps = [-1, 1].map((s) => new THREE.SphereGeometry(0.0034, 14, 10).translate(s * 0.0058, 0.0435, 0.0175));
  const material = new THREE.MeshPhysicalNodeMaterial({ clearcoat: 0.35, clearcoatRoughness: 0.35 });
  const grain = mx_noise_float(positionLocal.mul(vec3(260, 60, 260)))
    .mul(0.5)
    .add(0.5);
  const ring = smoothstep(0.0006, 0.0002, positionLocal.y.sub(0.0125).abs()).add(
    smoothstep(0.0006, 0.0002, positionLocal.y.sub(0.0145).abs()),
  );
  const eye = positionLocal.sub(vec3(0, 0.025, 0.0155)).length(),
    dot = smoothstep(0.0009, 0.0006, eye.sub(0.0026).abs());
  const cut = ring.add(dot).clamp(0, 1);
  const stain = mix(color(0x8a2a1c), color(0xb8553a), grain.mul(0.6)),
    worn = smoothstep(0.7, 1, normalLocal.y).mul(0.4);
  material.colorNode = mix(mix(stain, color(0xd8b088), worn), color(0x2a0d08), cut.mul(0.8));
  material.roughnessNode = float(0.38).add(cut.mul(0.4));
  return joined([body, ...tusks, ...caps], material);
}

/** A broken piece of lapis lazuli: flat faces, white calcite, sparks of pyrite. */
export function lapis() {
  const geometry = new THREE.IcosahedronGeometry(0.036, 4),
    { position } = geometry.attributes,
    v = new THREE.Vector3();
  const cuts = [
    [0.8, 0.3, 0.5],
    [-0.7, 0.6, 0.2],
    [0.1, 0.9, -0.5],
    [-0.4, -0.2, 0.9],
    [0.5, -0.4, -0.8],
    [-0.9, -0.3, -0.4],
    [0.2, 0.7, 0.7],
    [0.9, -0.2, -0.2],
  ].map((n, i) => ({ n: new THREE.Vector3(...n).normalize(), d: 0.0255 + 0.0016 * ((i * 5) % 4) }));
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    for (const { n, d } of cuts) v.addScaledVector(n, -Math.max(0, v.dot(n) - d));
    v.y = Math.max(v.y, -0.017);
    v.multiplyScalar(1 + 0.02 * Math.sin(v.x * 420) * Math.sin(v.z * 380 + 1));
    position.setXYZ(i, v.x * 1.25, v.y, v.z);
  }
  geometry.translate(0, 0.017, 0);
  geometry.computeVertexNormals();
  const material = new THREE.MeshPhysicalNodeMaterial({ clearcoat: 0.3, clearcoatRoughness: 0.3 });
  const cloud = mx_noise_float(positionLocal.mul(70)).mul(0.5).add(0.5),
    fine = mx_noise_float(positionLocal.mul(330)).mul(0.5).add(0.5);
  const vein = smoothstep(0.045, 0.01, mx_noise_float(positionLocal.mul(vec3(46, 88, 40)).add(3)).abs()).mul(smoothstep(0.45, 0.75, cloud));
  const pyrite = smoothstep(0.76, 0.82, mx_noise_float(positionLocal.mul(540)).mul(0.5).add(0.5)).mul(smoothstep(0.35, 0.6, cloud));
  const blue = mix(color(0x0a1a66), color(0x2348b4), cloud.mul(0.7).add(fine.mul(0.3)));
  material.colorNode = mix(mix(blue, color(0xc8cede), vein.mul(0.75)), color(0xe0b050), pyrite);
  material.metalnessNode = pyrite;
  material.roughnessNode = float(0.42).add(fine.mul(0.2)).sub(pyrite.mul(0.15));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
