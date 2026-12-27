import * as THREE from 'three/webgpu';
import { createCord, merged, painted, plain, pole } from '../shapes.js';
import { clamp, createGlow, damp, starGeometry, sway, mix } from './props.js';

const LINE = 20,
  STARS = 10,
  SECONDS = 75,
  NEXT = 3; // metres of line, stars in a game, and how many of them are shown at once
const EDGE = { side: 0.95, low: 0.16, high: 1.12 }; // radians the kite can go to the side, down and up
const CATCH = 0.085,
  MEDALS = [4, 7, 10],
  NEW_KITE = 2.2;

const RED = [0.5, 0.045, 0.03],
  CREAM = [0.82, 0.74, 0.56],
  BLUE = [0.03, 0.12, 0.38],
  REED = [0.4, 0.26, 0.1];

/** Paper over a frame of reed: a red field, a cream star, blue corners. */
function kiteShape() {
  const sheet = new THREE.PlaneGeometry(1.35, 1.55, 26, 30),
    p = sheet.attributes.position,
    colours = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      r = Math.hypot(x, y - 0.1),
      a = Math.atan2(y - 0.1, x),
      star = 0.36 + 0.085 * Math.cos(a * 8);
    colours.set(r < star ? CREAM : r < star + 0.07 ? BLUE : Math.abs(x) + Math.abs(y) > 1.06 ? BLUE : RED, i * 3);
    p.setZ(i, -0.16 * (x / 0.67) ** 2);
  }
  sheet.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  sheet.computeVertexNormals();
  const reed = [
    [
      [-0.67, 0.77, -0.15],
      [0.67, -0.77, -0.15],
    ],
    [
      [0.67, 0.77, -0.15],
      [-0.67, -0.77, -0.15],
    ],
    [
      [0, 0.8, 0.01],
      [0, -0.8, 0.01],
    ],
  ].map(([a, b]) => painted(pole(a, b, 0.011, 0.011, 5), REED));
  return merged([sheet, ...reed]);
}

