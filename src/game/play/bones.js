import * as THREE from 'three/webgpu';
import { positionLocal, smoothstep } from 'three/tsl';
import { drape, painted, plain } from '../shapes.js';
import { clamp, createGlow, createRing, damp, ease, mix, sway } from './props.js';

const CIRCLE = 0.5,
  ROW = 9,
  WINS = 5,
  FROM = 2.5; // metres: radius of the circle, and from the thrower to the row
const BONE = 0.027,
  SAQA = 0.036,
  HEAVY = 2.6; // radii, and how much heavier the thrown bone is
const DRAG = 2.4,
  BOUNCE = 0.42,
  KNOCK = 0.72,
  G = 9.8;
const STEADY = 0.85,
  WILD = 0.19,
  FINE = 0.012; // seconds until the hand is steady, and metres it misses by at first and at best
const SIDES = [
  { x: 0, chance: 0.18, olchi: true },
  { x: Math.PI, chance: 0.22 },
  { x: Math.PI / 2, chance: 0.3 },
  { x: -Math.PI / 2, chance: 0.3 },
];
const DYES = [
  [0.5, 0.05, 0.03],
  [0.78, 0.7, 0.54],
  [0.05, 0.14, 0.34],
  [0.8, 0.7, 0.5],
];

/** The ankle bone of a sheep: longer than wide, with a hollow on one face and a pulley at both ends. */
function boneShape(size) {
  const g = new THREE.SphereGeometry(1, 56, 40),
    p = g.attributes.position;
  const box = (v, sharp) => Math.sign(v) * Math.abs(v) ** sharp;
  for (let i = 0; i < p.count; i++) {
    let x = box(p.getX(i), 0.62),
      y = box(p.getY(i), 0.66),
      z = box(p.getZ(i), 0.7);
    const end = z * z,
      rim = 1 - Math.min(1, x * x);
    // slim in the middle, with a groove over each rounded end like the wheel of a pulley
    x *= 0.74 + 0.26 * end;
    y *= 0.84 + 0.2 * end;
    z -= Math.sign(z) * 0.3 * rim * end;
    y -= Math.sign(y) * 0.2 * rim * end * end;
    // one broad face is hollow, the other has a long ridge
    if (y > 0) y -= 0.5 * Math.exp(-(x * x * 4 + z * z * 4)) * y;
    else y -= 0.16 * Math.exp(-(x * x * 9 + z * z * 1.5));
    x += 0.1 * z * (y > 0 ? 1 : -0.4);
    p.setXYZ(i, x * 0.68 * size, y * 0.66 * size, z * 1.16 * size);
  }
  g.computeVertexNormals();
  return g;
}

