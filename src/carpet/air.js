import * as THREE from 'three/webgpu';
import {
  Fn,
  attribute,
  cameraPosition,
  float,
  fract,
  hash,
  instanceIndex,
  mix,
  positionGeometry,
  positionPrevious,
  sin,
  smoothstep,
  texture,
  time,
  uint,
  uniform,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import { random, smooth } from '../actors/camel/math.js';

const SPECKS = 220,
  LEAVES = 72,
  PUFFS = 40;
const LEAF_LIFE = 2.6,
  PUFF_LIFE = 2.4; // seconds
const LIFTS_FROM = 5; // metres above the ground below which the carpet stirs it up
const EARTH = new THREE.Color(0.42, 0.31, 0.2);
const BOX = [44, 22, 44]; // metres of air around the eye that carry specks

/** Places where something flew up: x, y, z and the time, then which way it went and a number of its own. A ring that is written over. */
function ring(geometry, count) {
  const start = new THREE.InstancedBufferAttribute(new Float32Array(count * 4).fill(-99), 4);
  const way = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  let next = 0;
  geometry.setAttribute('start', start);
  geometry.setAttribute('way', way);
  return (at, going) => {
    start.array.set(at, next * 4);
    way.array.set(going, next * 4);
    for (const a of [start, way]) {
      a.addUpdateRange(next * 4, 4);
      a.needsUpdate = true;
    }
    next = (next + 1) % count;
  };
}

function flat(count, wide, long) {
  const g = new THREE.InstancedBufferGeometry(),
    plane = new THREE.PlaneGeometry(wide, long);
  g.setIndex(plane.index);
  for (const name of ['position', 'normal', 'uv']) g.setAttribute(name, plane.attributes[name]);
  g.instanceCount = count;
  return g;
}

/** Motes that hang in the air. They show how fast you pass, and are hardly there while you hover. */
function createSpecks(strength, tint) {
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  const box = vec3(...BOX),
    number = (k) => hash(instanceIndex.add(uint(k * 1009)));
  const corner = cameraPosition.sub(box.mul(0.5)),
    drift = vec3(0.4, 0.05, 0.25).mul(time);
  const inBox = fract(vec3(number(1), number(2), number(3)).mul(box).add(drift).sub(corner).div(box)).mul(box);
  const away = inBox.sub(box.mul(0.5)).length();
  m.positionNode = inBox.add(corner);
  m.scaleNode = vec2(number(4).pow(3).mul(0.022).add(0.01));
  m.colorNode = tint;
  m.opacityNode = smoothstep(0.5, 0.1, uv().sub(0.5).length())
    .mul(smoothstep(20, 9, away))
    .mul(smoothstep(1.2, 3.5, away))
    .mul(strength);
  const s = new THREE.Sprite(m);
  s.count = SPECKS;
  s.frustumCulled = false;
  s.renderOrder = 6;
  return s;
}

/** Dry leaves and straw, tumbling. */
function createLeaves(clock, earlier) {
  const g = flat(LEAVES, 0.045, 0.085),
    m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.9, alphaTest: 0.5 });
  const start = attribute('start', 'vec4'),
    way = attribute('way', 'vec4'),
    across = uv().x.sub(0.5).abs(),
    along = uv().y;
  const at = (now) => {
    const age = now.sub(start.w),
      life = age.div(LEAF_LIFE),
      spin = age.mul(way.w.mul(5).add(4)).add(way.w.mul(40));
    const size = smoothstep(0, 0.06, life).mul(smoothstep(1, 0.8, life));
    const c = spin.cos(),
      s = spin.sin(),
      p = positionGeometry.mul(size);
    const turned = vec3(p.x.mul(c).sub(p.y.mul(s)), p.y.mul(c).mul(0.7).add(p.x.mul(s)), p.y.mul(s.mul(0.7)));
    const slower = age.mul(-1.3).exp().oneMinus().div(1.3);
    const flutter = vec3(sin(age.mul(5).add(way.w.mul(30))), 0, sin(age.mul(4.2).add(way.w.mul(17))))
      .mul(0.16)
      .mul(age);
    const fall = vec3(0, age.mul(age).mul(-0.32), 0);
    return start.xyz.add(way.xyz.mul(slower)).add(flutter).add(fall).add(turned);
  };
  m.positionNode = Fn((builder) => {
    if (builder.needsPreviousData()) positionPrevious.assign(at(earlier));
    return at(clock);
  })();
  m.opacityNode = float(across.lessThan(sin(along.mul(Math.PI)).mul(0.46)));
  m.colorNode = mix(vec3(0.34, 0.22, 0.08), vec3(0.42, 0.36, 0.15), way.w).mul(across.mul(-0.5).add(1.1));
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return { mesh, throwUp: ring(g, LEAVES) };
}

