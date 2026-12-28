import * as THREE from 'three/webgpu';
import { Beast } from '../../nature/animals/beasts.js';
import { merged, painted, plain } from '../shapes.js';
import { beastsOf } from './beasts.js';
import { clamp, createCrowd, createDust, createLine, createRing, damp, ease, mix, sway } from './props.js';

const SIZE = 1.3,
  APART = 3.1,
  TOUCH = 0.74 * SIZE; // how large the rams are, metres each stands from the middle, and from its own middle to its brow
const GATHER = 1.1,
  CLOSING = 1.15,
  WAITS = [1.7, 2.9]; // seconds to full strength, of the closing ring, and until the other one runs
const EXACT = 0.08,
  NEAR = 0.5,
  LATE = 0.4; // seconds off that cost nothing, everything, and after which it runs by itself
const RUN = 0.72,
  ROUNDS = 8,
  MEDALS = [8, 6, 4]; // seconds of the charge, clashes at most, and clashes to win within for a medal
const HORN = [0.34, 0.25, 0.15],
  WOOL = { walk: 0.62, stride: 0.72, graze: [1.42, 0.1], lie: 0.3, does: ['stand'], shy: 0 },
  GALLOP = { ...WOOL, stride: 1.05 };

/** One curled horn on each side of the head, ridged like a real one. */
function horns() {
  const parts = [];
  for (const s of [1, -1]) {
    const points = Array.from({ length: 40 }, (_, i) => {
      const k = i / 39,
        a = 1.25 + k * 6.6,
        r = mix(0.112, 0.056, k);
      return new THREE.Vector3(s * (0.034 + 0.07 * k + 0.12 * k * k), 0.872 + Math.sin(a) * r, 0.415 + Math.cos(a) * r);
    });
    const curve = new THREE.CatmullRomCurve3(points),
      rows = 130,
      sides = 12,
      g = new THREE.TubeGeometry(curve, rows, 0.01, sides),
      p = g.attributes.position,
      colours = new Float32Array(p.count * 3),
      c = new THREE.Vector3(),
      v = new THREE.Vector3();
    for (let i = 0; i <= rows; i++) {
      const k = i / rows,
        ridge = Math.abs(Math.sin(k * 62)) ** 0.6,
        thick = mix(0.044, 0.006, k ** 0.8) * (0.86 + 0.14 * ridge),
        tone = 0.45 + 0.55 * ridge;
      curve.getPointAt(k, c);
      for (let j = 0; j <= sides; j++) {
        const n = i * (sides + 1) + j;
        v.fromBufferAttribute(p, n)
          .sub(c)
          .multiplyScalar(thick / 0.01)
          .add(c);
        p.setXYZ(n, v.x, v.y, v.z);
        colours.set(
          HORN.map((it) => it * tone * mix(1, 0.7, k)),
          n * 3,
        );
      }
    }
    g.computeVertexNormals();
    parts.push(g.setAttribute('color', new THREE.BufferAttribute(colours, 3)));
  }
  return merged(parts);
}
/** A woven collar with tufts and a small bell. */
function collar(dye) {
  const turn = new THREE.Matrix4().makeRotationX(-0.68),
    put = (g) => g.applyMatrix4(turn).translate(0, 0.735, 0.395),
    parts = [painted(put(new THREE.TorusGeometry(0.124, 0.02, 10, 40).rotateX(Math.PI / 2)), dye)];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    parts.push(
      painted(
        put(new THREE.SphereGeometry(0.019, 8, 6).translate(Math.cos(a) * 0.143, -0.008, Math.sin(a) * 0.143)),
        i % 2 ? [0.7, 0.56, 0.3] : dye.map((it) => it * 1.5),
      ),
    );
  }
  parts.push(painted(put(new THREE.SphereGeometry(0.026, 12, 10).translate(0, -0.02, 0.165)), [0.6, 0.38, 0.1]));
  return merged(parts);
}