/** Knucklebones on the bare ground: throw the heavy saqa and drive the row out of the circle. */
export async function create(stage) {
  const { ctx, pointer } = stage,
    object = new THREE.Group(),
    glow = createGlow(ctx),
    skin = plain(0.42),
    sand = plain(1, { transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const make = (size, dye) => {
    const mesh = new THREE.Mesh(painted(boneShape(size), dye), skin);
    mesh.castShadow = mesh.receiveShadow = true;
    object.add(mesh);
    return {
      mesh,
      r: size,
      at: new THREE.Vector3(),
      v: new THREE.Vector3(),
      roll: 0,
      turn: 0,
      side: SIDES[2],
      spin: new THREE.Vector3(),
      out: false,
      weight: size === SAQA ? HEAVY : 1,
      still: true,
      base: 0,
    };
  };
  const row = Array.from({ length: ROW }, (_, i) => make(BONE, DYES[i % 4])),
    saqa = make(SAQA, [0.72, 0.62, 0.44]),
    all = [...row, saqa];
  const scratched = new THREE.Mesh(
    painted(new THREE.RingGeometry(CIRCLE - 0.008, CIRCLE + 0.008, 90, 1).rotateX(-Math.PI / 2), [0.2, 0.13, 0.07]),
    sand,
  );
  scratched.receiveShadow = true;
  // the ground is swept, or nobody would find the bones among the pebbles
  const swept = new THREE.Mesh(
    painted(new THREE.RingGeometry(0.001, CIRCLE + 0.34, 60, 16).rotateX(-Math.PI / 2), [0.5, 0.31, 0.135]),
    plain(1, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
  );
  {
    const c = swept.geometry.attributes.color,
      p = swept.geometry.attributes.position;
    for (let i = 0; i < c.count; i++) {
      const k = 0.9 + 0.1 * Math.sin(p.getX(i) * 17 + Math.sin(p.getZ(i) * 11) * 2) + (Math.random() - 0.5) * 0.09;
      c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
    }
  }
  swept.material.opacityNode = smoothstep(CIRCLE + 0.33, CIRCLE + 0.1, positionLocal.xz.length()).mul(0.96);
  swept.receiveShadow = true;
  swept.renderOrder = 1;
  scratched.renderOrder = 2;
  const target = new THREE.Mesh(new THREE.RingGeometry(0.028, 0.036, 36).rotateX(-Math.PI / 2), glow.paint(0xf2b84a, { opacity: 0.95 }));
  target.visible = false;
  object.add(swept, scratched, target);
  const middle = new THREE.Vector3(),
    aim = new THREE.Vector3(),
    hand = new THREE.Vector3(),
    v = new THREE.Vector3(),
    eye = new THREE.Vector3(),
    n = new THREE.Vector3(),
    side = new THREE.Vector3(),
    ahead = new THREE.Vector3();
  const e = new THREE.Euler(),
    aimed = { x: 0, z: 0 };
  let t = 0,
    who = 0,
    mode = 'rest',
    clock = 0,
    held = 0,
    won = [0, 0],
    ring = null,
    close = 0,
    him = 0,
    before = 0,
    threw = 1,
    his = null,
    chain = 0;

  function rest(b, x, z, turn, sort) {
    b.at.copy(stage.spot(x, z));
    b.base = b.at.y + 0.01 + b.r * 0.6;
    b.at.y = b.base;
    b.v.set(0, 0, 0);
    b.still = true;
    b.out = false;
    b.turn = turn;
    b.side = sort;
    b.roll = sort.x;
    b.mesh.visible = true;
  }
  function set() {
    stage.spot(0, FROM, 0, middle);
    drape(swept, ctx.heightAt, { x: middle.x, z: middle.z, above: 0.006 });
    drape(scratched, ctx.heightAt, { x: middle.x, z: middle.z, above: 0.009 });
    row.forEach((b, i) => rest(b, (i - (ROW - 1) / 2) * 0.08, FROM, stage.heading + 0.1 * Math.sin(i * 7), SIDES[i % 2 ? 2 : 3]));
    rest(saqa, -0.3, 0.5, 1, SIDES[0]);
  }
  /** The side a bone comes to rest on. */
  function fate() {
    let k = Math.random();
    return SIDES.find((s) => (k -= s.chance) <= 0) ?? SIDES[3];
  }
  /** Throws the saqa so that it comes down just short of a point. */
  function launch(from, to, miss) {
    const a = Math.random() * Math.PI * 2,
      r = miss * Math.sqrt(Math.random());
    v.set(to.x + Math.cos(a) * r, saqa.base + 0.004, to.z + Math.sin(a) * r);
    ahead.copy(v).sub(from).setY(0).normalize();
    v.addScaledVector(ahead, -0.075);
    const far = Math.hypot(v.x - from.x, v.z - from.z),
      speed = 5.6,
      time = far / speed;
    saqa.at.copy(from);
    saqa.v.set((v.x - from.x) / time, (v.y - from.y + (G * time * time) / 2) / time, (v.z - from.z) / time);
    saqa.still = false;
    saqa.side = fate();
    saqa.spin.set(14, 4, 0);
    saqa.mesh.visible = true;
    mode = 'rolls';
    clock = 0;
    before = won[who];
    threw = 0;
    stage.sound('rush', { at: from, level: 0.5, rate: 2 });
  }

  function step(dt) {
    let moving = false;
    for (const b of all) {
      if (b.still) continue;
      moving = true;
      b.at.addScaledVector(b.v, dt);
      const low = ctx.heightAt(b.at.x, b.at.z) + 0.01 + b.r * 0.6;
      if (b.at.y <= b.base + 0.002) b.at.y = Math.max(b.at.y, low);
      b.base = low;
      const air = b.at.y > b.base + 0.002 || b.v.y > 0.05;
      if (air) b.v.y -= G * dt;
      if (b.at.y < b.base) {
        b.at.y = b.base;
        if (b.v.y < -0.4) {
          stage.sound('knock', { at: b.at, level: 0.8, rate: 1.8 });
          b.v.y *= -BOUNCE;
          b.v.x *= 0.72;
          b.v.z *= 0.72;
        } else b.v.y = 0;
      }
      const flat = Math.hypot(b.v.x, b.v.z);
      if (!air) {
        const k = Math.max(0, flat - DRAG * dt) / (flat || 1);
        b.v.x *= k;
        b.v.z *= k;
      }
      b.roll += ((flat * dt) / b.r) * 0.8;
      b.turn += flat * dt * 5 * (b.weight > 1 ? 1 : -1);
      if (!air && flat < 0.02) {
        b.still = true;
        b.v.set(0, 0, 0);
        if (b.weight === 1) b.side = b.side === SIDES[0] ? SIDES[3] : fate();
      }
    }
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i],
          b = all[j],
          reach = (a.r + b.r) * 0.92;
        if ((a.still && b.still) || a.out || b.out) continue;
        n.copy(b.at).sub(a.at);
        const d = n.length();
        if (d > reach || !d) continue;
        n.divideScalar(d);
        const share = b.weight / (a.weight + b.weight),
          push = reach - d;
        a.at.addScaledVector(n, -push * share);
        b.at.addScaledVector(n, push * (1 - share));
        const into = v.copy(a.v).sub(b.v).dot(n);
        if (into <= 0) continue;
        const force = ((1 + KNOCK) * into) / (1 / a.weight + 1 / b.weight);
        a.v.addScaledVector(n, -force / a.weight);
        b.v.addScaledVector(n, force / b.weight);
        a.still = b.still = false;
        if (into > 0.25) stage.sound('knock', { at: a.at, level: Math.min(2.4, 0.6 + into * 0.4), rate: 1.9 + Math.random() * 0.3 });
      }
    for (const b of row) {
      if (b.out || Math.hypot(b.at.x - middle.x, b.at.z - middle.z) < CIRCLE) continue;
      b.out = true;
      won[who]++;
      chain++;
      stage.sound('smallbell', { at: b.at, level: who ? 0.7 : 1.5, rate: 1 + chain * 0.06 });
    }
    return moving;
  }

  function pose(b, dt) {
    if (b.still) b.roll = damp(b.roll, Math.round((b.roll - b.side.x) / (Math.PI * 2)) * Math.PI * 2 + b.side.x, 14, dt);
    b.mesh.position.copy(b.at);
    if (b.still) b.mesh.position.y = b.base - (Math.abs(b.side.x) === Math.PI / 2 ? 0 : b.r * 0.06);
    // rolls about its long side, across the way it goes
    b.mesh.quaternion.setFromEuler(e.set(0, b.turn, b.roll, 'YXZ'));
  }
  function turnTo(player) {
    who = player;
    mode = player ? 'waits' : 'aim';
    clock = 0;
    held = 0;
    chain = 0;
    if (!player) rest(saqa, -0.3, 0.5, 1, SIDES[0]);
  }
  function over() {
    const [a, b] = won,
      mine = a > b;
    mode = 'rest';
    target.visible = false;
    ring.hide();
    stage.finish({ medal: mine ? (b <= 1 ? 3 : b <= 3 ? 2 : 1) : 0, line: stage.word(mine ? 'won' : 'lost', a, b) });
  }

  function playing(dt) {
    clock += dt;
    target.visible = mode === 'aim';
    if (mode === 'aim') {
      const steer = pointer.steer(0.8);
      aimed.x = damp(aimed.x, -steer.x * 0.42, 7, dt);
      aimed.z = damp(aimed.z, steer.y * 0.16, 7, dt);
      held = pointer.held ? held + dt : held;
      const steady = clamp(held / STEADY, 0, 1),
        tired = Math.max(0, held - 1.9) * 0.25,
        miss = mix(WILD, FINE, ease(steady)) + tired * WILD;
      stage.spot(aimed.x + sway(t * 2.6, 2) * miss * 0.35, FROM + aimed.z + sway(t * 2.3, 8) * miss * 0.35, 0.02, aim);
      target.position.copy(aim);
      target.scale.setScalar(1 + miss * 26);
      stage.hint(stage.word('aim'));
      if (pointer.released && held > 0.12) {
        hand.copy(ctx.camera.position);
        stage.spot(-0.18, 0.35, 0.95, hand);
        launch(hand, aim, miss);
      }
    } else if (mode === 'waits') {
      stage.hint(stage.word('his'));
      if (clock > 1.1) {
        const left = row.filter((b) => !b.out),
          b = left[Math.floor(Math.random() * left.length)];
        threw = 0;
        launch(
          v
            .copy(his)
            .setY(his.y + 0.72)
            .clone(),
          b.at,
          0.17,
        );
      }
    } else if (mode === 'rolls') {
      let moving = false;
      for (let i = 0; i < 4; i++) moving = step(dt / 4) || moving;
      stage.hint('');
      if (!moving || clock > 5) {
        mode = 'counts';
        clock = 0;
        const got = won[who] - before,
          again = saqa.side.olchi && won[0] < WINS && won[1] < WINS;
        stage.call(again ? stage.word('olchi') : got ? stage.word('out', got) : stage.word('none'), who ? !got : !!got || again);
        chain = 0;
        mode = again ? 'again' : 'counts';
      }
    } else if (clock > 1.25) {
      if (won[0] >= WINS || won[1] >= WINS) {
        over();
        return;
      }
      turnTo(mode === 'again' ? who : 1 - who);
    }
    stage.show(stage.word('score', won[0], won[1]));
  }
  /** The shepherd sits by the circle and throws with the right hand. */
  const reaches = (body) => {
    threw = Math.min(1, threw + 0.03);
    const swing = who && threw < 1 ? Math.sin(Math.PI * threw) : 0,
      ready = who && mode === 'waits' ? ease(clock / 0.8) : 0;
    body.bend(0.12 + ready * -0.1 + swing * 0.4);
    body.arm('R', -0.24, mix(0.3, 0.78, ready) - swing * 0.2, mix(0.36, 0.12, ready) + swing * 0.42, {
      out: 0.9,
      amount: Math.max(ready, swing),
    });
    body.look(who ? 0 : 0.2, -0.3);
  };

  return {
    object,
    lights: [skin, sand, swept.material],
    fov: 34,
    settle() {
      stage.spot(0, FROM, 0, middle);
      set();
      all.forEach((b) => pose(b, 1));
    },
    arrive() {
      stage.cast.hide(stage.hero);
      stage.host.act = reaches;
      his = stage.host;
      set();
    },
    begin() {
      won = [0, 0];
      aimed.x = aimed.z = 0;
      set();
      stage.slot.replaceChildren();
      ring = createRing(stage.slot);
      ring.hide();
      turnTo(0);
    },
    update(dt, phase) {
      t += dt;
      glow.shine();
      if (phase === 'on') playing(dt);
      else target.visible = false;
      all.forEach((b) => pose(b, dt));
    },
    leave() {
      target.visible = false;
      set();
      all.forEach((b) => pose(b, 1));
    },
    /** Low behind your own hand, and closer to the circle while the bones roll. */
    view(camera, dt) {
      him = damp(him, mode === 'waits' ? 1 : 0, 3.2, dt);
      close = damp(close, mode === 'rolls' || mode === 'counts' || mode === 'again' ? 1 : 0, 3, dt);
      const wide = clamp(1.35 / camera.aspect, 1, 2.2);
      stage.spot(
        side.set(0, 0, 0).x + mix(0, -0.35, close),
        mix(FROM - 1.9 * wide, FROM - 1.25 * wide, close),
        mix(0.98, 0.95, close) * wide,
        camera.position,
      );
      stage.spot(0, FROM + 0.12, mix(0.07, 0.02, close), eye);
      if (him > 0.002) eye.lerp(stage.spot(0.32, FROM + 0.6, 0.42, v), him);
      camera.lookAt(eye);
    },
    get probe() {
      const b = row.find((it) => !it.out),
        at = b && b.at.clone().sub(middle);
      return {
        mode,
        held,
        won,
        aim: b && {
          x: at.x * Math.cos(stage.heading) - at.z * Math.sin(stage.heading),
          z: at.z * Math.cos(stage.heading) + at.x * Math.sin(stage.heading),
        },
      };
    },
  };
}
