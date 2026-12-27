import * as THREE from 'three/webgpu';
import {
  mix,
  instancedBufferAttribute,
  uniform,
  texture,
  uv,
  vec2,
  vec3,
  float,
  fract,
  smoothstep,
  pow,
  max,
  dot,
  sin,
  positionWorld,
  positionLocal,
  positionGeometry,
  cameraPosition,
  time,
  instanceIndex,
  cameraViewMatrix,
  rotate,
  uint,
  hash,
} from 'three/tsl';
import { random } from './noise.js';

const perInstance = (array, size) => instancedBufferAttribute(new THREE.InstancedBufferAttribute(array, size));
const lookAlong = positionWorld.sub(cameraPosition).normalize();

/** Many soft camera-facing sprites in one draw. */
function cloud(count, material) {
  const s = new THREE.Sprite(material);
  s.count = count;
  s.frustumCulled = false;
  s.renderOrder = 5;
  return s;
}
const softDisc = smoothstep(0.5, 0.05, uv().sub(0.5).length());

/** Light reaching floating dust: strongest when looking toward the sun. */
function dustLight(light, haze) {
  const toSun = max(dot(lookAlong, light.sky.sunDir), 0);
  return light.sky.sunColor
    .mul(light.sunStrength)
    .mul(pow(toSun, 5).mul(0.34).add(0.055))
    .add(haze.color.mul(0.42))
    .mul(vec3(1.0, 0.86, 0.7));
}

/** Thin columns of smoke from the evening cooking fires. */
export function createSmoke(sources, tex, light, haze) {
  const each = 11,
    n = sources.length * each,
    r = random(9),
    from = new Float32Array(n * 3),
    life = new Float32Array(n * 3);
  sources.forEach((p, i) => {
    for (let k = 0; k < each; k++) {
      const j = i * each + k;
      from.set([p.x, p.y, p.z], j * 3);
      life.set([(k + r() * 0.5) / each, 0.7 + ((i * 0.37) % 0.6), r()], j * 3);
    }
  });
  const start = perInstance(from, 3),
    l = perInstance(life, 3);
  const age = fract(l.x.add(time.mul(0.017))),
    size = l.y;
  const material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  const sway = sin(time.mul(0.23).add(age.mul(5)).add(size.mul(20))).mul(age);
  material.positionNode = start.add(
    vec3(pow(age, 1.5).mul(17).add(sway.mul(1.3)), age.mul(30).sub(age.mul(age).mul(8)), pow(age, 1.6).mul(9).add(sway)).mul(size),
  );
  material.scaleNode = vec2(age.mul(9).add(1.0)).mul(size);
  const turn = l.z.mul(6.28).add(age);
  const puff = texture(tex.earth, rotate(uv().sub(0.5), turn).mul(0.055).add(l.z)).b;
  material.opacityNode = softDisc
    .mul(smoothstep(0.36, 0.62, puff.add(softDisc.mul(0.16))))
    .mul(smoothstep(0, 0.05, age))
    .mul(pow(age.oneMinus(), 1.4))
    .mul(0.26);
  material.colorNode = haze.color.mul(0.74).add(light.sky.sunColor.mul(light.sunStrength).mul(0.022)).add(vec3(0.004));
  return cloud(n, material);
}

/** Specks in the air near the eye and low veils of dust sliding over the square. */
export function createDrift(tex, light, haze) {
  const box = vec3(24, 7, 24),
    wind = vec3(0.32, 0.03, 0.2);
  const rand = (k) => hash(instanceIndex.add(uint(k * 1009)));
  const speck = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
  const seed = vec3(rand(1), rand(2), rand(3)).mul(box);
  const wobble = vec3(
    sin(time.mul(0.7).add(rand(4).mul(60))),
    sin(time.mul(0.9).add(rand(5).mul(60))),
    sin(time.mul(0.6).add(rand(6).mul(60))),
  ).mul(0.25);
  const corner = cameraPosition.sub(box.mul(0.5));
  const inBox = fract(seed.add(wind.mul(time)).add(wobble).sub(corner).div(box)).mul(box);
  speck.positionNode = inBox.add(corner);
  speck.scaleNode = vec2(rand(7).pow(3).mul(0.022).add(0.008));
  const reach = inBox.sub(box.mul(0.5)).length();
  speck.opacityNode = softDisc
    .mul(smoothstep(12, 5, reach))
    .mul(smoothstep(0.8, 2, reach))
    .mul(0.5);
  speck.colorNode = light.sky.sunColor.mul(light.sunStrength).mul(
    pow(max(dot(lookAlong, light.sky.sunDir), 0), 4)
      .mul(0.3)
      .add(0.012),
  );

  const veil = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  const run = fract(rand(1).add(time.mul(0.01).mul(rand(2).add(0.6)))),
    high = rand(3);
  veil.positionNode = vec3(run.mul(150).sub(75), high.mul(0.9).add(1.0), rand(4).mul(96).add(6).add(run.mul(18)));
  veil.scaleNode = vec2(rand(5).mul(12).add(12), high.mul(1.5).add(3.0));
  const near = positionWorld.sub(cameraPosition).length();
  const wisps = smoothstep(
    0.4,
    0.66,
    texture(
      tex.earth,
      uv()
        .mul(vec2(0.1, 0.035))
        .add(vec2(rand(6).add(time.mul(0.002)), rand(7))),
    ).b,
  );
  veil.opacityNode = softDisc
    .mul(wisps)
    .mul(smoothstep(4, 14, near))
    .mul(sin(run.mul(3.14159)))
    .mul(smoothstep(0.5, 0.15, lookAlong.y.abs()))
    .mul(0.11);
  veil.colorNode = dustLight(light, haze);
  return [cloud(300, speck), cloud(34, veil)];
}