/** Qoʻchqor urishtirish: two rams run at each other until one has had enough and turns away. */
export async function create(stage) {
  const { ctx, pointer, cast } = stage,
    beasts = await beastsOf(ctx),
    object = new THREE.Group(),
    horn = plain(0.6),
    wool = plain(0.92),
    lime = createLine(4.7),
    dust = createDust(ctx);
  object.add(lime.mesh, dust.object);
  const hornShape = horns();
  /** side: -1 yours, 1 the other. go: metres a second along its nose; low: how far the head is down. */
  const make = (side, look, dye) => {
    const animal = beasts.add('sheep', { scale: SIZE, ...look });
    beasts.wear(animal, 'head', hornShape, horn);
    beasts.wear(animal, 'neck', collar(dye), wool);
    const beast = new Beast(animal, WOOL, { doing: 'stand' }, ctx.heightAt, Math.random);
    return { side, animal, beast, z: side * APART, x: 0, turn: 0, go: 0, low: 0, rear: 0, paw: 0, push: 0, steps: 0 };
  };
  const mine = make(-1, { bright: 1.12, warmth: 0.6 }, [0.4, 0.04, 0.035]),
    his = make(1, { bright: 0.42, warmth: 0.95 }, [0.05, 0.12, 0.34]),
    both = [mine, his];
  const crowd = createCrowd(stage, [
    [-4.9, 1.2],
    [-5.2, -0.4],
    [-4.7, 2.7],
    [2.2, 5.3],
    [-2.6, 5.1],
    [4.9, 2.4],
  ]);
  const v = new THREE.Vector3(),
    w = new THREE.Vector3(),
    look = new THREE.Vector3();
  let t = 0,
    mode = 'rest',
    clock = 0,
    round = 0,
    line = 0,
    before = 0,
    starts = 2,
    held = 0,
    force = 0,
    ran = null,
    ring = null,
    meter = null,
    bar = null,
    shake = 0,
    close = 0,
    beat = 0,
    tick = 0,
    winner = null,
    pushes = 0;

  /** Puts a ram on its line and moves its joints. */
  function pose(r, dt) {
    const { animal: a, beast: b } = r;
    b.time += dt;
    stage.spot(r.x, r.z, 0, v);
    a.x = v.x;
    a.z = v.z;
    a.y = v.y + Math.max(0, r.rear) * 0.1;
    a.heading = stage.heading + (r.side < 0 ? 0 : Math.PI) + r.turn;
    const speed = Math.abs(r.go),
      moving = clamp(speed / 0.6, 0, 1),
      gallop = clamp((speed - 1.2) / 2, 0, 1);
    b.kind = gallop > 0.2 ? GALLOP : WOOL;
    const was = Math.floor(b.step * 2);
    b.step += (r.go * dt) / b.kind.stride;
    if (Math.floor(b.step * 2) !== was && speed > 0.3) {
      stage.sound('hoof', { at: a, level: 0.7 + gallop * 0.9, rate: 1.4 });
      if (gallop) dust.puff(a, { count: 3, size: 0.3, force: 0.8, up: 0.5 });
    }
    const swing = Math.sin(b.step * Math.PI * 4);
    a.pitch = r.push * 0.07 - Math.max(0, r.rear) * 0.42 + swing * 0.075 * gallop;
    a.roll = swing * 0.015 * moving + r.push * sway(t * 7, r.side) * 0.03;
    b.look = damp(b.look, 0, 4, dt);
    const breath = Math.sin(b.time * 3.1) * 0.008;
    a.size('chest', 1 + breath, 1 + breath * 1.6, 1);
    a.turn(
      'neck',
      r.low * 0.92 + swing * 0.05 * gallop - a.pitch * 0.4 - (winner === r ? 0.16 : 0),
      b.look * 0.5 + r.push * sway(t * 5, 3 + r.side) * 0.1,
    );
    a.turn('head', r.low * -0.12 - a.pitch * 0.3, b.look * 0.5, r.push * sway(t * 6, r.side * 2) * 0.12);
    for (const [ear, s] of [
      ['earL', 1],
      ['earR', -1],
    ])
      a.turn(ear, -r.low * 0.3 + Math.sin(b.time * 2 + s) * 0.06, s * Math.sin(b.time * 0.7) * 0.12);
    a.turn('tail', -0.1 * gallop, Math.sin(b.time * 4) * 0.12 * (moving + 0.2));
    a.turn('brush', 0, Math.sin(b.time * 4 - 0.6) * 0.2);
    b.walkLegs(a.pitch, 0, moving);
    if (r.paw > 0) {
      // one front hoof scrapes the ground
      const k = Math.sin(clock * 7.5);
      a.turn('armL', -0.35 - 0.3 * k);
      a.turn('shinL', 0.75 + 0.35 * k);
      if (k > 0.97) {
        dust.puff(stage.spot(r.x, r.z - r.side * 0.45, 0, w), { count: 3, size: 0.18, force: 0.7, up: 0.35 });
        stage.sound('step earth', { at: a, level: 0.8, rate: 1.5 });
      }
    }
  }
  /** Moves a ram along the line to z in this frame and lets the legs follow. */
  function to(r, z, dt) {
    r.go = dt > 0 ? damp(r.go, ((z - r.z) / dt) * -r.side, 18, dt) : 0;
    r.z = z;
  }

  function gather() {
    mode = 'gather';
    clock = 0;
    held = 0;
    ran = null;
    starts = mix(...WAITS, Math.random());
    beat = 0;
    round++;
  }
  function charge(d) {
    const right = 1 - clamp((d - EXACT) / NEAR, 0, 1);
    force = ease(clamp(held / GATHER, 0, 1)) * (0.25 + 0.75 * right);
    ran = { d, good: d < EXACT * 1.6 && held > GATHER * 0.8 };
    stage.sound('snort', { at: mine.animal, level: 2 });
  }
  function clash() {
    const other = 0.5 + round * 0.035 + (Math.random() - 0.5) * 0.2,
      won = force - other;
    before = line;
    line = clamp(line + won * 0.92, -1, 1);
    mode = 'clash';
    clock = 0;
    shake = 1;
    pushes = Math.sign(won);
    stage.sound('knock', { level: 2.5, rate: 0.55 });
    stage.sound('drumLow', { level: 2.4, rate: 1.1 });
    stage.sound('step earth', { level: 2.4, rate: 0.6 });
    dust.puff(stage.spot(0, before * 0.9, 0.2, w), { count: 26, size: 0.55, force: 2.2, up: 1.3 });
    stage.call(stage.word(ran?.good ? 'exact' : won > 0 ? 'strong' : force < 0.35 ? 'weak' : 'less'), won > 0);
    if (won > 0) crowd.cheer(0.7);
  }
  function decide() {
    const won = line > 0;
    winner = won ? mine : his;
    mode = 'end';
    clock = 0;
    ring.hide();
    stage.sound('whistle', { level: 1.2 });
    stage.sound('bleat', { at: (won ? his : mine).animal, level: 2, rate: 0.75 });
    crowd.cheer();
    stage.call(stage.word(won ? 'gives' : 'yours'), won);
  }
  function over() {
    mode = 'rest';
    const won = winner === mine;
    stage.finish({ medal: won ? Math.max(1, MEDALS.filter((n) => round <= n).length) : 0, line: stage.word(won ? 'won' : 'lost', round) });
  }

  function playing(dt) {
    clock += dt;
    const middle = line * 0.9;
    if (mode === 'gather') {
      for (const r of both) to(r, damp(r.z, middle * 0.4 + r.side * APART, 3, dt), dt);
      if (pointer.held && !ran) {
        if (!held) stage.sound('snort', { at: mine.animal, level: 1.2, rate: 0.9 });
        held += dt;
      }
      const wait = starts - clock;
      mine.low = damp(mine.low, clamp(held / GATHER, 0, 1) * 0.6, 6, dt);
      mine.paw = held > 0 ? 1 : 0;
      his.low = damp(his.low, wait < CLOSING ? 0.6 : 0.1, 5, dt);
      his.paw = wait < CLOSING + 0.5 && wait > 0.1 ? 1 : 0;
      stage.spot(0, middle * 0.4, 0.75, v);
      if (wait < CLOSING) ring.show(stage.project(v), 66 + Math.max(0, wait / CLOSING) * 260, Math.abs(wait) < EXACT * 1.6);
      if ((beat -= dt) < 0) {
        beat = clamp(wait * 0.3, 0.16, 0.6);
        stage.sound('drumLow', { level: 1.1, rate: 1.25 });
      }
      if (held && !pointer.held && !ran) charge(Math.abs(wait));
      if (clock > starts + LATE && !ran) {
        held *= 0.5;
        charge(NEAR + EXACT);
      }
      // whoever starts first is already on the way when the other one follows
      if (ran && wait <= 0) {
        mode = 'charge';
        clock = 0;
        mine.from = mine.z;
        his.from = his.z;
        ring.hide();
      }
    } else if (mode === 'charge') {
      const k = Math.min(1, clock / RUN),
        e = k ** 1.75;
      for (const r of both) {
        r.paw = 0;
        to(r, mix(r.from, middle + r.side * TOUCH, e), dt);
        r.rear = Math.sin(Math.PI * clamp((k - 0.62) / 0.36, 0, 1)) * 0.55;
        r.low = damp(r.low, k > 0.85 ? 0.95 : 0.45, 12, dt);
      }
      if (k === 1) clash();
    } else if (mode === 'clash') {
      const k = clamp((clock - 0.12) / 1.25, 0, 1),
        at = mix(before, line, ease(k)) * 0.9,
        springs = Math.exp(-clock * 7) * Math.sin(Math.min(1, clock * 9) * Math.PI) * 0.4;
      for (const r of both) {
        r.rear = 0;
        r.low = damp(r.low, 0.9, 10, dt);
        r.push = Math.sin(Math.PI * clamp(clock / 1.5, 0, 1));
        to(r, at + r.side * (TOUCH + springs), dt);
        if (Math.random() < dt * 9 && clock > 0.2) dust.puff(r.animal, { count: 2, size: 0.3, force: 0.6, up: 0.4 });
      }
      if (clock > 1.5) {
        for (const r of both) r.push = 0;
        if (Math.abs(line) > 0.995 || round >= ROUNDS) decide();
        else {
          mode = 'back';
          clock = 0;
          mine.from = mine.z;
          his.from = his.z;
        }
      }
    } else if (mode === 'back') {
      const k = clamp(clock / 1.9, 0, 1);
      for (const r of both) {
        r.low = damp(r.low, 0.12, 4, dt);
        to(r, mix(r.from, line * 0.36 + r.side * APART, ease(k)), dt);
      }
      if (k === 1) gather();
    } else if (mode === 'end') {
      const loser = winner === mine ? his : mine;
      winner.low = damp(winner.low, 0, 4, dt);
      winner.go = damp(winner.go, 0, 6, dt);
      loser.low = damp(loser.low, 0.35, 4, dt);
      loser.turn = damp(loser.turn, 2.7, 2.4, dt);
      const walks = clamp(clock - 0.5, 0, 1) * (clock < 3 ? 1.5 : 0);
      loser.go = damp(loser.go, walks, 5, dt);
      const h = (loser.side < 0 ? 0 : Math.PI) + loser.turn;
      loser.x += Math.sin(h) * loser.go * dt;
      loser.z += Math.cos(h) * loser.go * dt;
      if (clock > 2.6) over();
    }
    bar.style.scale = `${clamp(held / GATHER, 0, 1)} 1`;
    meter.firstChild.style.left = `${50 + line * 50}%`;
    stage.hint(mode === 'gather' ? stage.word(held ? 'let' : 'hold') : '');
    stage.show(stage.word('score', Math.max(1, round), ROUNDS));
  }

  /** The owner behind the ram, with both hands on its back until it runs. */
  const holds = (r) => (body) => {
    const near = mode === 'gather' && !(r === mine && ran) && (r === mine || clock < starts) ? 1 : 0;
    r.hands = damp(r.hands ?? 0, near, 9, tick);
    const k = ease(r.hands);
    body.sink(0.16 * k);
    body.bend(0.62 * k, 0);
    body.look(0, 0.2 * k);
    const cheers = mode === 'clash' || mode === 'end' ? 1 - k : 0;
    for (const [side, s] of [
      ['L', 1],
      ['R', -1],
    ]) {
      const { animal: a } = r,
        sin = Math.sin(a.heading),
        cos = Math.cos(a.heading);
      v.set(a.x - sin * 0.44 + cos * 0.13 * s, a.y + 0.98, a.z - cos * 0.44 - sin * 0.13 * s);
      body.arm(side, ...body.local(v, w).toArray(), { amount: k, out: 0.8 });
      if (cheers) body.arm(side, 0.34 * s, 1.3 + Math.sin(t * 9 + s) * 0.12, 0.3, { amount: cheers * 0.8, out: 1 });
    }
  };
  function set() {
    line = before = round = held = 0;
    ran = winner = null;
    for (const r of both) Object.assign(r, { z: r.side * APART, x: 0, turn: 0, go: 0, low: 0, rear: 0, paw: 0, push: 0, hands: 0 });
  }

  return {
    object,
    lights: [horn, wool, lime.material],
    fov: 44,
    settle() {
      const { x, z } = stage.spot(0, 0);
      lime.lay(ctx.heightAt, { x, z, turn: stage.heading });
      crowd.settle();
      set();
      for (const r of both) {
        r.x = r.side * 0.8;
        pose(r, 0);
      }
    },
    idle(dt) {
      t += dt;
      dust.update(dt);
      crowd.update(dt);
      const { position } = ctx.camera;
      for (const { beast, animal } of both) if (Math.hypot(position.x - animal.x, position.z - animal.z) < 60) beast.update(dt, position);
    },
    arrive() {
      set();
      stage.place(stage.hero, 0, -APART - 1.12);
      stage.place(stage.host, 0, APART + 1.12, Math.PI);
      cast.play(stage.hero, 'stand');
      cast.play(stage.host, 'stand');
      stage.hero.act = holds(mine);
      stage.host.act = holds(his);
      mode = 'rest';
    },
    begin() {
      set();
      meter = document.createElement('p');
      meter.className = 'play-balance duel';
      meter.append(document.createElement('i'));
      const power = document.createElement('p');
      power.className = 'play-meter';
      power.textContent = stage.word('power');
      bar = document.createElement('i');
      power.append(bar);
      stage.slot.replaceChildren(meter, power);
      ring = createRing(stage.slot);
      ring.hide();
      gather();
    },
    update(dt, phase) {
      t += dt;
      tick = dt;
      shake = Math.max(0, shake - dt * 1.6);
      if (phase === 'on') playing(dt);
      else for (const r of both) r.go = damp(r.go, 0, 5, dt);
      for (const r of both) pose(r, dt);
      dust.update(dt);
      crowd.update(dt);
    },
    leave() {
      set();
      for (const r of both) {
        r.x = r.side * 0.8;
        pose(r, 0);
        r.beast.x0 = r.animal.x;
        r.beast.z0 = r.animal.z;
      }
      const { x, z, heading } = stage.host.start;
      cast.place(stage.host, x, z, heading);
      crowd.settle();
    },
    /** From the side behind your ram; down among the hooves when they meet. */
    view(camera, dt) {
      close = damp(close, mode === 'charge' ? 0.55 : mode === 'clash' ? 1 : 0, mode === 'clash' ? 2.6 : 1.8, dt);
      const wide = clamp(1.5 / camera.aspect, 1, 1.8),
        side = mix(3.1, 2.3, (wide - 1) / 0.8), // on a narrow screen more from behind, or your own ram would be cut off
        at = line * 0.9;
      stage.spot(mix(side, 2.75 * wide, close), mix(-5.9 * wide, at - 1.5, close), mix(1.95, 1.0, close), camera.position);
      camera.position.y += sway(t * 22, 2) * 0.05 * shake;
      stage.spot(0, mix(-0.4, at + 0.05, close), mix(0.7, 0.72, close), look);
      look.x += sway(t * 19, 5) * 0.04 * shake;
      camera.lookAt(look);
    },
    get probe() {
      return { mode, clock, starts, held, line, round, ran: !!ran, pushes };
    },
  };
}
