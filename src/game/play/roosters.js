import * as THREE from 'three/webgpu';
import { setWings } from '../../nature/animals/birds.js';
import { merged, painted, plain, pole } from '../shapes.js';
import { beastsOf } from './beasts.js';
import { clamp, createCrowd, createDust, createPieces, createRing, damp, ease, mix, sway } from './props.js';

const SIZE = 1.35,
  FENCE = 1.75,
  APART = 0.42,
  WIDE = 0.78; // how large they are, metres to the reed fence, from each to the middle, and how far they go aside
const SECONDS = 75,
  CIRCLES = [1.9, 1.0],
  CLOSING = 0.95; // of a bout, between two leaps at the start and the end, and of the closing ring
const EXACT = 0.09,
  NEAR = 0.24,
  FACING = 0.14; // seconds off for a perfect and a passable leap, and metres beside the other that cost nothing
const PACE = 1.5,
  GAIN = 0.3,
  LOSS = 0.27;
const REED = [0.47, 0.35, 0.17],
  WOOL = [0.36, 0.05, 0.04];

/** A low fence of reeds bound with wool, and swept straw inside. */
function fence() {
  const parts = [],
    n = 190;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2,
      high = 0.33 + 0.035 * Math.sin(i * 7.3),
      tone = 0.72 + 0.4 * Math.abs(Math.sin(i * 3.7)),
      out = FENCE + 0.012 * Math.sin(i * 2.1);
    parts.push(
      painted(
        pole(
          [Math.cos(a) * out, -0.12, Math.sin(a) * out],
          [Math.cos(a) * (out + 0.03), high, Math.sin(a) * (out + 0.03)],
          0.016,
          0.012,
          6,
        ),
        REED.map((it) => it * tone),
      ),
    );
  }
  for (const y of [0.08, 0.24])
    parts.push(painted(new THREE.TorusGeometry(FENCE + 0.02, 0.022, 7, 100).rotateX(Math.PI / 2).translate(0, y, 0), WOOL));
  return merged(parts);
}
const straws = () =>
  merged(
    Array.from({ length: 170 }, () => {
      const a = Math.random() * 6.283,
        r = Math.sqrt(Math.random()) * (FENCE - 0.15),
        turn = Math.random() * 3.14,
        l = 0.03 + Math.random() * 0.06,
        [x, z] = [Math.cos(a) * r, Math.sin(a) * r],
        [dx, dz] = [Math.cos(turn) * l, Math.sin(turn) * l],
        tone = 0.7 + Math.random() * 0.5;
      return painted(
        pole([x - dx, 0.008, z - dz], [x + dx, 0.012, z + dz], 0.003, 0.002, 4),
        [0.6, 0.45, 0.2].map((it) => it * tone),
      );
    }),
  );

