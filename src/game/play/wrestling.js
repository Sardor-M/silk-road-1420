import * as THREE from 'three/webgpu';
import { drape, merged, painted, plain } from '../shapes.js';
import { clamp, createGussets, createRing, damp, ease, mix, sway } from './props.js';

const SECONDS = 80,
  APART = 0.74; // of a bout, and metres between the two
const LEAN = { first: 1.35, last: 0.72, rest: [0.45, 1.05] }; // seconds to answer a lean, at the start and the end; and between two leans
const GAIN = 0.27,
  LOSS = 0.34; // of the balance, for a right and a wrong answer
const CLOSING = 1.05,
  CLEAN = 0.09,
  SIDE = 0.2; // seconds the ring takes to close, and how far off still makes a halol and a yonbosh
const WAYS = [
    { x: -1, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ],
  ARROWS = { '-1,0': '←', '1,0': '→', '0,1': '↑', '0,-1': '↓' };
const FELT = [
  [0.5, 0.42, 0.3],
  [0.4, 0.05, 0.035],
  [0.07, 0.1, 0.24],
];
const THROW = 0.85,
  LIES = 0.9,
  RISES = 1.1;

/** A round felt with a border of points, as the steppe lays out for a feast. */
function felt() {
  const rings = new THREE.RingGeometry(0.01, 3.1, 96, 40).rotateX(-Math.PI / 2),
    p = rings.attributes.position,
    colours = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      r = Math.hypot(x, z),
      a = Math.atan2(z, x),
      teeth = Math.abs((((a / Math.PI) * 14 + 28) % 1) - 0.5) * 0.44;
    colours.set(
      r > 2.95
        ? FELT[2]
        : r > 2.52 + teeth
          ? FELT[1]
          : r > 2.42 && r < 2.5
            ? FELT[2]
            : r < 0.34 + 0.12 * Math.cos(a * 8)
              ? FELT[1]
              : FELT[0],
      i * 3,
    );
    p.setY(i, 0.025 + Math.sin(x * 5) * Math.sin(z * 4) * 0.004);
  }
  rings.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  rings.computeVertexNormals();
  return merged([rings, painted(new THREE.CylinderGeometry(3.1, 3.12, 0.05, 72, 1, true), FELT[2])]);
}

