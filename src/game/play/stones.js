import * as THREE from 'three/webgpu';
import { drape, plain } from '../shapes.js';
import { clamp, createCrowd, createCursor, createRing, damp, ease } from './props.js';

/** What is swept up with each throw, stage by stage: ones, twos, three and one, and all four. */
const STAGES = [[1, 1, 1, 1], [2, 2], [3, 1], [4]],
  LIVES = 3;
const FLIGHT = [1.7, 1.75, 1.8, 1.9],
  UP = 0.5,
  DRIFT = [0.015, 0.04, 0.06, 0.08]; // seconds in the air, metres up, and how far beside the hand it comes down
const PICK = 0.05,
  CATCH = 0.1; // metres
const TOSS = { x: -0.23, z: -0.2 },
  REACH = { x: 0.4, back: -0.3, ahead: 0.36 };
const PEBBLES = [
  [0.46, 0.4, 0.33],
  [0.3, 0.27, 0.25],
  [0.52, 0.33, 0.22],
  [0.36, 0.38, 0.36],
  [0.62, 0.56, 0.47],
];
const CLOTH = { ground: [0.36, 0.06, 0.045], light: [0.62, 0.5, 0.33], dark: [0.05, 0.08, 0.18] };

/** A small felt with a border of ram's horns, softly creased. */
function felt() {
  const g = new THREE.PlaneGeometry(1.3, 1.1, 150, 126).rotateX(-Math.PI / 2),
    p = g.attributes.position,
    colours = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      edge = Math.min(0.65 - Math.abs(x), 0.55 - Math.abs(z)),
      along = Math.abs(x) / 0.65 > Math.abs(z) / 0.55 ? z : x,
      u = ((((along / 0.13) % 1) + 1) % 1) - 0.5,
      k = (edge - 0.085) / 0.04,
      curl = Math.abs(Math.hypot(Math.abs(u) - 0.24, k * 0.35) - 0.17) < 0.06 || (Math.abs(u) < 0.05 && k < 0.6 && k > -1);
    const c = edge < 0.022 ? CLOTH.dark : edge < 0.15 ? (curl ? CLOTH.light : CLOTH.dark) : edge < 0.165 ? CLOTH.light : CLOTH.ground,
      worn = 0.88 + 0.12 * Math.sin(x * 60 + Math.sin(z * 47) * 2) * Math.sin(z * 71);
    colours.set(
      c.map((it) => it * worn),
      i * 3,
    );
    p.setY(i, 0.012 + 0.004 * Math.sin(x * 9 + z * 4) + 0.003 * Math.sin(z * 14 - x * 3) - (edge < 0.02 ? 0.01 : 0));
  }
  return g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
}
function pebble(size, rgb, seed) {
  const g = new THREE.SphereGeometry(1, 30, 22),
    p = g.attributes.position,
    colours = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      k = 1 + 0.07 * Math.sin(x * 2.3 + seed) + 0.06 * Math.sin(z * 2.9 + seed * 2) + 0.04 * Math.sin(y * 3.7 + seed * 3),
      spots =
        0.86 + 0.14 * Math.sin(x * 19 + seed) * Math.sin(y * 23) * Math.sin(z * 17 + seed) + (Math.abs(y + x * 0.3 - 0.2) < 0.05 ? 0.3 : 0);
    p.setXYZ(i, x * k * size * 1.18, y * k * size * 0.8, z * k * size);
    colours.set(
      rgb.map((it) => it * spots),
      i * 3,
    );
  }
  g.computeVertexNormals();
  return g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
}

