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
  vec2,
  vec3,
} from 'three/tsl';

/** Metal and wax share one material, told apart by a number on each vertex, so all fittings of a zone are one draw. */
const KINDS = ['iron', 'brass', 'engraved', 'wax', 'pierced'];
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
  return { m, is, star: d, corner };
}

/** For everything that stands or hangs still. */
export const createFittingMaterial = (lampLevel) => metals(lampLevel).m;

/** All lanterns in one draw. The light shows through cut stars. */
export function createLanterns(model, feet, lampLevel) {
  const source = joinFittings(model),
    g = new THREE.InstancedBufferGeometry();
  g.setIndex(source.index);
  for (const k in source.attributes) g.setAttribute(k, source.attributes[k]);
  g.instanceCount = feet.length;
  g.setAttribute('foot', new THREE.InstancedBufferAttribute(new Float32Array(feet.flatMap((p, i) => [...p, i * 2.4])), 4));
  const { m, is, star, corner } = metals(lampLevel),
    foot = attribute('foot', 'vec4');
  m.positionNode = positionLocal.add(foot.xyz);

  const hole = max(inside(star.sub(0.3)), inside(corner.sub(0.19))).mul(is('pierced'));
  // brighter where the eye looks straight through to the wick
  const heart = foot.xyz.add(vec3(0, 0.3, 0)),
    ray = normalize(positionWorld.sub(cameraPosition));
  const near = length(cross(heart.sub(cameraPosition), ray)),
    hot = exp(near.mul(near).mul(-75));
  const pulse = sin(time.mul(7.3).add(foot.w.mul(5)))
    .mul(0.04)
    .add(sin(time.mul(2.9).add(foot.w)).mul(0.05))
    .add(1);
  const light = mix(vec3(1.0, 0.36, 0.085), vec3(1.0, 0.62, 0.27), hot)
    .mul(hot.mul(6.5).add(1.7))
    .mul(pulse)
    .mul(lampLevel);
  m.colorNode = mix(m.colorNode.add(vec3(0.55, 0.33, 0.1).mul(is('pierced'))), vec3(0.16, 0.1, 0.05), hole);
  m.metalnessNode = mix(m.metalnessNode.add(is('pierced')), float(0), hole);
  m.roughnessNode = mix(m.roughnessNode.add(is('pierced').mul(0.32)), float(0.15), hole);
  m.emissiveNode = light.mul(hole).mul(0.8);
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'madrasa-lanterns';
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Thin blown glass with cobalt and gold enamel; `shade` near 1 is a burning oil lamp, near 0 a clear candle shade. */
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
  const d = starSize(cell()),
    enamel = inside(abs(d.sub(0.36)).sub(0.045)).mul(lamp),
    gold = inside(d.sub(0.13)).mul(lamp);
  // a burning lamp is seen by its own light: pale glass so close to the lights of the vault would turn white
  const body = mix(vec3(0.75, 0.8, 0.74), vec3(0.09, 0.05, 0.02), lamp);
  m.colorNode = mix(mix(body, vec3(0.02, 0.06, 0.3), enamel), mix(vec3(0.75, 0.48, 0.14), vec3(0.2, 0.11, 0.03), lamp), gold);
  m.opacityNode = max(rim.mul(0.55).add(0.07), max(enamel, gold).mul(0.85)).add(lamp.mul(0.34)).min(1);
  const warm = mix(vec3(1.0, 0.52, 0.16), vec3(0.95, 0.3, 0.06), rim)
    .mul(lamp.mul(0.7).add(0.1))
    .mul(float(1).sub(enamel.mul(0.8)));
  m.emissiveNode = warm.mul(lampLevel);
  return m;
}

/** Faint net of star-shaped shadow that a pierced lantern throws on the ground beneath it. */
export function createStarShadows(spots, lampLevel) {
  const R = 4.6,
    base = new THREE.PlaneGeometry(2 * R, 2 * R).rotateX(-Math.PI / 2),
    g = new THREE.InstancedBufferGeometry();
  g.setIndex(base.index);
  for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, base.getAttribute(k));
  g.instanceCount = spots.length;
  g.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(spots.flat()), 3));
  const m = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    color: 0x000000,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  m.positionNode = positionLocal.add(attribute('spot', 'vec3'));
  // star cells grow with distance, as a shadow does, so they are laid out on log(radius)
  const p = uv()
      .sub(0.5)
      .mul(2 * R),
    far = length(p),
    k = 20 / (2 * Math.PI);
  const q = fract(vec2(p.y.atan(p.x), far.max(0.05).log()).mul(k)).sub(0.5),
    soft = far.mul(0.012).add(0.025);
  const bright = smoothstep(soft, soft.negate(), starSize(q).sub(0.31));
  const reach = smoothstep(0.4, 0.95, far).mul(smoothstep(R, 1.4, far));
  m.opacityNode = bright.oneMinus().mul(reach).mul(0.5).mul(lampLevel.min(1));
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'madrasa-star-shadows';
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return mesh;
}