/** Flying a varrak: over the boy's head all day, and in your own hands when he lends it to you. */
export async function create(stage) {
  const { ctx, pointer } = stage,
    object = new THREE.Group(),
    glow = createGlow(ctx),
    paper = plain(0.8, { side: THREE.DoubleSide });
  const kite = new THREE.Mesh(kiteShape(), paper),
    line = createCord({ points: 22, width: 0.006, colour: 0xf0e6cc }),
    tail = createCord({ points: 16, width: 0.02, colour: 0xe6d9b8 });
  kite.castShadow = true;
  kite.scale.setScalar(1.25);
  const bows = new THREE.InstancedMesh(painted(new THREE.OctahedronGeometry(0.1, 0).scale(1.5, 0.5, 0.2), BLUE), paper, 6);
  bows.frustumCulled = false;
  const gold = glow.paint(0xf2b84a),
    dim = glow.paint(0xf2b84a, { strength: 0.6, opacity: 0.6 }),
    shape = starGeometry(0.85, 0.12);
  const stars = Array.from({ length: NEXT }, (_, i) => {
    const m = new THREE.Mesh(shape, i ? dim : gold);
    m.visible = false;
    object.add(m);
    return m;
  });
  object.add(kite, line.mesh, tail.mesh, bows);

  const k = { side: 0.1, high: 0.62, nose: 0, speed: 0, strain: 0, pull: 0, loose: 0 },
    hand = new THREE.Vector3(),
    at = new THREE.Vector3(),
    foot = new THREE.Vector3();
  const out = new THREE.Vector3(),
    right = new THREE.Vector3(),
    north = new THREE.Vector3(),
    up = new THREE.Vector3(),
    basis = new THREE.Matrix4(),
    v = new THREE.Vector3(),
    m = new THREE.Matrix4();
  let holder = null,
    t = 0,
    wind = 1,
    course = [],
    caught = 0,
    left = 0,
    meter = null,
    gusty = false,
    look = { side: 0, high: 0.5 };

  /** A point on the sky within reach of the line, seen from whoever holds it. */
  function sky(side, high, far, to) {
    const yaw = stage.heading - side;
    return to.set(
      foot.x + Math.sin(yaw) * Math.cos(high) * far,
      foot.y + 1.3 + Math.sin(high) * far,
      foot.z + Math.cos(yaw) * Math.cos(high) * far,
    );
  }
  const hold = (p) => (body) => {
    body.sink(0.05 + k.pull * 0.05);
    body.bend(-0.06 - k.pull * 0.14);
    v.copy(kite.position).sub(body.where('chest', out)).normalize();
    const target = body.local(out.addScaledVector(v, 0.52));
    body.arm('R', target.x - 0.06, target.y + 0.06, target.z, { out: 0.8 });
    body.arm('L', 0.12, 1.02 + sway(t * 3, 1) * 0.02 - k.pull * 0.1, 0.3, { out: 0.9 });
    const eye = body.local(kite.position, out);
    body.look(clamp(Math.atan2(eye.x, eye.z), -0.9, 0.9), clamp(Math.atan2(eye.y - 1.55, Math.hypot(eye.x, eye.z)), -0.3, 0.75));
    body.where('hand.R', hand);
    if (p !== holder) p.act = null;
  };
  function give(p) {
    if (holder === p) return;
    if (holder) holder.act = null;
    holder = p;
    p.act = hold(p);
  }

  function steer(dt, want, pull) {
    k.pull = damp(k.pull, pull, 7, dt);
    const turn = Math.atan2(Math.sin(want - k.nose), Math.cos(want - k.nose));
    k.nose += turn * Math.min(1, dt * 4.2);
    k.speed = damp(k.speed, (0.1 + 0.46 * k.pull) * wind, 3, dt);
    k.side += ((Math.sin(k.nose) * k.speed + sway(t * 1.4, 5) * 0.03) * dt) / Math.max(0.45, Math.cos(k.high));
    k.high += (Math.cos(k.nose) * k.speed - 0.085 * (1.4 - wind * 0.5)) * dt;
    if (Math.abs(k.side) > EDGE.side) k.side = damp(k.side, Math.sign(k.side) * EDGE.side, 6, dt);
    k.high = clamp(k.high, EDGE.low, EDGE.high);
  }
  /** Kite, line and tail, wherever the kite has got to. */
  function show(dt) {
    foot.set(holder.x, holder.y, holder.z);
    sky(k.side, k.high, LINE + k.loose, at);
    kite.position.copy(at);
    out.copy(at).sub(foot).normalize();
    right.crossVectors(out, up.set(0, 1, 0)).normalize();
    north.crossVectors(right, out).normalize();
    up.copy(north).multiplyScalar(Math.cos(k.nose)).addScaledVector(right, Math.sin(k.nose));
    // the top leans away from whoever pulls, and the paper trembles
    up.addScaledVector(out, 0.35 + sway(t * 9, 2) * 0.05).normalize();
    v.crossVectors(up, out.multiplyScalar(-1)).normalize();
    basis.makeBasis(v, up, out.crossVectors(v, up));
    kite.quaternion.setFromRotationMatrix(basis);
    if (!hand.lengthSq()) hand.copy(foot).setY(foot.y + 1.4);
    const sag = (1 - k.pull) * 1.3 + 0.25,
      last = line.at.length - 1;
    line.at.forEach((p, i) => {
      const s = i / last;
      p.lerpVectors(hand, at, s);
      p.y -= Math.sin(Math.PI * s) * sag;
    });
    line.mesh.visible = k.loose < 1;
    tail.at[0].copy(at).addScaledVector(up, -0.8);
    for (let i = 1; i < tail.at.length; i++) {
      const p = tail.at[i],
        before = tail.at[i - 1];
      p.y -= 1.5 * dt;
      p.addScaledVector(right, sway(t * 4 + i * 0.5, 3) * dt * 1.1);
      p.addScaledVector(out.copy(before).sub(foot).normalize(), dt * 1.8);
      v.copy(p).sub(before);
      if (!v.lengthSq() || v.length() > 4) v.copy(up).negate();
      p.copy(before).addScaledVector(v.normalize(), 0.24);
    }
    for (let i = 0; i < bows.count; i++) bows.setMatrixAt(i, m.compose(tail.at[2 + i * 2], kite.quaternion, v.setScalar(1 - i * 0.06)));
    bows.instanceMatrix.needsUpdate = true;
    line.update(ctx.camera);
    tail.update(ctx.camera);
  }

  function newStar(before) {
    for (;;) {
      const it = {
        side: (Math.random() * 2 - 1) * 0.74 * mix(0.45, 1, clamp(ctx.camera.aspect, 0.5, 1.2) / 0.7 - 5 / 7),
        high: 0.36 + Math.random() * 0.62,
      };
      if (!before || Math.hypot(it.side - before.side, it.high - before.high) > (ctx.camera.aspect < 1 ? 0.24 : 0.32)) return it;
    }
  }
  function playing(dt) {
    left -= dt;
    wind = 1 + Math.max(0, sway(t * 0.8, 9) - 0.12) * 1.5;
    const gust = wind > 1.32;
    if (k.loose > 0) {
      k.loose += dt * 9;
      k.pull = 0;
      if (k.loose > NEW_KITE * 9) Object.assign(k, { loose: 0, strain: 0, side: 0, high: 0.4, nose: 0 });
    } else {
      const keys = pointer.steer(),
        seen = stage.project(at),
        dx = pointer.client.x - seen.x,
        dy = seen.y - pointer.client.y,
        close = Math.hypot(dx, dy) < innerHeight * 0.03;
      const want = keys.keys ? (keys.x || keys.y ? Math.atan2(keys.x, keys.y) : 0) : close ? k.nose : Math.atan2(dx, dy);
      const pull = pointer.held || (keys.keys && (keys.x || keys.y)) ? 1 : 0;
      steer(dt, want, pull);
      k.strain = clamp(k.strain + (k.pull > 0.5 ? 0.13 + (gust ? 0.62 : 0) : -0.55) * dt, 0, 1);
      if (k.strain >= 1) {
        k.loose = 0.01;
        stage.call(stage.word('snap'), false);
        stage.sound('snap', { at, level: 2.4 });
      }
      if (gust !== gusty) {
        gusty = gust;
        if (gust) stage.sound('rush', { level: 1.2, rate: 0.7 });
      }
      stage.hint(gust ? stage.word('gust') : left > SECONDS - 8 ? stage.word('steer') : '');
      const next = course[0];
      if (next && Math.hypot((next.side - k.side) * Math.cos(k.high), next.high - k.high) < CATCH) {
        course.shift();
        caught++;
        stage.sound('smallbell', { at: ctx.camera.position, level: 2, rate: 0.9 + caught * 0.04 });
        stage.host.act = null;
        ctx.modules.people.play(stage.host, 'wave');
      }
    }
    meter.firstChild.style.scale = `${k.strain.toFixed(3)} 1`;
    meter.classList.toggle('danger', k.strain > 0.6);
    stage.show(stage.word('score', caught, STARS, Math.max(0, Math.ceil(left))));
    if (!course.length || left <= 0) stage.finish({ medal: MEDALS.filter((n) => caught >= n).length, line: stage.word('end', caught) });
  }

  return {
    get probe() {
      return { ...k, star: course[0], wind };
    },
    object,
    lights: [paper],
    fov: 58,
    settle() {
      give(stage.host);
      show(0.016);
    },
    idle(dt) {
      t += dt;
      if (!holder || ctx.camera.position.distanceTo(stage.host) > 220) {
        object.visible = false;
        return;
      }
      object.visible = true;
      // an easy figure of eight, as somebody flies who does it every day
      wind = 1;
      const want = { side: Math.sin(t * 0.4) * 0.35, high: 0.66 + Math.sin(t * 0.8) * 0.14 };
      steer(dt, Math.atan2(want.side - k.side, want.high - k.high + 0.12), 0.35);
      show(dt);
    },
    arrive() {
      object.visible = true;
      stage.place(stage.hero, 0, 0);
      stage.place(stage.host, 1.7, 0.9, -0.5);
      stage.host.act = null;
      give(stage.hero);
      Object.assign(k, { side: 0, high: 0.5, nose: 0, strain: 0, loose: 0 });
    },
    begin() {
      course = [];
      for (let i = 0; i < STARS; i++) course.push(newStar(course.at(-1)));
      caught = 0;
      left = SECONDS;
      look = { side: 0, high: 0.5 };
      Object.assign(k, { side: 0, high: 0.5, nose: 0, strain: 0, loose: 0 });
      meter = document.createElement('p');
      meter.className = 'play-meter';
      meter.append(document.createElement('i'), stage.word('line'));
      stage.slot.replaceChildren(meter);
    },
    update(dt, phase) {
      t += dt;
      glow.shine();
      if (phase === 'on') playing(dt);
      else {
        wind = 1;
        steer(dt, Math.sin(t * 0.7) * 0.8, 0.3);
      }
      stars.forEach((mesh, i) => {
        const it = phase === 'on' ? course[i] : null;
        mesh.visible = !!it;
        if (!it) return;
        sky(it.side, it.high, LINE, mesh.position);
        mesh.lookAt(ctx.camera.position);
        mesh.rotateZ(Math.sin(t * 2 + i) * 0.15);
        mesh.scale.setScalar(i ? 0.5 : 1 + Math.sin(t * 5) * 0.06);
      });
      show(dt);
    },
    leave() {
      stars.forEach((mesh) => {
        mesh.visible = false;
      });
      const { x, z, heading } = stage.host.start;
      stage.cast.place(stage.host, x, z, heading);
      give(stage.host);
    },
    view(camera, dt) {
      // on a narrow screen the eye keeps the next star in view as well
      const slim = camera.aspect < 1 ? 1 : 0,
        next = slim && course[0] ? course[0] : k;
      look.side = damp(look.side, mix(k.side, next.side, 0.5), 2.2, dt);
      look.high = damp(look.high, mix(k.high, next.high, 0.5), 2.2, dt);
      const yaw = stage.heading - look.side * mix(0.6, 1, slim),
        { x, y, z } = stage.hero;
      camera.position.set(x - Math.sin(yaw) * 3.1 - Math.cos(yaw) * 0.75, y + 1.25, z - Math.cos(yaw) * 3.1 + Math.sin(yaw) * 0.75);
      const pitch = 0.2 + look.high * 0.42;
      v.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).add(camera.position);
      camera.lookAt(v);
    },
  };
}