/** Xoʻroz urishtirish: stay in front of the other rooster and leap when it leaps. The one that loses heart jumps the fence. */
export async function create(stage) {
  const { ctx, pointer, cast } = stage,
    beasts = await beastsOf(ctx),
    object = new THREE.Group(),
    reed = plain(0.85),
    dust = createDust(ctx, 50);
  const ring3 = new THREE.Mesh(fence(), reed),
    litter = new THREE.Mesh(straws(), reed);
  ring3.castShadow = ring3.receiveShadow = litter.receiveShadow = true;
  const feather = new THREE.PlaneGeometry(0.035, 0.12, 2, 6);
  {
    const p = feather.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 0.06;
      p.setX(i, p.getX(i) * (1 - y * y * 0.85));
      p.setZ(i, y * y * 0.02);
    }
    feather.computeVertexNormals();
  }
  const feathers = createPieces(ctx, {
    geometry: painted(feather, [0.42, 0.17, 0.04]),
    material: plain(0.8, { side: THREE.DoubleSide }),
    drag: 3.6,
    seconds: 5,
  });
  object.add(ring3, litter, dust.object, feathers.object);
  const make = (side, look) => ({
    side,
    animal: beasts.add('rooster', { scale: SIZE, ...look }),
    x: 0,
    z: side * APART,
    pace: 0,
    phase: side,
    open: 0,
    angry: 0,
    crouch: 0,
    leap: -1,
    high: 0,
    turn: 0,
    shoved: 0,
    beat: 0,
    peck: 0,
    crows: 0,
  });
  const mine = make(-1, { bright: 1.15, warmth: 0.9 }),
    his = make(1, { bright: 0.62, warmth: 0.2 }),
    both = [mine, his];
  const crowd = createCrowd(stage, [
    [2.75, 0.9],
    [-2.7, 1.3],
    [-1.35, 3.0],
    [1.75, 3.5],
    [-3.3, -0.4],
  ]);
  const v = new THREE.Vector3(),
    look = new THREE.Vector3();
  let t = 0,
    mode = 'rest',
    clock = 0,
    left = 0,
    balance = 0,
    losses = 0,
    wait = 1.5,
    pressed = null,
    ring = null,
    meter = null,
    drift = 0,
    winner = null,
    shake = 0,
    crows = 4;

  function pose(r, dt) {
    const { animal: a } = r;
    r.phase += ((Math.abs(r.pace) * dt) / 0.22) * Math.PI;
    r.beat += dt;
    r.shoved = damp(r.shoved, 0, 3.4, dt);
    r.crows = Math.max(0, r.crows - dt);
    if (r.leap >= 0) {
      r.leap += dt / 0.62;
      if (r.leap >= 1) {
        r.leap = -1;
        dust.puff(a, { count: 5, size: 0.2, force: 0.8, up: 0.3 });
      }
    }
    const flies = r.leap >= 0 ? Math.sin(Math.PI * r.leap) : 0,
      moving = clamp(Math.abs(r.pace) / 0.4, 0, 1) * (1 - flies),
      crow = r.crows > 0 ? Math.sin(Math.PI * clamp(r.crows / 2, 0, 1)) ** 0.5 : 0;
    stage.spot(r.x, r.z + r.side * r.shoved, 0, v);
    a.x = v.x;
    a.z = v.z;
    a.y = v.y + flies * r.high - r.crouch * 0.035;
    a.heading = stage.heading + (r.side < 0 ? 0 : Math.PI) + r.turn;
    r.open = damp(r.open, Math.max(flies > 0.02 ? 1 : 0, r.shoved > 0.12 ? 0.9 : 0, crow > 0.4 ? 0.55 : 0), 18, dt);
    a.pitch = -0.85 * flies + r.crouch * 0.18 + r.angry * 0.1 - crow * 0.25 + r.peck * 0.6;
    a.roll = Math.sin(r.phase) * 0.05 * moving;
    const threat = r.angry * (1 - flies);
    a.turn(
      'neck',
      threat * 0.72 + r.peck * 0.7 - crow * 0.35 + flies * 0.3 + Math.sin(r.beat * 6) * 0.04,
      Math.sin(r.beat * 1.7) * 0.2 * (1 - r.angry),
    );
    a.turn('head', -threat * 0.55 + r.peck * 0.3 + crow * -0.35 + flies * 0.4, Math.sin(r.beat * 2.3) * 0.25 * (1 - r.angry));
    // the ruff stands up when it is angry
    a.size('neck', 1 + threat * 0.32, 1, 1 + threat * 0.2);
    a.size('tail', 1 + (flies + threat * 0.35) * 0.7, 1, 1);
    a.turn('tail', -0.1 + flies * 0.5 + threat * 0.15);
    for (const [L, s] of [
      ['L', 1],
      ['R', -1],
    ]) {
      const swing = Math.sin(r.phase) * s,
        kick = flies * (1.15 + 0.5 * Math.sin(r.beat * 26) * s);
      a.turn(`leg${L}`, swing * 0.6 * moving - kick - r.peck * 0.6 - r.crouch * 0.18);
      a.turn(`foot${L}`, (Math.max(0, Math.cos(r.phase) * s) * 0.9 - swing * 0.6) * moving + flies * 0.6);
    }
    setWings(a, r.open, Math.sin(r.beat * 58) * 0.75 * r.open + 0.25, Math.sin(r.beat * 58 - 0.9) * 0.4 * r.open);
  }
  function leap(r, high) {
    r.leap = 0;
    r.high = high;
    stage.sound('wings', { at: r.animal, level: 1.6, rate: 1.5 });
    dust.puff(r.animal, { count: 5, size: 0.22, force: 0.9, up: 0.4 });
  }

  function circle() {
    mode = 'circle';
    clock = 0;
    pressed = null;
    wait = mix(...CIRCLES, 1 - left / SECONDS) * (0.75 + Math.random() * 0.5);
  }
  function meet() {
    const off = pressed === null ? 1 : Math.abs(pressed),
      beside = Math.abs(mine.x - his.x),
      facing = 1 - clamp((beside - FACING) / 0.5, 0, 1),
      timing = off < EXACT ? 1 : off < NEAR ? 0.72 : 0,
      quality = timing * (0.35 + 0.65 * facing),
      good = quality > 0.5;
    balance = clamp(balance + (good ? GAIN * quality : -LOSS), -1, 1);
    const loser = good ? his : mine;
    loser.shoved = 0.42;
    if (!good) losses++;
    feathers.burst(v.copy(loser.animal).setY(loser.animal.y + 0.35), good ? 5 : 3, 1.6);
    stage.sound('cluck', { at: loser.animal, level: 2.2, rate: 1.15 });
    stage.sound('wings', { at: loser.animal, level: 2 });
    shake = 1;
    stage.call(
      stage.word(
        good
          ? timing === 1
            ? 'high'
            : 'good'
          : pressed === null
            ? 'slept'
            : timing
              ? 'beside'
              : off < 1 && pressed > 0
                ? 'early'
                : 'late',
      ),
      good,
    );
    if (good) crowd.cheer(0.4);
    mode = 'after';
    clock = 0;
  }
  function decide(won) {
    winner = won ? mine : his;
    mode = 'end';
    clock = 0;
    ring.hide();
    crowd.cheer();
    stage.call(stage.word(won ? 'gives' : 'yours'), won);
    winner.crows = 2;
    stage.sound('crow', { at: winner.animal, level: 2.2, rate: won ? 1 : 0.86 });
  }
  function over() {
    mode = 'rest';
    const won = winner === mine;
    stage.finish({ medal: won ? (losses <= 1 ? 3 : losses <= 3 ? 2 : 1) : 0, line: stage.word(won ? 'won' : 'lost') });
  }

  function playing(dt) {
    clock += dt;
    if (mode !== 'end') left -= dt;
    const s = pointer.steer(0.5),
      late = 1 - left / SECONDS,
      fights = mode === 'circle' || mode === 'leap',
      wasMine = mine.x,
      wasHis = his.x;
    if (fights) {
      const quick = mix(0.85, 1.35, late) * (mode === 'leap' ? 0.35 : 1);
      drift += dt * quick;
      his.x = damp(his.x, clamp(sway(drift * 1.9, 5) * 1.25, -1, 1) * WIDE, 5, dt);
      const goal = s.keys ? mine.x - s.x * PACE * dt : null;
      if (goal !== null) mine.x = goal;
      else mine.x += clamp(-s.x * WIDE - mine.x, -PACE * dt, PACE * dt);
      mine.x = clamp(mine.x, -WIDE, WIDE);
    }
    mine.pace = damp(mine.pace, Math.abs(mine.x - wasMine) / Math.max(dt, 1e-3), 12, dt);
    his.pace = damp(his.pace, Math.abs(his.x - wasHis) / Math.max(dt, 1e-3), 12, dt);
    for (const r of both) {
      if (mode === 'end') continue;
      const other = r === mine ? his : mine;
      r.turn = damp(r.turn, Math.atan2((other.x - r.x) * -r.side, APART * 2), 9, dt);
      r.angry = damp(r.angry, 1, 3, dt);
    }
    if (mode === 'circle') {
      if (left <= 0) decide(balance > 0);
      else if (clock > wait) {
        mode = 'leap';
        clock = 0;
        stage.sound('cluck', { at: his.animal, level: 1.6, rate: 0.85 });
      }
      ring.hide();
    } else if (mode === 'leap') {
      const rest = CLOSING - clock;
      his.crouch = damp(his.crouch, rest > 0.08 ? 1 : 0, 12, dt);
      v.set(his.animal.x, his.animal.y + 0.42, his.animal.z);
      ring.show(stage.project(v), 84 + Math.max(0, rest / CLOSING) * 240, Math.abs(rest) < EXACT);
      if (pointer.pressed && pressed === null) {
        pressed = rest;
        if (Math.abs(rest) < NEAR) leap(mine, Math.abs(rest) < EXACT ? 0.62 : 0.42);
        else leap(mine, 0.2);
      }
      if (rest <= 0 && his.leap < 0 && clock - dt < CLOSING) leap(his, 0.4);
      if (rest < -0.25) meet();
    } else if (mode === 'after') {
      his.crouch = damp(his.crouch, 0, 8, dt);
      ring.hide();
      if (clock > 0.95) {
        if (Math.abs(balance) > 0.995) decide(balance > 0);
        else circle();
      }
    } else if (mode === 'end') {
      const loser = winner === mine ? his : mine;
      winner.angry = damp(winner.angry, 0, 4, dt);
      loser.angry = 0;
      loser.turn = damp(loser.turn, loser === his ? 2.5 : -2.4, 6, dt);
      // it runs, and flutters over the fence
      const out = clamp((clock - 0.35) / 1.3, 0, 1);
      loser.pace = out > 0 && out < 1 ? 1.6 : 0;
      loser.z = loser.side * mix(APART, FENCE + 0.75, ease(out));
      loser.x = damp(loser.x, 0.9, 1.6, dt);
      if (out > 0.3 && loser.leap < 0 && out < 0.5) leap(loser, 0.62);
      if (clock > 2.7) over();
    }
    meter.firstChild.style.left = `${50 + balance * 50}%`;
    stage.hint(mode === 'leap' ? stage.word('leap') : mode === 'circle' ? stage.word('follow') : '');
    stage.show(stage.word('score', Math.max(0, Math.ceil(left))));
  }
  function set() {
    balance = losses = 0;
    winner = null;
    for (const r of both)
      Object.assign(r, {
        x: r.side * 0.25,
        z: r.side * APART,
        pace: 0,
        angry: 0,
        crouch: 0,
        leap: -1,
        turn: 0,
        shoved: 0,
        peck: 0,
        crows: 0,
      });
  }
  /** On their own they scratch and peck, each on its side, and now and then one crows. */
  function scratch(dt) {
    both.forEach((r, i) => {
      const k = t * 0.23 + i * 5;
      const goes = Math.sin(k * 2.1) > 0.2,
        x = r.side * 0.25 + Math.sin(k) * 0.5,
        was = r.x;
      if (goes) r.x = damp(r.x, x, 0.9, dt);
      r.pace = damp(r.pace, Math.abs(r.x - was) / Math.max(dt, 1e-3), 8, dt);
      r.turn = damp(r.turn, goes ? Math.sign(x - was) * -r.side * 1.35 : Math.sin(k * 0.7) * 0.9, 2.4, dt);
      r.peck = damp(r.peck, !goes && r.crows <= 0 ? Math.max(0, Math.sin(t * 7 + i)) : 0, 14, dt);
    });
    if ((crows -= dt) > 0) return;
    crows = 14 + Math.random() * 22;
    const r = both[Math.floor(Math.random() * 2)];
    r.crows = 2;
    if (ctx.camera.position.distanceTo(ring3.position) < 45) stage.sound('crow', { at: r.animal, level: 1.1 });
  }

  return {
    object,
    lights: [reed],
    fov: 40,
    colliders: [
      (() => {
        const p = stage.spot(0, 0);
        return { type: 'circle', x: p.x, z: p.z, r: FENCE + 0.08 };
      })(),
    ],
    settle() {
      for (const mesh of [ring3, litter]) {
        stage.spot(0, 0, 0, mesh.position);
        mesh.rotation.y = stage.heading;
        // the reeds follow the ground
        const p = mesh.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + stage.spot(p.getX(i), p.getZ(i), 0, v).y - mesh.position.y);
        p.needsUpdate = true;
      }
      crowd.settle();
      set();
      for (const r of both) pose(r, 0);
    },
    idle(dt) {
      feathers.update(dt);
      dust.update(dt);
      if (ctx.camera.position.distanceTo(ring3.position) > 70) return;
      t += dt;
      scratch(dt);
      for (const r of both) pose(r, dt);
      crowd.update(dt);
    },
    arrive() {
      cast.hide(stage.hero);
      set();
      mode = 'rest';
    },
    begin() {
      set();
      left = SECONDS;
      meter = document.createElement('p');
      meter.className = 'play-balance duel';
      meter.append(document.createElement('i'));
      stage.slot.replaceChildren(meter);
      ring = createRing(stage.slot);
      ring.hide();
      circle();
      wait += 0.8;
    },
    update(dt, phase) {
      t += dt;
      shake = Math.max(0, shake - dt * 2.4);
      if (phase === 'on') playing(dt);
      else if (!winner) scratch(dt);
      for (const r of both) pose(r, dt);
      feathers.update(dt);
      dust.update(dt);
      crowd.update(dt);
      cast.rest(stage.host, dt);
    },
    leave() {
      set();
    },
    /** Over the fence, close behind your own rooster. */
    view(camera) {
      const wide = clamp(1.4 / camera.aspect, 1, 1.8);
      stage.spot(-1.3 * wide + Math.sin(t * 0.3) * 0.04, -1.95 * wide, 1.22, camera.position);
      camera.position.y += sway(t * 21, 2) * 0.02 * shake;
      stage.spot(0, 0.12, 0.3, look);
      camera.lookAt(look);
    },
    get probe() {
      return { mode, clock, mine: mine.x, his: his.x, rest: CLOSING - clock, balance, losses, pressed };
    },
  };
}