/** Kurash: go with the way the other leans, and throw when the balance is gone. */
export async function create(stage) {
  const { ctx, pointer, extras } = stage,
    object = new THREE.Group(),
    wool = plain(0.96),
    mat = new THREE.Mesh(felt(), wool);
  mat.receiveShadow = true;
  object.add(mat);
  const gussets = createGussets(object);
  const middle = new THREE.Vector3(),
    eye = new THREE.Vector3(),
    to = new THREE.Vector3(),
    v = new THREE.Vector3();
  const turn = 0.5;
  let t = 0,
    state = 'rest',
    clock = 0,
    left = 0,
    way = null,
    balance = 0,
    lean = { x: 0, y: 0 },
    mine = { x: 0, y: 0 },
    rest = 1,
    score = null,
    thrown = null,
    ring = null,
    tile = null,
    meter = null,
    busy = 0,
    shake = 0,
    over = null;

  function arms(body, x, y, how) {
    body.arm('L', x, y, 0.1, how);
    body.arm('R', -x, y, 0.1, how);
  }
  /** Bent elbows would open the dark folds at the sides of his coat. */
  const hang = (body, amount = 1) => arms(body, 0.3, 0.9, { amount, out: 0.3, down: 0, back: 1 });

  /** Both hold each other's belts. other: whom they hold; own: how they lean themselves; k: 1 while they grip. */
  const grip = (other, own, sign) => (body) => {
    const p = sign > 0 ? stage.hero : stage.host,
      fly = thrown && thrown.who === p ? thrown : null,
      does = thrown && thrown.who !== p ? thrown : null;
    const k = fly ? 1 - ease(fly.k * 3) : does ? 1 - ease((does.k - 0.75) * 4) : 1;
    // a belted robe hangs close: the knee stays under it, above all while the back does the work
    const throws = does ? Math.sin(Math.PI * clamp(does.k, 0, 1)) : 0,
      low = k * (1 - Math.min(1, throws * 1.6)) * (p === stage.hero ? 0.35 : 1);
    body.sink(0.1 * low + sway(t * 1.8, sign) * 0.015 * k);
    body.bend(
      0.42 * k + 0.5 * throws + own.y * -0.24,
      own.x * -0.3,
      does ? 1.1 * Math.sin(Math.PI * clamp(does.k * 0.8, 0, 1)) : sway(t * 1.3, sign * 2) * 0.05,
    );
    if (does && p === stage.host && k < 1) hang(body, 1 - k);
    if (k > 0.02) {
      const far = APART / p.width;
      body.arm('R', -0.17, 1.02, far * 0.8, { amount: k, out: 1, down: 0.5 });
      body.arm('L', 0.2, 1.3, far * 0.74, { amount: k, out: 1, down: 0.35 });
    }
    body.look(0.1 * sign, -0.12 * k);
    const a = body.foot('L'),
      b = body.foot('R'),
      step = Math.max(0, sway(t * 2.4, sign * 3)) * 0.06 * low;
    body.leg('L', a.x + 0.05, a.y + step, a.z + 0.2 * low - 0.1 * throws);
    body.leg('R', b.x - 0.05, b.y, b.z - 0.16 * k);
    body.tilt(own.y * -0.1, own.x * -0.12);
    if (fly) fall(body, fly);
    if (p === stage.hero) mend(body);
  };
  const mend = (body) => gussets.follow(body, stage.hero);
  /** Over the hip in an arc, and flat on the back. */
  function fall(body, { k, up }) {
    const f = ease(k),
      lies = f * (1 - ease(up));
    body.tilt(-1.5 * lies, 0, 0.95 * Math.sin(Math.PI * Math.min(1, f)) * (up ? 0 : 1));
    // the arms fly out to break the fall
    const amount = ease(k * 1.6) * (1 - ease(up * 1.5));
    if (amount > 0.02) arms(body, 0.5, 1.04, { amount, out: 1, down: 0.4, back: 0.2 });
    body.shift(0, (Math.sin(Math.PI * clamp(k, 0, 1)) * 0.46 + 0.13 * lies) * (up ? 1 - ease(up) : 1), 0);
  }
  function stand() {
    const h = stage.heading + turn + sway(t * 0.35, 7) * 0.12,
      sin = Math.sin(h),
      cos = Math.cos(h),
      half = APART / 2;
    stage.spot(sway(t * 0.5, 1) * 0.12, sway(t * 0.44, 4) * 0.12, 0.03, middle);
    for (const [p, s, own] of [
      [stage.hero, -1, mine],
      [stage.host, 1, lean],
    ]) {
      const fly = thrown?.who === p ? thrown : null,
        side = fly ? ease(fly.k * 1.1) * (1 - ease(fly.up)) : 0;
      p.x = middle.x + sin * half * s - cos * side * 1.05;
      p.z = middle.z + cos * half * s + sin * side * 1.05;
      p.y = middle.y;
      p.heading = h + (s > 0 ? Math.PI : 0) + side * 0.9 + own.x * 0.05;
    }
  }

  const word = (key) => stage.word(key);
  function pause() {
    state = 'wait';
    clock = 0;
    way = null;
    rest = mix(...LEAN.rest, Math.random());
    tile.hidden = true;
  }
  function answer(right, why) {
    balance = clamp(balance + (right ? GAIN : -LOSS), -1, 1);
    stage.sound(right ? 'robe' : 'step earth', { level: right ? 2.2 : 1.8 });
    mine = right ? { x: way.x * 0.6, y: way.y * 0.6 } : { x: -way.x, y: -way.y };
    if (!right) {
      stage.call(word(why), false);
      shake = 0.5;
    }
    tile.classList.add(right ? 'good' : 'bad');
    if (balance >= 0.999) {
      state = 'ready';
      clock = 0;
      tile.hidden = true;
      return;
    }
    if (balance <= -0.999) {
      begin(stage.hero, 'yonbosh');
      return;
    }
    pause();
  }
  /** Somebody goes down. what: halol, yonbosh or chala. */
  function begin(who, what) {
    thrown = { who, what, k: 0, up: 0, lies: 0, called: false };
    state = 'throw';
    clock = 0;
    balance = 0;
    tile.hidden = true;
    ring.hide();
    stage.sound('robe', { level: 2.6, rate: 0.8 });
  }
  function throwing(dt) {
    const it = thrown;
    if (it.k < 1) {
      it.k = Math.min(1, it.k + dt / THROW);
      if (it.k === 1) {
        shake = 1;
        stage.sound('step earth', { level: 3, rate: 0.7 });
        stage.sound('robe', { level: 2.4, rate: 0.7 });
      }
      return;
    }
    if (!it.called) {
      it.called = true;
      const win = it.who === stage.host;
      if (it.what !== 'chala') score[win ? 'me' : 'you'] += it.what === 'halol' ? 2 : 1;
      else if (win) score.small++;
      stage.call(win ? word(it.what) : word('down'), win);
      if (win && it.what === 'halol') score.clean = true;
      if (win) {
        stage.sound('whistle', { level: 1.2 });
        extras.forEach((p, i) => {
          if (i % 2 === 0) ctx.modules.people.play(p, p.clipFirst.startsWith('sit') ? p.clipFirst : 'wave');
        });
      }
    }
    it.lies += dt;
    if (it.lies < LIES) return;
    if (score.me >= 2 || score.you >= 2) {
      end();
      return;
    }
    it.up = Math.min(1, it.up + dt / RISES);
    if (it.up === 1) {
      thrown = null;
      extras.forEach((p) => ctx.modules.people.play(p, p.clipFirst));
      pause();
    }
  }
  function end() {
    state = 'rest';
    tile.hidden = true;
    ring.hide();
    const { me, you, small, clean } = score,
      won = me > you || (me === you && small > 0);
    over = won ? 'won' : me === you ? 'even' : 'lost';
    stage.finish({ medal: won ? (clean && !you ? 3 : me >= 2 ? 2 : 1) : 0, line: word(over) });
  }

  function playing(dt) {
    clock += dt;
    if (!thrown) left -= dt;
    const { flick } = pointer,
      late = 1 - left / SECONDS;
    if (state === 'wait') {
      lean = { x: damp(lean.x, 0, 7, dt), y: damp(lean.y, 0, 7, dt) };
      if (left <= 0) {
        end();
        return;
      }
      if (clock > rest) {
        way = WAYS[Math.floor(Math.random() * 4)];
        state = 'lean';
        clock = 0;
        tile.hidden = false;
        tile.className = 'play-way';
        tile.textContent = ARROWS[`${way.x},${way.y}`];
        stage.sound('robe', { level: 1 });
      }
    } else if (state === 'lean') {
      const time = mix(LEAN.first, LEAN.last, late);
      lean = { x: damp(lean.x, way.x, 9, dt), y: damp(lean.y, way.y, 9, dt) };
      tile.style.setProperty('--left', clamp(1 - clock / time, 0, 1).toFixed(3));
      if (flick) answer(flick.x === way.x && flick.y === way.y, 'wrong');
      else if (clock > time) answer(false, 'late');
    } else if (state === 'ready') {
      const k = 1 - clock / CLOSING,
        near = Math.abs(k);
      lean = { x: sway(t * 5, 1) * 0.7, y: sway(t * 5, 4) * 0.7 };
      ring.show(stage.project(v.copy(stage.host).setY(stage.host.y + 1.15)), 74 + Math.max(0, k) * 240, near < CLEAN);
      if (pointer.pressed || clock > CLOSING + SIDE) begin(stage.host, near < CLEAN ? 'halol' : near < SIDE ? 'yonbosh' : 'chala');
    } else if (state === 'throw') throwing(dt);
    mine = { x: damp(mine.x, 0, 3, dt), y: damp(mine.y, 0, 3, dt) };
    if (state !== 'ready') ring.hide();
    if (state === 'rest') return;
    if (way && state === 'lean') {
      const p = stage.project(v.copy(stage.host).setY(stage.host.y + 2.15));
      tile.style.translate = `${p.x - 32}px ${Math.max(76, p.y - 66)}px`;
    }
    stage.hint(state === 'ready' ? word('now') : state === 'throw' ? '' : word('watch'));
    meter.firstChild.style.left = `${50 + balance * 50}%`;
    stage.show(stage.word('score', score.me, score.you, Math.max(0, Math.ceil(left))));
  }

  const rounds = [
    [2.6, 1.9, 'x'],
    [-2.7, 1.6],
    [2.9, -0.4],
    [-3.0, -0.5],
    [0.6, 3.5],
  ];
  return {
    get probe() {
      return { state, clock, way, ring: 1 - clock / CLOSING };
    },
    object,
    lights: [wool, gussets.material],
    fov: 48,
    settle() {
      const { x, z } = stage.spot(0, 0);
      drape(mat, ctx.heightAt, { x, z, turn: stage.heading, above: 0.012 });
      extras.forEach((p, i) => {
        const [x, z] = rounds[i];
        stage.place(p, x * 1.22, z * 1.22, Math.atan2(-x, -z));
      });
    },
    idle(dt) {
      for (const p of extras) stage.cast.rest(p, dt);
    },
    arrive() {
      stage.place(stage.hero, 0, -APART / 2);
      stage.place(stage.host, 0, APART / 2, Math.PI);
      ctx.modules.people.play(stage.hero, 'stand');
      ctx.modules.people.play(stage.host, 'stand');
      Object.assign(lean, { x: 0, y: 0 });
      mine = { x: 0, y: 0 };
      thrown = null;
      state = 'rest';
      over = null;
      stage.hero.act = mend;
      stage.host.act = (body) => hang(body);
      gussets.show(true);
      busy = 0;
    },
    begin() {
      score = { me: 0, you: 0, small: 0, clean: false };
      left = SECONDS;
      balance = 0;
      thrown = null;
      busy = 1;
      stage.hero.act = grip(stage.host, mine, 1);
      stage.host.act = grip(stage.hero, lean, -1);
      tile = document.createElement('b');
      tile.className = 'play-way';
      meter = document.createElement('p');
      meter.className = 'play-balance';
      meter.append(document.createElement('i'));
      stage.slot.replaceChildren(meter, tile);
      ring = createRing(stage.slot);
      pause();
    },
    update(dt, phase) {
      t += dt;
      shake = Math.max(0, shake - dt * 2);
      if (phase === 'on') playing(dt);
      if (busy) {
        // the poses read the leans of this moment
        stage.hero.act = grip(stage.host, mine, 1);
        stage.host.act = grip(stage.hero, lean, -1);
        stand();
      }
      if (phase === 'over' && busy) {
        // a bow after the bout, whoever won
        busy = 0;
        thrown = null;
        stage.hero.act = mend;
        stage.host.act = null;
        for (const p of [stage.hero, stage.host]) ctx.modules.people.play(p, 'bow');
      }
      for (const p of extras) stage.cast.rest(p, dt);
    },
    leave() {
      gussets.show(false);
      stage.host.act = null;
      busy = 0;
      thrown = null;
      const { x, z, heading } = stage.host.start;
      stage.cast.place(stage.host, x, z, heading);
    },
    view(camera) {
      stage.spot(1.5 + sway(t * 0.2, 3) * 0.3, -3.0, 1.75, camera.position);
      stage.spot(0, 0.1, 0.95, to);
      camera.position.y += sway(t * 14, 2) * 0.03 * shake;
      camera.lookAt(eye.copy(to));
    },
  };
}