/** Puffs kicked up by feet. */
export function createPuffs(tex, light, haze) {
  const COUNT = 72,
    from = new Float32Array(COUNT * 4).fill(-99),
    move = new Float32Array(COUNT * 4);
  const a = new THREE.InstancedBufferAttribute(from, 4),
    b = new THREE.InstancedBufferAttribute(move, 4),
    now = uniform(0);
  for (const t of [a, b]) t.setUsage(THREE.DynamicDrawUsage);
  const start = instancedBufferAttribute(a),
    go = instancedBufferAttribute(b);
  const age = now.sub(start.w),
    t = age.div(go.w.mul(1.1).add(1.1)).clamp(0, 1);
  const material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
  const slow = age.mul(-1.6).exp().oneMinus().div(1.6);
  material.positionNode = start.xyz.add(go.xyz.mul(slow)).add(vec3(0.16, 0.05, 0.1).mul(age));
  material.scaleNode = vec2(t.sqrt().mul(1.15).add(0.16)).mul(go.w.mul(0.9).add(0.45));
  const puff = texture(tex.earth, uv().mul(0.05).add(start.xz.mul(0.37))).b;
  material.opacityNode = softDisc
    .mul(smoothstep(0.3, 0.68, puff.add(softDisc.mul(0.2))))
    .mul(t.oneMinus().pow(1.6))
    .mul(smoothstep(0, 0.06, t))
    .mul(go.w.mul(0.13).add(0.045));
  // close to the ground there is no low sun to light it from behind, so it takes the haze colour and never glows
  material.colorNode = mix(dustLight(light, haze), haze.color.mul(0.5), 0.9).mul(0.34);
  const sprite = cloud(COUNT, material);

  let next = 0,
    clock = 0;
  return {
    object: sprite,
    kick(x, y, z, speed) {
      const force = Math.min(1, Math.max(0, speed) / 5.2);
      for (let i = 0, n = force > 0.6 ? 3 : force > 0.3 ? 2 : 1; i < n; i++) {
        const k = (next++ % COUNT) * 4,
          angle = Math.random() * 6.283,
          push = (0.15 + 0.75 * force) * Math.random();
        from.set([x + Math.cos(angle) * 0.08, y + 0.06, z + Math.sin(angle) * 0.08, clock], k);
        move.set(
          [
            Math.cos(angle) * push,
            (0.18 + 0.55 * force) * (0.5 + Math.random()),
            Math.sin(angle) * push,
            force * (0.6 + 0.4 * Math.random()),
          ],
          k,
        );
      }
      a.needsUpdate = b.needsUpdate = true;
    },
    update(t) {
      clock = now.value = t;
    },
  };
}