/** Besh tosh: throw one pebble up, sweep the others off the cloth, and be back before it lands. */
export async function create(stage) {
  const { ctx, pointer } = stage,
    object = new THREE.Group(),
    wool = plain(0.97),
    stone = plain(0.5),
    cloth = new THREE.Mesh(felt(), wool);
  cloth.receiveShadow = true;
  object.add(cloth);
  const stones = PEBBLES.map((rgb, i) => {
    const mesh = new THREE.Mesh(pebble(0.0165, rgb, i * 1.7 + 1), stone);
    mesh.castShadow = mesh.receiveShadow = true;
    object.add(mesh);
    return { mesh, at: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), k: 1, where: 'cloth', order: 0, turn: i };
  });
  const [thrown, ...others] = stones,
    cursor = createCursor(pointer, { speed: 1.25 }),
    crowd = createCrowd(
      stage,
      [
        [0.95, 1.15],
        [-1, 1.05],
      ],
      [0, 0],
    );
  const hand = new THREE.Vector3(),
    want = new THREE.Vector3(),
    v = new THREE.Vector3(),
    home = new THREE.Vector3(),
    falls = new THREE.Vector3(),
    ray = new THREE.Vector3(),
    middle = new THREE.Vector3();
  let t = 0,
    mode = 'rest',
    clock = 0,
    level = 0,
    turn = 0,
    lives = LIVES,
    missed = 0,
    got = 0,
    seconds = 1.6,
    ring = null,
    palms = null,
    down = 0;

  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const lies = (x, z, out) => stage.spot(x, z, 0.031, out);

  /** Drops the four stones on the cloth, apart from each other and from the hand. */
  function scatter() {
    const near = [0.3, 0.26, 0.2, 0.13][level],
      places = [];
    for (let tries = 0; places.length < 4 && tries < 400; tries++) {
      const x = 0.05 + (Math.random() - 0.5) * 2 * near,
        z = 0.07 + (Math.random() - 0.5) * 1.5 * near;
      if (places.every(([a, b]) => Math.hypot(a - x, b - z) > 0.075) && Math.hypot(x - TOSS.x, z - TOSS.z) > 0.14) places.push([x, z]);
    }
    others.forEach((s, i) => {
      const [x, z] = places[i] ?? [i * 0.08, 0.05];
      s.from.copy(hand);
      lies(x, z, s.to);
      s.k = -0.08 * i;
      s.where = 'cloth';
      s.turn = Math.random() * 6;
    });
    stage.sound('knock', { at: middle, level: 0.8, rate: 2.2 });
  }
  function ready() {
    mode = 'ready';
    clock = 0;
    got = 0;
  }
  function toss() {
    mode = 'air';
    clock = 0;
    seconds = FLIGHT[level];
    const a = Math.random() * 6.283,
      r = DRIFT[level];
    stage.spot(TOSS.x + Math.cos(a) * r, TOSS.z + Math.abs(Math.sin(a)) * r, 0.07, falls);
    thrown.from.copy(thrown.at);
    stage.sound('robe', { level: 1.2, rate: 1.5 });
  }
  const need = () => STAGES[level][turn];

  function caught() {
    stage.sound('knock', { at: hand, level: 1.3, rate: 1.7 });
    stage.sound('smallbell', { at: hand, level: 1.1, rate: 1 + 0.12 * turn + 0.1 * level });
    turn++;
    for (const s of others)
      if (s.where === 'hand') {
        s.where = 'won';
        s.from.copy(s.at);
        s.k = 0;
        lies(0.44, -0.26 + others.indexOf(s) * 0.055, s.to);
      }
    mode = 'next';
    clock = 0;
    if (turn < STAGES[level].length) return;
    turn = 0;
    level++;
    stage.call(level < 4 ? stage.word('stage', level + 1) : stage.word('done'));
    if (level === 4) {
      mode = 'end';
      crowd.cheer();
    }
  }
  function drop(why) {
    missed++;
    lives--;
    stage.call(stage.word(why), false);
    stage.sound('knock', { at: falls, level: 1.8, rate: 1.4 });
    for (const s of others)
      if (s.where === 'hand') {
        s.where = 'cloth';
        s.from.copy(s.at);
        s.k = 0;
        lies((Math.random() - 0.4) * 0.3, Math.random() * 0.18, s.to);
      }
    mode = lives ? 'next' : 'end';
    clock = 0;
  }
  function over() {
    mode = 'rest';
    ring.hide();
    const all = level === 4;
    stage.finish({
      medal: all ? (missed <= 1 ? 3 : 2) : level >= 2 ? 1 : 0,
      line: all ? stage.word('won', missed) : stage.word('lost', level + 1),
    });
  }

  /** Where the pointer meets the cloth. */
  function pointed() {
    const { camera } = ctx;
    ray.set(cursor.x, cursor.y, 0.5).unproject(camera).sub(camera.position).normalize();
    const far = (middle.y + 0.05 - camera.position.y) / Math.min(-0.05, ray.y);
    v.copy(camera.position).addScaledVector(ray, far).sub(middle);
    const sin = Math.sin(stage.heading),
      cos = Math.cos(stage.heading),
      x = clamp(v.x * cos - v.z * sin, -REACH.x, REACH.x),
      z = clamp(v.z * cos + v.x * sin, REACH.back, REACH.ahead);
    return stage.spot(x, z, 0.055, want);
  }

  function playing(dt) {
    clock += dt;
    if (mode === 'ready' || mode === 'air') cursor.move(dt);
    if (mode === 'ready') {
      stage.spot(TOSS.x, TOSS.z, 0.09, home);
      hand.lerp(home, 1 - Math.exp(-11 * dt));
      thrown.where = 'palm';
      if (pointer.pressed && clock > 0.25) toss();
    } else if (mode === 'air') {
      const k = clock / seconds;
      hand.lerp(pointed(), 1 - Math.exp(-20 * dt));
      // up out of the hand and down beside it
      thrown.where = 'air';
      thrown.at.lerpVectors(thrown.from, falls, clamp(k * 1.05 - 0.02, 0, 1));
      thrown.at.y += 4 * UP * k * (1 - k);
      if (got < need())
        for (const s of others) {
          if (s.where !== 'cloth' || s.k < 1 || flat(s.at, hand) > PICK || got >= need()) continue;
          s.where = 'hand';
          s.order = got++;
          stage.sound('scratch', { at: s.at, level: 1.4, rate: 1.5 });
          stage.sound('knock', { at: s.at, level: 0.7, rate: 2.4 + got * 0.15 });
        }
      ring.show(stage.project(falls), 52 + (1 - k) * 170, got >= need());
      if (k >= 1) {
        ring.hide();
        if (got < need()) drop('few');
        else if (flat(hand, falls) > CATCH) drop('dropped');
        else caught();
      }
    } else {
      ring.hide();
      stage.spot(TOSS.x, TOSS.z, 0.09, home);
      hand.lerp(home, 1 - Math.exp(-6 * dt));
      if (thrown.where === 'air') {
        // it fell on the cloth, or lies in the hand
        thrown.at.y = damp(thrown.at.y, middle.y + 0.03, 14, dt);
        if (clock > 0.45) thrown.where = 'palm';
      }
      if (clock > (mode === 'end' ? 1.5 : 1.05)) {
        if (mode === 'end') {
          over();
          return;
        }
        if (turn === 0 && others.some((s) => s.where !== 'cloth')) scatter();
        ready();
      }
    }
    const name = mode === 'ready' ? 'toss' : mode === 'air' ? (got < need() ? 'sweep' : 'back') : '';
    stage.hint(name && stage.word(name, need() - got));
    stage.show(stage.word('score', Math.min(level + 1, 4), lives));
  }

  const eyes = new THREE.Vector3();
  /** Your own right hand: palm up to throw and catch, palm down to sweep. */
  function show(dt) {
    const sweeping = mode === 'air' && got < need() && clock > 0.12;
    down = damp(down, sweeping ? 1 : 0, 16, dt);
    const { hands } = ctx.explore.visitor,
      which = sweeping ? palms.sweep : palms.hold;
    for (const it of [palms.sweep, palms.hold]) {
      eyes.copy(hand);
      eyes.y += it === palms.sweep ? 0.03 : -0.012;
      eyes.applyMatrix4(ctx.camera.matrixWorldInverse);
      it.at(-eyes.x, eyes.y, -eyes.z);
    }
    hands.to('right', which.pose, 0.16);
  }
  function lay(dt) {
    for (const s of stones) {
      if (s.where === 'palm') s.at.lerp(v.copy(hand).setY(hand.y + 0.016), 1 - Math.exp(-24 * dt));
      else if (s.where === 'hand') {
        const a = s.order * 1.7;
        s.at.lerp(v.set(hand.x + Math.cos(a) * 0.017, hand.y + 0.004 - down * 0.018, hand.z + Math.sin(a) * 0.017), 1 - Math.exp(-30 * dt));
      } else if (s.where === 'cloth' || s.where === 'won') {
        s.k = Math.min(1, s.k + dt * 2.6);
        s.at.lerpVectors(s.from, s.to, ease(Math.max(0, s.k)));
        s.at.y += Math.sin(Math.PI * clamp(s.k, 0, 1)) * 0.07;
      }
      s.mesh.position.copy(s.at);
      if (s.where === 'air' || s.k < 1) s.turn += dt * 5;
      s.mesh.rotation.set(s.where === 'air' ? s.turn : 0, s.turn, 0);
    }
  }
  function set() {
    level = turn = 0;
    others.forEach((s, i) => {
      s.where = 'cloth';
      lies([0.02, 0.17, -0.09, 0.1][i], [0.16, 0.06, 0.04, -0.06][i], s.to);
      s.from.copy(s.to);
      s.k = 1;
    });
    thrown.where = 'cloth';
    thrown.k = 1;
    lies(-0.2, -0.12, thrown.to);
    thrown.from.copy(thrown.to);
  }

  return {
    object,
    lights: [wool, stone],
    fov: 46,
    settle() {
      const { x, z } = stage.spot(0, 0, 0, middle);
      drape(cloth, ctx.heightAt, { x, z, turn: stage.heading, above: 0.006 });
      crowd.settle();
      set();
      lay(1);
    },
    idle(dt) {
      crowd.update(dt);
    },
    arrive() {
      stage.cast.hide(stage.hero);
      const { hands } = ctx.explore.visitor;
      palms ??= {
        hold: hands.contact('right', { fingers: 'cradle', turn: [-46, -6, -84] }),
        sweep: hands.contact('right', { fingers: 'rim', turn: [-22, -12, 82] }),
      };
      hands.to('left', 'hang', 0.1);
      ctx.explore.handsOut = true;
      stage.spot(TOSS.x, TOSS.z, 0.09, hand);
      cursor.x = 0.2;
      cursor.y = -0.2;
      set();
      thrown.where = 'palm';
      mode = 'rest';
    },
    begin() {
      set();
      lives = LIVES;
      missed = 0;
      stage.slot.replaceChildren();
      ring = createRing(stage.slot);
      ring.hide();
      scatter();
      ready();
    },
    update(dt, phase) {
      t += dt;
      if (phase === 'on') playing(dt);
      show(dt);
      lay(dt);
      crowd.update(dt);
      stage.cast.rest(stage.host, dt);
    },
    leave() {
      ctx.explore.handsOut = false;
      ctx.explore.visitor.hands.rest(0.1);
      set();
      lay(1);
    },
    /** Kneeling at the cloth, with your friend across from you. */
    view(camera) {
      const wide = clamp(1.3 / camera.aspect, 1, 1.7);
      stage.spot(Math.sin(t * 0.4) * 0.006, -0.7 * wide, 0.84 * wide + Math.sin(t * 0.55) * 0.004, camera.position);
      stage.spot(0, 0.24, 0.1, v);
      camera.lookAt(v);
    },
    get probe() {
      const s = others.find((it) => it.where === 'cloth' && it.k >= 1);
      const to = mode === 'air' && got < need() ? s?.at : falls;
      if (!to) return { mode, clock };
      v.copy(to).project(ctx.camera);
      return { mode, clock, want: { x: v.x - cursor.x, y: v.y - cursor.y }, got, level, turn, lives };
    },
  };
}
