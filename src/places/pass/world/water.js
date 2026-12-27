import * as THREE from 'three/webgpu';
import {
  Break,
  Fn,
  If,
  Loop,
  attribute,
  cameraPosition,
  cameraViewMatrix,
  dot,
  exp,
  log2,
  float,
  max,
  mix,
  positionWorld,
  pow,
  reflect,
  smoothstep,
  texture,
  time,
  transformDirection,
  vec2,
  vec3,
} from 'three/tsl';
import { SOIL } from '../../../nature/tiles.js';

const ACROSS = 7;
/** Steps of a mirrored ray along the walls: the first is 1.5 m, each further one is this much longer. */
const STEPS = 8,
  LONGER = 1.75;

/** A ribbon that follows the bed, over the falls and all. Rows of the brook are [x, z, width, level]. */
function ribbon(brook) {
  const position = [],
    flow = [],
    index = [],
    row = (i) => brook[Math.min(brook.length - 1, Math.max(0, i))];
  let run = 0;
  brook.forEach(([x, z, width, level], i) => {
    const [px, pz, , above] = row(i - 1),
      [nx, nz, , below] = row(i + 1),
      long = Math.hypot(nx - px, nz - pz) || 1;
    const dx = (nx - px) / long,
      dz = (nz - pz) / long,
      fall = Math.min(1, Math.max(0, above - below - 0.05) * 3.2);
    if (i) run += Math.hypot(x - px, z - pz);
    for (let k = 0; k <= ACROSS; k++) {
      const side = (k / ACROSS - 0.5) * (width + 2.6),
        a = i * (ACROSS + 1) + k,
        b = a - ACROSS - 1;
      position.push(x - dz * side, level, z + dx * side);
      flow.push(side, run, fall);
      if (i && k < ACROSS) index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('flow', new THREE.Float32BufferAttribute(flow, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** The brook: clear water over pebbles, dark where it is deep, white on the falls. */
export function createWater(maps, tex, brookAt, light, sky) {
  const { wide, relief } = maps;
  const heights = Uint16Array.from(relief, THREE.DataUtils.toHalfFloat);
  const high = new THREE.DataTexture(heights, wide.nx, wide.nz, THREE.RedFormat, THREE.HalfFloatType);
  Object.assign(high, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });

  /** What the water mirrors: the walls of the gorge, sunny or not, found by walking over the map of heights; else the sky. */
  const mirrored = Fn(([from, dir]) => {
    const reach = float(1.5).toVar(),
      hit = float(0).toVar(),
      at = vec3(from).toVar();
    Loop(STEPS, () => {
      at.assign(from.add(dir.mul(reach)));
      hit.assign(smoothstep(-0.05, 0.16, texture(high, light.onGrid(at, wide)).level(0).r.sub(at.y).div(reach)));
      If(hit.greaterThan(0.85), () => {
        Break();
      });
      reach.mulAssign(LONGER);
    });
    const lit = light.sunColor
      .mul(light.sunAt(at))
      .mul(0.24)
      .add(light.zenith.mul(light.skyAt(at)).mul(1.6))
      .add(light.bounceAt(at));
    const glow = pow(max(dot(dir, sky.sunDir), 0), 10)
      .mul(sky.glowPower)
      .mul(0.6);
    const air = mix(sky.horizon, sky.zenith, pow(max(dir.y, 0), 0.48))
      .add(sky.glow.mul(glow))
      .mul(sky.skyIntensity);
    return mix(air, vec3(0.3, 0.255, 0.2).mul(lit), hit);
  });

  const m = new THREE.MeshStandardNodeMaterial({ transparent: true, metalness: 0, depthWrite: false });
  const flow = attribute('flow', 'vec3'),
    away = positionWorld.sub(cameraPosition),
    fall = smoothstep(0.05, 0.6, flow.z);
  const blur = log2(away.length().div(5).max(1)).add(2.5).toVar();
  const ripple = (size, speed, shift) => {
    const at = vec2(flow.x.div(size).add(shift), flow.y.sub(time.mul(speed)).div(size * 1.7));
    return texture(tex.soil.slope, at).depth(SOIL.dust).level(blur).rg.sub(0.5);
  };
  const waves = ripple(1.5, 0.75, 0.1)
    .add(ripple(0.8, 1.15, 0.6).mul(0.8))
    .add(ripple(0.33, 0.9, 0.3).mul(0.4))
    .mul(8);
  const slope = waves.mul(smoothstep(45, 6, away.length()).mul(0.3).add(0.18)).toVar();
  const n = vec3(slope.x, 1, slope.y).normalize().toVar(),
    look = away.normalize();
  const bank = brookAt(positionWorld).negate().toVar(),
    depth = max(bank, 0);
  const skim = pow(max(dot(look.negate(), n), 0).oneMinus(), 3.2)
    .mul(0.86)
    .add(0.14)
    .toVar();

  // white water on the falls, and threads of foam that drift on below them
  const strands = (size, speed) => texture(tex.blots, vec2(flow.x.div(size), flow.y.sub(time.mul(speed)).div(size * 4))).g;
  const froth = strands(1.3, 1.5).mul(0.55).add(strands(0.45, 1.9).mul(0.45));
  const foam = smoothstep(0.56, 0.4, froth.add(fall.mul(-0.22)))
    .mul(fall)
    .toVar();
  const murk = exp(depth.mul(-0.9)).oneMinus().mul(0.55).add(0.08).toVar();
  const cover = skim.add(murk.mul(skim.oneMinus())).max(foam.mul(0.85)).max(0.05).toVar();
  const up = reflect(look, n),
    sent = mirrored(positionWorld, vec3(up.x, up.y.abs().add(0.02), up.z).normalize());
  const open = light.skyAt(positionWorld).toVar();
  m.normalNode = transformDirection(n, cameraViewMatrix);
  m.colorNode = mix(vec3(0.045, 0.06, 0.045).mul(murk), vec3(0.72, 0.76, 0.78), foam).div(cover);
  m.opacityNode = cover.mul(smoothstep(-0.32, -0.12, bank));
  m.roughnessNode = mix(float(0.09), 0.6, foam);
  m.aoNode = open.mul(0.3);
  m.emissiveNode = sent
    .mul(skim)
    .add(sky.zenith.dot(vec3(0.33)).mul(open).mul(foam).mul(0.45))
    .div(cover);
  const mesh = new THREE.Mesh(ribbon(maps.brook), m);
  mesh.name = 'brook';
  mesh.receiveShadow = true;
  mesh.renderOrder = 2;
  return mesh;
}
