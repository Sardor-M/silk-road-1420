import * as THREE from 'three/webgpu';
import {
  abs,
  attribute,
  cameraPosition,
  cross,
  dot,
  exp,
  float,
  fract,
  fwidth,
  length,
  max,
  min,
  mix,
  mx_noise_float,
  normalize,
  normalView,
  positionLocal,
  positionViewDirection,
  positionWorld,
  sin,
  smoothstep,
  step,
  time,
  uv,
  vec3,
} from 'three/tsl';

/** Metal and wax share one material, told apart by a number on each vertex, so all fittings of a zone are one draw. */
const KINDS = ['iron', 'brass', 'engraved', 'wax', 'cloth'];
export const isFitting = (name) => KINDS.includes(name);

/** Joins the fitting sheets of one builder into a single geometry with a `kind` attribute. */
export function joinFittings(builder) {
  const parts = [...builder.sheets].filter(([name, s]) => isFitting(name) && s.index.length),
    index = [],
    kind = [],
    out = { position: [], normal: [], uv: [], shade: [] };
  if (!parts.length) return null;
  for (const [name, sheet] of parts) {
    const g = sheet.geometry(),
      at = kind.length,
      k = KINDS.indexOf(name);
    for (const key in out) for (const v of g.attributes[key].array) out[key].push(v);
    for (let i = 0; i < sheet.count; i++) kind.push(k);
    for (const i of sheet.index) index.push(at + i);
  }
  const g = new THREE.BufferGeometry();
  for (const [key, size] of [
    ['position', 3],
    ['normal', 3],
    ['uv', 2],
    ['shade', 1],
  ]) {
    g.setAttribute(key, new THREE.Float32BufferAttribute(out[key], size));
  }
  g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1));
  g.setIndex(new THREE.Uint32BufferAttribute(index, 1));
  return g;
}

/** Eight-pointed star (two crossed squares) in cells of 1 x 1: distance from the centre of the cell. */
const cell = () => fract(uv()).sub(0.5);
const starSize = (p) => min(max(abs(p.x), abs(p.y)), abs(p.x).add(abs(p.y)).mul(Math.SQRT1_2));
const inside = (d) => {
  const w = fwidth(d).max(1e-4);
  return smoothstep(w, w.negate(), d);
}; // 1 where d < 0, one pixel soft

function metals(lampLevel) {
  const kind = attribute('kind', 'float'),
    is = (name) => step(abs(kind.sub(KINDS.indexOf(name))), 0.5);
  const m = new THREE.MeshStandardNodeMaterial();
  const p = cell(),
    d = starSize(p),
    corner = abs(p.x).add(abs(p.y)).sub(1).abs();
  // silver-pale interlace on a dark ground, as on inlaid brass of the period
  const inlay = max(inside(abs(d.sub(0.37)).sub(0.035)), max(inside(d.sub(0.15)), inside(corner.sub(0.13))));
  const tarnish = mx_noise_float(positionWorld.mul(9)).mul(0.5).add(0.5);
  const brass = mix(vec3(0.5, 0.29, 0.085), vec3(0.62, 0.39, 0.13), tarnish);
  m.colorNode = vec3(0.012, 0.01, 0.009)
    .mul(is('iron'))
    .add(brass.mul(is('brass')))
    .add(mix(vec3(0.05, 0.03, 0.014), vec3(0.72, 0.53, 0.26), inlay).mul(is('engraved')))
    .add(vec3(0.8, 0.66, 0.42).mul(is('wax')));
  m.metalnessNode = is('iron')
    .mul(0.6)
    .add(is('brass'))
    .add(is('engraved').mul(mix(float(0.4), float(1), inlay)));
  m.roughnessNode = is('iron')
    .mul(0.55)
    .add(is('brass').mul(tarnish.mul(0.16).add(0.24)))
    .add(is('engraved').mul(mix(float(0.7), float(0.28), inlay)))
    .add(is('wax').mul(0.45));
  m.emissiveNode = vec3(1.0, 0.45, 0.13).mul(is('wax')).mul(lampLevel).mul(0.4);
  m.aoNode = attribute('shade', 'float');
  return { m, is };
}

/** For everything that stands or hangs still. */
export const createFittingMaterial = (lampLevel) => metals(lampLevel).m;

/** All lanterns in one draw. The light shows softly through the waxed cloth. */
export function createLanterns(model, feet, lampLevel) {
  const source = joinFittings(model),
    g = new THREE.InstancedBufferGeometry();
  g.setIndex(source.index);
  for (const k in source.attributes) g.setAttribute(k, source.attributes[k]);
  g.instanceCount = feet.length;
  g.setAttribute('foot', new THREE.InstancedBufferAttribute(new Float32Array(feet.flatMap((p, i) => [...p, i * 2.4])), 4));
  const { m, is } = metals(lampLevel),
    foot = attribute('foot', 'vec4');
  m.positionNode = positionLocal.add(foot.xyz);

  // brighter where the eye looks straight at the wick behind the cloth
  const heart = foot.xyz.add(vec3(0, 0.3, 0)),
    ray = normalize(positionWorld.sub(cameraPosition));
  const near = length(cross(heart.sub(cameraPosition), ray)),
    hot = exp(near.mul(near).mul(-60)),
    cloth = is('cloth');
  const pulse = sin(time.mul(7.3).add(foot.w.mul(5)))
    .mul(0.04)
    .add(sin(time.mul(2.9).add(foot.w)).mul(0.05))
    .add(1);
  m.colorNode = m.colorNode.add(vec3(0.68, 0.6, 0.45).mul(cloth));
  m.roughnessNode = m.roughnessNode.add(cloth.mul(0.8));
  m.emissiveNode = mix(vec3(0.62, 0.34, 0.14), vec3(1.0, 0.68, 0.36), hot)
    .mul(hot.mul(1.3).add(0.35))
    .mul(pulse)
    .mul(lampLevel)
    .mul(cloth);
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'madrasa-lanterns';
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Thin blown glass; `shade` near 1 is a burning oil lamp, near 0 a clear candle shade. */
export function createGlass(lampLevel) {
  const m = new THREE.MeshStandardNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    roughness: 0.08,
    metalness: 0,
  });
  const lamp = smoothstep(0.2, 0.45, attribute('shade', 'float')),
    rim = float(1)
      .sub(abs(dot(normalView, positionViewDirection)))
      .pow(2.2);
  // a burning lamp is seen by its own light: pale glass so close to the lights of the vault would turn white
  m.colorNode = mix(vec3(0.75, 0.8, 0.74), vec3(0.09, 0.06, 0.03), lamp);
  m.opacityNode = rim.mul(0.55).add(0.07).add(lamp.mul(0.2)).min(1);
  const warm = mix(vec3(1.0, 0.52, 0.16), vec3(0.95, 0.3, 0.06), rim).mul(lamp.mul(0.7).add(0.1));
  m.emissiveNode = warm.mul(lampLevel);
  return m;
}