/** A ring of soft two-toed prints that fade after about a minute and a half. */
export function createTrail(map, heightAt) {
  const COUNT = 200;
  const birth = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 2).fill(-999), 2).setUsage(THREE.DynamicDrawUsage);
  const now = uniform(0);
  const made = instancedBufferAttribute(birth),
    t = texture(map, uv());
  const material = new THREE.MeshStandardNodeMaterial({
    transparent: true,
    depthWrite: false,
    roughness: 0.96,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const deep = t.b.sub(0.5).mul(50);
  material.colorNode = vec3(0.17, 0.125, 0.082); // pressed soil is darker, whatever ground it lies on
  material.opacityNode = t.a
    .mul(smoothstep(95, 50, now.sub(made.x)))
    .mul(smoothstep(0, 0.12, now.sub(made.x)))
    .mul(deep.mul(-0.04).add(0.42).clamp(0.12, 0.62))
    .mul(made.y);
  const s = t.rg.mul(2).sub(1);
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 0.34).rotateX(-Math.PI / 2), material, COUNT);
  const yaw = new THREE.InstancedBufferAttribute(new Float32Array(COUNT), 1).setUsage(THREE.DynamicDrawUsage);
  const flat = rotate(s, instancedBufferAttribute(yaw));
  material.normalNode = vec3(flat.x.negate(), 1, flat.y.negate()).normalize().transformDirection(cameraViewMatrix);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const tilt = new THREE.Quaternion();
  const n = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const p = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < COUNT; i++) mesh.setMatrixAt(i, m.makeTranslation(0, -5, 0));

  let next = 0,
    clock = 0;
  return {
    object: mesh,
    stamp(x, z, heading, strength = 1) {
      const i = next++ % COUNT,
        e = 0.15;
      n.set(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)).normalize();
      q.setFromAxisAngle(up, heading + Math.PI);
      tilt.setFromUnitVectors(up, n).multiply(q);
      mesh.setMatrixAt(i, m.compose(p.set(x, heightAt(x, z) + 0.005, z), tilt, one));
      birth.setXY(i, clock, strength);
      yaw.setX(i, -(heading + Math.PI));
      mesh.instanceMatrix.needsUpdate = birth.needsUpdate = yaw.needsUpdate = true;
    },
    update(t) {
      clock = now.value = t;
    },
  };
}

/** Swallows and a few pigeons wheeling round the madrasa until dark. */
export function createBirds(center) {
  const COUNT = 26,
    r = random(33),
    g = new THREE.BufferGeometry();
  // seen from below: body with a forked tail, and two swept wings
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        0, 0, 0.42, 0.075, 0, 0.12, -0.075, 0, 0.12, 0.05, 0, -0.18, -0.05, 0, -0.18, 0.13, 0, -0.52, -0.13, 0, -0.52, 0, 0, -0.26, 0.52, 0,
        0.12, 1.0, 0, -0.3, 0.46, 0, -0.08, -0.52, 0, 0.12, -1.0, 0, -0.3, -0.46, 0, -0.08,
      ],
      3,
    ),
  );
  g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 7, 4, 7, 6, 3, 7, 4, 1, 8, 10, 1, 10, 3, 8, 9, 10, 2, 13, 11, 2, 4, 13, 11, 13, 12]);
  g.computeVertexNormals();
  const material = new THREE.MeshStandardNodeMaterial({ color: 0x16161c, roughness: 0.7, side: THREE.DoubleSide });
  const phase = float(instanceIndex).mul(2.39),
    wing = positionGeometry.x.abs();
  const glide = smoothstep(-0.3, 0.4, sin(time.mul(0.9).add(phase.mul(3)))); // beat, then glide
  material.positionNode = positionLocal.add(
    vec3(
      0,
      wing
        .mul(sin(time.mul(17).add(phase)))
        .mul(glide)
        .mul(0.17)
        .add(wing.mul(0.05)),
      0,
    ),
  );
  const mesh = new THREE.InstancedMesh(g, material, COUNT);
  mesh.userData.moves = true;
  mesh.frustumCulled = false;
  const birds = Array.from({ length: COUNT }, (_, i) => ({
    radius: r.range(15, 46),
    y: r.range(-9, 11),
    speed: r.range(7.5, 11.5) * (i % 5 ? 1 : -1),
    a: r() * 6.3,
    size: i % 4 ? r.range(0.24, 0.31) : r.range(0.34, 0.4),
    w: r.range(0.23, 0.6),
    k: r() * 6.3,
  }));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, 'YXZ');
  const p = new THREE.Vector3();
  const last = new THREE.Vector3();
  const s = new THREE.Vector3();
  const at = (b, t, out) => {
    const a = b.a + (b.speed / 30) * t,
      d = b.radius * (1 + 0.34 * Math.sin(t * b.w + b.k));
    return out.set(center.x + Math.cos(a) * d, center.y + b.y + 4.5 * Math.sin(t * b.w * 1.7 + b.k), center.z + Math.sin(a) * d * 0.8);
  };
  return {
    object: mesh,
    update(t) {
      birds.forEach((b, i) => {
        at(b, t - 0.05, last);
        at(b, t, p);
        const dx = p.x - last.x,
          dy = p.y - last.y,
          dz = p.z - last.z;
        e.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0.55 * Math.sign(b.speed) * (1 + 0.6 * Math.sin(t * b.w + b.k)));
        mesh.setMatrixAt(i, m.compose(p, q.setFromEuler(e), s.setScalar(b.size)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
