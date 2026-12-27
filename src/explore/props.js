import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { color, float, mix, mx_noise_float, positionLocal, smoothstep } from 'three/tsl';

const lathe = (profile, segments = 48) =>
  new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );

/** Moves every vertex by fn(x, y, z) -> height, for things made by hand. */
function dent(geometry, fn) {
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) position.setY(i, position.getY(i) + fn(position.getX(i), position.getY(i), position.getZ(i)));
  geometry.computeVertexNormals();
  return geometry;
}

let crust = null; // one for all loaves
function crustMaterial() {
  const material = new THREE.MeshStandardNodeMaterial();
  const patches = mx_noise_float(positionLocal.mul(70)).mul(0.5).add(0.5),
    risen = smoothstep(0.012, 0.03, positionLocal.y);
  const baked = mix(color(0xd9a860), color(0x9a5a22), risen.mul(0.75).add(patches.mul(0.35)).clamp(0, 1));
  material.colorNode = mix(baked, color(0x5b3014), smoothstep(0.8, 0.95, patches).mul(risen));
  material.roughnessNode = float(0.62).sub(risen.mul(0.2));
  return material;
}

/** A round loaf from the clay oven: thick rim, stamped middle, browned where it rose. */
export function flatBread(radius = 0.085) {
  const r = radius;
  const rim = [
    [0, 0.01],
    [0.5, 0.011],
    [0.62, 0.02],
    [0.78, 0.031],
    [0.92, 0.026],
    [1, 0.012],
    [0.96, 0.002],
    [0.7, 0],
    [0, 0],
  ];
  const stamp = (x, y, z) => {
    const middle = Math.max(0, 1 - Math.hypot(x, z) / (0.55 * r));
    return y > 0.006 ? 0.0022 * Math.sin(x * 330) * Math.sin(z * 330) * middle : 0;
  };
  const geometry = dent(lathe(rim.map(([x, y]) => [x * r, y]).reverse(), 72), stamp);
  crust ??= crustMaterial();
  const mesh = new THREE.Mesh(geometry, crust);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function cast(mesh) {
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** A thrown and glazed bowl. The glaze pools darker toward the foot and thins to clay on the rim. */
export function glazedBowl({ radius = 0.055, height = 0.034, glaze = 0x1d8f97 } = {}) {
  const wall = 0.0032,
    outer = [
      [0.42, 0],
      [0.44, 0.1],
      [0.66, 0.24],
      [0.88, 0.58],
      [0.99, 0.95],
      [1, 1],
    ];
  const inside = outer
    .slice(1)
    .reverse()
    .map(([r, y]) => [r * radius - wall, Math.max(wall * 1.6, y * height - (y < 1 ? 0 : 0.0006))]);
  const geometry = lathe([[0, 0.0008], ...outer.map(([r, y]) => [r * radius, y * height]), ...inside, [0, wall * 1.6]], 64);
  const material = new THREE.MeshPhysicalNodeMaterial({ clearcoat: 0.7, clearcoatRoughness: 0.12 });
  const up = positionLocal.y.div(height),
    speckle = mx_noise_float(positionLocal.mul(420)),
    clay = color(0xa9683f);
  const depth = mix(color(glaze).mul(0.45), color(glaze), smoothstep(0, 0.7, up)).mul(speckle.mul(0.1).add(1));
  const bare = smoothstep(0.93, 1, up.add(speckle.mul(0.02)))
    .mul(0.8)
    .max(smoothstep(0.13, 0.07, up));
  material.colorNode = mix(depth, clay, bare);
  material.roughnessNode = mix(float(0.22), float(0.8), bare);
  return cast(new THREE.Mesh(geometry, material));
}

/** Dried saffron: hundreds of curled threads in a low heap, dark red with a few pale ends. */
export function saffron({ radius = 0.042, height = 0.022, threads = 1100, seed = 5 } = {}) {
  let state = seed;
  const random = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  const parts = [],
    shade = new THREE.Color();
  const paint = (geometry) => {
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let v = 0; v < colors.length; v += 3) shade.toArray(colors, v);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(geometry);
  };
  shade.setHSL(0.005, 0.9, 0.05);
  paint(
    lathe(
      [1, 0.8, 0.5, 0.2, 0].map((r) => [r * radius * 0.94, height * (1 - r * r) * 0.72]),
      32,
    ),
  );
  for (let i = 0; i < threads; i++) {
    const r = Math.sqrt(random()) * radius * 0.92,
      a = random() * Math.PI * 2;
    const way = random() * Math.PI * 2,
      length = 0.009 + random() * 0.01;
    const y = height * (1 - (r / radius) ** 2) * (0.35 + 0.65 * random()),
      lift = (random() - 0.35) * 0.006;
    const point = (t, side) =>
      new THREE.Vector3(
        Math.cos(a) * r + (Math.cos(way) * (t - 0.5) - Math.sin(way) * side * 0.25 * Math.sin(Math.PI * t)) * length,
        y + lift * Math.sin(Math.PI * t),
        Math.sin(a) * r + (Math.sin(way) * (t - 0.5) + Math.cos(way) * side * 0.25 * Math.sin(Math.PI * t)) * length,
      );
    const curl = random() * 2 - 1,
      curve = new THREE.CatmullRomCurve3([0, 0.35, 0.7, 1].map((t) => point(t, curl)));
    const tube = new THREE.TubeGeometry(curve, 4, 0.00025 + random() * 0.0002, 4);
    shade.setHSL(0.005 + random() * 0.02, 0.92, 0.1 + random() * 0.09);
    if (random() < 0.05) shade.setHSL(0.07, 0.85, 0.3);
    paint(tube);
  }
  return cast(new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.62 })));
}