/** The dust that a low carpet drags up behind it. */
function createDust(clock, smoke, tint) {
  const g = flat(PUFFS, 1, 1),
    m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  const start = attribute('start', 'vec4'),
    way = attribute('way', 'vec4'),
    age = clock.sub(start.w),
    life = age.div(PUFF_LIFE);
  const slower = age.mul(-1.6).exp().oneMinus().div(1.6);
  m.positionNode = start.xyz.add(way.xyz.mul(slower));
  m.scaleNode = vec2(life.max(0).sqrt().mul(2.6).add(0.5));
  const cloud = texture(smoke, uv().mul(0.07).add(way.w)).b,
    disc = smoothstep(0.5, 0.05, uv().sub(0.5).length());
  const fades = smoothstep(0, 0.05, life).mul(smoothstep(1, 0.2, life));
  m.opacityNode = disc
    .mul(smoothstep(0.25, 0.7, cloud.add(disc.mul(0.2))))
    .mul(fades)
    .mul(0.3);
  m.colorNode = tint;
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return { mesh, throwUp: ring(g, PUFFS) };
}

/** Everything in the air that tells how fast the carpet goes. */
export async function createAir(ctx) {
  const smoke = await ctx.assets.texture('textures/landscape/earth-surface.webp', { kind: 'data' });
  const clock = uniform(0),
    earlier = uniform(0),
    strength = uniform(0),
    tint = uniform(new THREE.Color(0.5, 0.4, 0.3));
  const leaves = createLeaves(clock, earlier),
    dust = createDust(clock, smoke, tint),
    specks = createSpecks(strength, tint);
  const object = new THREE.Group();
  let owed = 0,
    quiet = 0;
  object.name = 'carpet-air';
  object.visible = false;
  object.add(leaves.mesh, dust.mesh, specks);

  /** Behind the carpet and to both sides, close to the ground. */
  function stir({ position: p, heading, speed }) {
    const side = random(-1, 1),
      back = random(0.4, 2),
      sin = Math.sin(heading),
      cos = Math.cos(heading),
      now = clock.value;
    const x = p.x - sin * back + cos * side,
      z = p.z - cos * back - sin * side,
      y = ctx.heightAt(x, z);
    const out = side * random(1, 3),
      along = speed * random(0.15, 0.4);
    const going = (up) => [cos * out + sin * along, up, -sin * out + cos * along, Math.random()];
    if (Math.random() < 0.55) dust.throwUp([x, y + 0.25, z, now], going(random(0.3, 1.1)));
    else leaves.throwUp([x, y + 0.05, z, now], going(random(1.4, 3.6)));
  }

  return {
    object,
    /** state: the carpet's, or null when nobody flies. */
    update(dt, state) {
      quiet = state ? 0 : quiet + dt;
      object.visible = quiet < LEAF_LIFE;
      if (!object.visible || dt <= 0) return;
      earlier.value = clock.value;
      clock.value += dt;
      tint.value.copy(ctx.scene.fog.color).lerp(EARTH, 0.35).multiplyScalar(1.1);
      strength.value = state ? smooth(3, 22, state.speed) * 0.55 : 0;
      const high = state ? state.position.y - ctx.heightAt(state.position.x, state.position.z) : 99;
      if (high > LIFTS_FROM) {
        owed = 0;
        return;
      }
      owed += dt * state.speed * (1 - high / LIFTS_FROM) * 2.2;
      for (; owed > 1; owed--) stir(state);
    },
  };
}
