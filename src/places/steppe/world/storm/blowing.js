import * as THREE from 'three/webgpu';
import {
  Fn,
  uniform,
  uv,
  vec2,
  vec3,
  float,
  fract,
  hash,
  instanceIndex,
  uint,
  texture,
  mix,
  smoothstep,
  sin,
  max,
  dot,
  pow,
  positionGeometry,
  cameraPosition,
  attribute,
  varying,
  positionWorldDirection,
  exp,
  vec4,
} from 'three/tsl';
import { LAYOUT } from '../../layout.js';
import { shelteredAt } from '../build/shelter.js';
import { inCistern } from '../cistern/plan.js';
import { Shapes } from '../shapes.js';
import { WIND } from '../air.js';
import { createStreamers } from './streamers.js';
import { random } from '../../../../world/landscape/noise.js';

const { camp } = LAYOUT;

const rand = (k) => hash(instanceIndex.add(uint(k * 1009)));
const COUNT = [500, 1200, 2200];

/** What the wind carries: grains flying past the eye, low scarves of sand, whole banks of dust, and tumbling thorn bushes. */
export function createBlowing(ctx, land, air, drift, storm) {
  const flown = uniform(0),
    power = uniform(0),
    tone = uniform(new THREE.Color()),
    sun = ctx.sky.uniforms,
    detail = ctx.quality.detail,
    object = new THREE.Group();
  const thin = uniform(0); // the fog's density: what is far fades with everything else
  const windward = vec3(WIND.x, 0, WIND.y);
  const cloud = (count, material) => {
    const s = new THREE.Sprite(material);
    s.count = count;
    s.frustumCulled = false;
    s.renderOrder = 5;
    object.add(s);
    return s;
  };

  // grains: short streaks in a box that travels with the eye
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = COUNT[detail];
  const box = vec3(15, 7, 15),
    streak = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const seed = vec3(rand(1), rand(2).pow(1.7), rand(3)).mul(box),
    quick = rand(4).mul(0.6).add(0.7),
    corner = cameraPosition.sub(box.mul(vec3(0.5, 0.45, 0.5)));
  const swirl = vec3(sin(flown.mul(0.9).add(rand(5).mul(40))), sin(flown.mul(1.3).add(rand(6).mul(40))), 0).mul(0.22);
  const inBox = fract(seed.add(windward.mul(flown).mul(quick)).add(swirl).sub(corner).div(box)).mul(box),
    middle = inBox.add(corner);
  streak.positionNode = Fn(() => {
    const view = middle.sub(cameraPosition).normalize(),
      way = windward.add(vec3(0, sin(rand(7).mul(60)).mul(0.12), 0)).normalize(),
      across = way.cross(view).normalize(),
      size = rand(8).pow(3).mul(0.0085).add(0.0028);
    return middle.add(way.mul(positionGeometry.x).mul(rand(9).mul(0.07).add(0.03))).add(across.mul(positionGeometry.y).mul(size));
  })();
  const reach = middle.sub(cameraPosition).length();
  streak.opacityNode = smoothstep(7.4, 4, reach)
    .mul(smoothstep(0.35, 0.9, reach))
    .mul(power)
    .mul(uv().x.sub(0.5).abs().mul(-1.6).add(1))
    .mul(0.62);
  streak.colorNode = tone.mul(rand(10).mul(1.1).add(0.8));
  const grains = new THREE.Mesh(g, streak);
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  grains.frustumCulled = false;
  grains.renderOrder = 6;
  object.add(grains);

  // scarves of sand running over the ground, and tall banks that thicken and thin the view
  const bank = (count, field, height, size, speed, strength, near) => {
    const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: false }),
      wide = vec2(field),
      start = vec2(rand(11), rand(12)).mul(wide),
      from = cameraPosition.xz.sub(wide.mul(0.5));
    const at = fract(
        start
          .add(vec2(WIND.x, WIND.y).mul(flown).mul(rand(13).mul(0.5).add(0.8)).mul(speed))
          .sub(from)
          .div(wide),
      ).mul(wide),
      xz = at.add(from),
      edge = smoothstep(field * 0.5, field * 0.32, at.sub(wide.mul(0.5)).length());
    const ground = land.readLevel(xz).r;
    const lift = rand(14).mul(height[1]).add(height[0]),
      grown = rand(15).mul(0.6).add(0.7),
      centre = vec3(xz.x, ground.add(lift), xz.y);
    m.positionNode = centre;
    m.scaleNode = vec2(size[0], size[1]).mul(grown);
    // a sprite's own fragments do not know where they stand, so distance and height come from its middle
    const away = varying(centre.sub(cameraPosition).length()),
      over = varying(lift).add(uv().y.sub(0.5).mul(varying(grown)).mul(size[1])),
      u = uv().sub(0.5),
      shape = smoothstep(0.5, 0.06, vec2(u.x, u.y).length());
    const curl = texture(
      drift,
      uv()
        .mul(vec2(0.2, 0.085))
        .add(vec2(rand(16).sub(flown.mul(0.0035)), rand(17))),
    )
      .r.mul(0.65)
      .add(
        texture(
          drift,
          uv()
            .mul(vec2(0.45, 0.22))
            .add(vec2(rand(18).sub(flown.mul(0.009)), rand(19))),
        ).g.mul(0.35),
      );
    m.opacityNode = shape
      .mul(smoothstep(0.36, 0.72, curl.add(shape.mul(0.12))))
      .mul(smoothstep(near[0], near[1], away))
      .mul(edge)
      .mul(power)
      .mul(strength)
      .mul(smoothstep(0, size[1] * 0.28, over))
      .mul(exp(away.mul(thin).pow(2).mul(-0.7)));
    m.colorNode = tone.mul(rand(20).mul(0.35).add(0.92)).mul(smoothstep(0.0, 0.9, uv().y).mul(0.2).add(0.9));
    return cloud(count, m);
  };
  const scarves = bank([26, 44, 70][detail], 60, [0.25, 0.35], [9, 1.5], 1.0, 0.55, [1.5, 5]),
    banks = bank([10, 18, 26][detail], 64, [2.2, 4.5], [24, 12], 0.8, 0.72, [3, 11]),
    streamers = createStreamers(ctx, { land, air, drift, flown, power, tone, thin });
  object.add(streamers);

  // the sky inside the storm: slow brown banks with the sun as a pale stain, and afterwards torn shreds of dust lit by the low sun
  const closed = uniform(0),
    torn = uniform(0),
    thick = uniform(0),
    moonlit = uniform(0),
    haze = uniform(new THREE.Color()),
    veil = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.BackSide });
  // it opens overhead first and at the horizon last, together with the fog on the ground
  const roll = Fn(() => {
    const d = positionWorldDirection.normalize(),
      up = d.y.max(0),
      at = vec2(d.x, d.z).div(up.add(0.3)),
      run = vec2(WIND.x, WIND.y).mul(flown);
    const n = texture(drift, at.mul(0.16).sub(run.mul(0.0022)))
        .r.mul(0.6)
        .add(texture(drift, at.mul(0.42).add(0.4).sub(run.mul(0.006))).g.mul(0.4)),
      toSun = max(dot(d, sun.sunDir), 0);
    const inside = tone
      .mul(n.sub(0.5).mul(1.5).add(1))
      .mul(mix(float(1), 1.4, smoothstep(0.05, 0.8, up)))
      .add(sun.sunColor.mul(pow(toSun, 9)).mul(tone).mul(1.5));
    const after = mix(sun.horizon.mul(vec3(1.0, 0.94, 0.9)), sun.sunColor.mul(0.98), pow(toSun, 3)).mul(moonlit.mul(-0.6).add(1));
    const shut = pow(closed, mix(0.25, 1, smoothstep(0.0, 0.22, d.y))),
      a = shut.mul(smoothstep(-0.1, -0.02, d.y)),
      b = torn
        .mul(smoothstep(0.54, 0.8, n.add(exp(up.mul(-7)).mul(0.1))))
        .mul(0.62)
        .mul(smoothstep(-0.02, 0.05, d.y));
    return vec4(mix(after, mix(haze, mix(inside, haze, thick.mul(0.8)), smoothstep(0.0, 0.16, d.y)), shut), max(a, b));
  })().toVar();
  veil.colorNode = roll.rgb;
  veil.opacityNode = roll.a.min(1);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(7800, 32, 20), veil);
  shell.frustumCulled = false;
  shell.renderOrder = -5;
  object.add(shell);

  // thorn bushes torn loose; they cross the road from the front
  const bushes = 9,
    r = random(12),
    b = new Shapes();
  b.place(0, 0, 0);
  for (let i = 0; i < 46; i++) {
    b.tint = [0.4, 0.3, 0.18].map((c) => c * r.range(0.6, 1.2));
    const a = r() * 6.3,
      e = Math.acos(r.range(-1, 1)),
      f = a + r.range(0.6, 1.6),
      h = e + r.range(-0.7, 0.7),
      p = (a, e, k) => [Math.sin(e) * Math.cos(a) * k, Math.cos(e) * k, Math.sin(e) * Math.sin(a) * k];
    b.tube(
      [
        [...p(a, e, 0.06), 0.01],
        [...p((a + f) / 2, (e + h) / 2, 0.27), 0.007],
        [...p(f, h, 0.33), 0.004],
        [...p(f + 0.7, h + 0.4, 0.31), 0.003],
      ],
      3,
      { steps: 2 },
    );
  }
  const straw = new THREE.MeshStandardNodeMaterial({ roughness: 1 });
  straw.colorNode = attribute('color', 'vec3');
  const thorns = new THREE.InstancedMesh(b.geometry(), straw, bushes);
  thorns.castShadow = true;
  thorns.userData.moves = true;
  thorns.frustumCulled = false;
  object.add(thorns);
  const balls = Array.from({ length: bushes }, () => ({
      x: 0,
      z: 1e6,
      vy: 0,
      h: 0,
      spin: 0,
      k: r.range(0.8, 1.6),
      v: r.range(4, 8),
    })),
    M = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    axis = new THREE.Vector3(WIND.y, 0, -WIND.x),
    p = new THREE.Vector3(),
    k = new THREE.Vector3();
  /** A bush stays caught where it meets the well or the tent. */
  const stops = (x, z, room) => inCistern(x, z, room) || Math.hypot(x - camp.x, z - camp.z) < camp.radius + 0.2 + room;
  function tumble(dt) {
    thorns.visible = storm.at > 0.72 && storm.at < 2.3;
    if (!thorns.visible) return;
    const { x, z } = ctx.camera.position;
    balls.forEach((o, i) => {
      if (Math.hypot(o.x - x, o.z - z) > 46) {
        const side = (Math.random() - 0.5) * 34,
          up = 24 + Math.random() * 20;
        o.x = x - WIND.x * up + WIND.y * side;
        o.z = z - WIND.y * up - WIND.x * side;
        o.h = 0;
        if (stops(o.x, o.z, 1)) o.x = 1e6;
      }
      const v = o.v * (0.35 + ctx.sky.weather.wind);
      const nx = o.x + WIND.x * v * dt,
        nz = o.z + WIND.y * v * dt;
      if (stops(nx, nz, 0.33 * o.k)) return;
      o.x = nx;
      o.z = nz;
      o.spin += (v / (0.33 * o.k)) * dt;
      o.vy -= 7 * dt;
      o.h += o.vy * dt;
      if (o.h < 0) {
        o.h = 0;
        o.vy = Math.random() * 1.7;
      }
      thorns.setMatrixAt(
        i,
        M.compose(p.set(o.x, land.heightAt(o.x, o.z) + 0.3 * o.k + o.h, o.z), q.setFromAxisAngle(axis, o.spin), k.setScalar(o.k)),
      );
    });
    thorns.instanceMatrix.needsUpdate = true;
  }

  return {
    object,
    update(dt) {
      const { wind } = ctx.sky.weather,
        fog = ctx.scene.fog,
        d = ctx.sky.weather.dust;
      flown.value += dt * (1.5 + wind * 11);
      power.value = storm.blowing * Math.min(1, wind + 0.1) * (1 - 0.9 * shelteredAt(ctx.camera.position));
      grains.visible = scarves.visible = banks.visible = streamers.visible = power.value > 0.01;
      const red = fog.color.r * 1.12 + 0.01 * d,
        clear = storm.gold; // sand is never blue, whatever the sky does
      tone.value.setRGB(
        red,
        Math.min(fog.color.g * 1.1, red * (0.68 + 0.16 * clear)),
        Math.min(fog.color.b * 1.06, red * (0.42 + 0.25 * clear)),
      );
      closed.value = storm.closed;
      moonlit.value = storm.night;
      torn.value = storm.gold;
      haze.value.copy(fog.color);
      thick.value = storm.closing;
      thin.value = fog.density;
      shell.visible = closed.value + torn.value > 0.01;
      shell.position.copy(ctx.camera.position);
      tumble(dt);
    },
  };
}
