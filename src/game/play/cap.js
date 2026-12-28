import * as THREE from 'three/webgpu';
import { plain } from '../shapes.js';
import { clamp, createDust, createLine, createRing, damp, ease, mix, sway } from './props.js';

const SECONDS = 70,
  DROPS = 3,
  MEDALS = [5, 9, 14]; // catches for bronze, silver and gold
const FLIGHT = [1.4, 0.8],
  QUICKER = 0.045,
  HIGH = 0.85; // seconds a throw takes at first and at most speed, what every catch takes off, metres it rises
const CHOOSE = 2.3,
  HOLDS = 0.5; // seconds you have to pass it on, and others take
const ASIDE = 0.5,
  CATCH = 0.24; // metres beside you at which it comes down, and how far off still catches
const SHOULDER = 1.43,
  BACK = 0.1;
/** Your own tower and the three others: on their left, straight ahead, and on the right. */
const MINE = { x: 0, z: -2.5 },
  TOWERS = [
    { x: 2.55, z: 0.7 },
    { x: 0, z: 2.7 },
    { x: -2.55, z: 0.7 },
  ];

/** A stitched skullcap with four folds, a band of arches and an almond on every side. */
function capShape() {
  const g = new THREE.SphereGeometry(1, 96, 40, 0, Math.PI * 2, 0, Math.PI / 2),
    p = g.attributes.position,
    colours = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      a = Math.atan2(z, x),
      quarter = ((((a / (Math.PI / 2)) % 1) + 1) % 1) - 0.5, // 0 in the middle of a side
      fold = Math.exp(-(((0.5 - Math.abs(quarter)) / 0.09) ** 2)),
      up = 1 - Math.acos(clamp(y, 0, 1)) / (Math.PI / 2),
      wide = 0.093 * Math.min(1, (1 - up) * 1.9 + 0.02) * (1 + 0.05 * fold * (1 - up));
    const flat = Math.hypot(x, z) || 1;
    p.setXYZ(i, (x / flat) * wide, 0.092 * Math.min(1, up * 1.35) * (1 + 0.1 * fold * up), (z / flat) * wide);
    const arch = Math.abs(((((a / (Math.PI / 12)) % 1) + 1) % 1) - 0.5),
      band = up < 0.24 && Math.abs(Math.hypot(arch, (up - 0.05) * 3.2) - 0.36) < 0.07,
      seam = Math.abs(up - 0.27) < 0.018,
      bx = quarter * (1.15 - up) * 2.2,
      by = (up - 0.56) / 0.25,
      almond = Math.hypot(bx * (1.9 + by * 0.7), by + bx * 0.9),
      flower = almond < 0.95 && (almond > 0.74 || Math.hypot(bx * 2.2, by + 0.25) < 0.22);
    colours.set(band || seam || flower ? [0.9, 0.86, 0.76] : fold > 0.75 && up > 0.27 ? [0.3, 0.04, 0.05] : [0.012, 0.02, 0.035], i * 3);
  }
  g.computeVertexNormals();
  return g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
}

/** Doʻppi tashlar: towers of two in a ring throw a skullcap from one to the other. */
export async function create(stage) {
  const { ctx, pointer, extras, cast } = stage,
    object = new THREE.Group(),
    cloth = plain(0.9, { side: THREE.DoubleSide }),
    cap = new THREE.Mesh(capShape(), cloth),
    lime = createLine(3.5, 0.06),
    dust = createDust(ctx, 30);
  cap.scale.setScalar(1.35);
  cap.castShadow = true;
  object.add(cap, lime.mesh, dust.object);
  const towers = TOWERS.map((at, i) => ({ ...at, under: extras[i * 2], top: extras[i * 2 + 1], lift: 0, bob: i * 2 }));
  const at = new THREE.Vector3(),
    from = new THREE.Vector3(),
    to = new THREE.Vector3(),
    v = new THREE.Vector3(),
    look = new THREE.Vector3(),
    mine = { lift: 0, bob: 7, reach: 0, side: 0 };
  let t = 0,
    mode = 'rest',
    clock = 0,
    left = 0,
    holder = 1,
    goal = -1,
    caller = 0,
    off = 0,
    passes = 0,
    caught = 0,
    drops = 0,
    seconds = 1.3,
    ring = null,
    up = 0,
    happy = 0,
    wrong = false,
    lost = null;

  const isMine = (i) => i < 0,
    topOf = (i) => (isMine(i) ? stage.hero : towers[i].top);
  /** Where the hands of the one on top are, `aside` metres to their left. */
  function hands(i, out, aside = 0) {
    const p = topOf(i),
      sin = Math.sin(p.heading),
      cos = Math.cos(p.heading),
      a = isMine(i) ? aside : 0;
    return out.set(p.x + sin * 0.3 + cos * a, p.y + 1.84 * p.height, p.z + cos * 0.3 - sin * a);
  }
  function build(under, top, { x, z }, it) {
    const middle = Math.atan2(-x, 0.2 - z);
    stage.spot(x, z, 0, v);
    Object.assign(under, { x: v.x, z: v.z, y: v.y, heading: stage.heading + middle });
    const lean = sway(t * 0.9, it.bob) * 0.035,
      sin = Math.sin(under.heading),
      cos = Math.cos(under.heading),
      high = ease(up) * SHOULDER * under.height;
    Object.assign(top, {
      x: v.x - sin * BACK + cos * lean,
      z: v.z - cos * BACK - sin * lean,
      y: v.y + high,
      heading: under.heading,
      raised: true,
    });
  }
  const carries = (it) => (body) => {
    const k = ease(up);
    body.sink(0.03 + Math.abs(sway(t * 1.1, it.bob)) * 0.025);
    body.bend(0.03, sway(t * 0.9, it.bob) * 0.05);
    body.arm('L', 0.19, 1.62, 0.0, { amount: k, out: 1, down: 0.6 });
    body.arm('R', -0.19, 1.62, 0.0, { amount: k, out: 1, down: 0.6 });
    const l = body.foot('L'),
      r = body.foot('R');
    body.leg('L', l.x + 0.06, l.y, l.z + 0.06);
    body.leg('R', r.x - 0.06, r.y, r.z - 0.05);
  };
  /** Feet on the shoulders, arms up for the cap; whoever wants it waves. */
  const stands = (i, it) => (body) => {
    const mineIs = isMine(i),
      waves = mode === 'mine' && !mineIs && caller === i,
      busy = (goal === i && mode === 'flies') || (holder === i && mode !== 'flies'),
      want = waves ? 1 : busy ? 1 : 0.28;
    it.lift = damp(it.lift, want, 9, 0.016);
    const wide = it.lift < 0.9 && !busy ? 0.42 : waves ? 0.26 : 0.1,
      side = mineIs ? mine.side : 0,
      beat = waves ? Math.sin(t * 13) * 0.13 : 0;
    const l = body.foot('L'),
      r = body.foot('R');
    body.leg('L', 0.15, l.y, 0.0);
    body.leg('R', -0.15, r.y, 0.0);
    body.bend(0.02, side * 0.42 + sway(t * 0.9, it.bob + 1) * 0.06);
    body.look(0, 0.1 + it.lift * 0.2);
    const h = mix(1.12, 1.84, it.lift),
      z = mix(0.14, 0.3, it.lift);
    body.arm('L', wide + side + beat, h, z, { out: 1, down: 0.5 });
    body.arm('R', -wide + side + beat, h, z, { out: 1, down: 0.5 });
  };

  function send(next) {
    hands(holder, from, mine.side);
    goal = next;
    off = isMine(next) ? [-ASIDE, 0, ASIDE][Math.floor(Math.random() * 3)] + (Math.random() - 0.5) * 0.12 : 0;
    seconds = Math.max(FLIGHT[1], FLIGHT[0] - caught * QUICKER);
    mode = 'flies';
    clock = 0;
    stage.sound('robe', { at: from, level: 1.6, rate: 1.4 });
  }
  function take(who) {
    holder = who;
    mode = isMine(who) ? 'mine' : 'theirs';
    clock = 0;
    stage.sound('cloth', { at, level: 2 });
    if (!isMine(who)) {
      passes++;
      return;
    }
    caught++;
    happy = 1;
    let next = caller;
    while (next === caller) next = Math.floor(Math.random() * 3);
    caller = next;
    stage.sound('smallbell', { level: 1.5, rate: 1 + Math.min(12, caught) * 0.03 });
    if (MEDALS.includes(caught)) stage.call(stage.word('cheer'));
  }
  function fall(why) {
    drops++;
    lost = { v: v.set((Math.random() - 0.5) * 0.5, 0.4, (Math.random() - 0.5) * 0.5).clone(), lies: false };
    mode = 'fell';
    clock = 0;
    ring.hide();
    stage.call(stage.word(why), false);
  }
  /** Which of the three you mean: a direction, or a press on the tower itself. */
  function chosen() {
    const { flick } = pointer;
    if (flick) return flick.x < 0 ? 0 : flick.x > 0 ? 2 : flick.y > 0 ? 1 : null;
    if (!pointer.pressed) return null;
    let best = 0,
      least = Infinity;
    towers.forEach((_, i) => {
      const p = stage.project(hands(i, v)),
        d = Math.abs(p.x - pointer.client.x);
      if (d < least) [best, least] = [i, d];
    });
    return best;
  }
  function over() {
    mode = 'rest';
    ring.hide();
    stage.finish({ medal: MEDALS.filter((n) => caught >= n).length, line: stage.word('end', caught) });
  }

  function playing(dt) {
    clock += dt;
    left -= dt;
    const s = pointer.steer(0.55),
      comes = mode === 'flies' && isMine(goal);
    mine.side = damp(mine.side, comes || mode === 'mine' ? -s.x * ASIDE * 1.06 : 0, comes ? 10 : 3, dt);
    if (mode === 'theirs') {
      hands(holder, at);
      ring.hide();
      if (clock > HOLDS) {
        // the others pass it on once or twice before it is your turn again
        let next = Math.floor(Math.random() * 3);
        if (next === holder || passes > 2 || Math.random() < 0.55) next = -1;
        if (next < 0) passes = 0;
        send(next);
      }
    } else if (mode === 'flies') {
      const k = Math.min(1, clock / seconds);
      if (comes) {
        hands(-1, to, off);
        to.y -= 0.02;
      } else hands(goal, to);
      at.lerpVectors(from, to, k).y += 4 * HIGH * k * (1 - k);
      if (comes) ring.show(stage.project(to), 60 + (1 - k) * 190, Math.abs(mine.side - off) < CATCH);
      else ring.hide();
      if (k === 1) {
        if (wrong) fall('asleep');
        else if (comes && Math.abs(mine.side - off) > CATCH) fall('dropped');
        else take(goal);
        wrong = false;
      }
    } else if (mode === 'mine') {
      hands(-1, at, mine.side);
      const p = stage.project(hands(caller, v));
      ring.show(p, 58 + 110 * clamp(1 - clock / CHOOSE, 0, 1), true);
      const pick = chosen();
      if (pick !== null && clock > 0.12) {
        wrong = pick !== caller;
        send(pick);
      } else if (clock > CHOOSE) fall('slow');
    } else if (mode === 'fell') {
      if (!lost.lies) {
        lost.v.y -= 7 * dt;
        at.addScaledVector(lost.v, dt);
        const low = ctx.heightAt(at.x, at.z) + 0.01;
        if (at.y < low) {
          at.y = low;
          lost.lies = true;
          dust.puff(at, { count: 6, size: 0.16, force: 0.5, up: 0.3 });
          stage.sound('cloth', { at, level: 2, rate: 0.8 });
        }
      }
      if (clock > 1.7) {
        if (drops >= DROPS) {
          over();
          return;
        }
        holder = 1;
        passes = 0;
        mode = 'theirs';
        clock = 0;
      }
    }
    if (left <= 0 && mode !== 'flies' && mode !== 'fell') {
      over();
      return;
    }
    stage.hint(mode === 'mine' ? stage.word('pass') : comes ? stage.word('catch') : '');
    stage.show(stage.word('score', caught, DROPS - drops, Math.max(0, Math.ceil(left))));
  }

  /** Between games they stand about in the ring, and one of them keeps the cap. */
  function idles() {
    towers.forEach(({ under, top, x, z }) => {
      const s = Math.sign(x) || 1,
        h = Math.atan2(-x, -z);
      stage.place(under, x, z, h);
      stage.place(top, x + 0.75 * Math.cos(h) * s, z - 0.75 * Math.sin(h) * s + 0.1, h - 0.3 * s);
      under.act = top.act = null;
      top.raised = false;
    });
    cap.visible = false;
  }

  return {
    object,
    lights: [cloth, lime.material],
    fov: 50,
    settle() {
      const { x, z } = stage.spot(0, 0.1);
      lime.lay(ctx.heightAt, { x, z, turn: stage.heading });
      idles();
    },
    idle(dt) {
      for (const p of extras) cast.rest(p, dt);
    },
    arrive() {
      for (const { under, top } of towers) {
        cast.play(under, 'stand');
        cast.play(top, 'stand');
      }
      stage.place(stage.hero, MINE.x, MINE.z);
      stage.place(stage.host, MINE.x, MINE.z);
      cast.play(stage.hero, 'stand');
      cast.play(stage.host, 'stand');
      towers.forEach((it, i) => {
        it.under.act = carries(it);
        it.top.act = stands(i, it);
      });
      stage.host.act = carries(mine);
      stage.hero.act = stands(-1, mine);
      up = 0;
      holder = 1;
      goal = -1;
      mode = 'rest';
      cap.visible = true;
    },
    begin() {
      left = SECONDS;
      caught = drops = passes = 0;
      up = 1;
      holder = 1;
      goal = -1;
      wrong = false;
      stage.slot.replaceChildren();
      ring = createRing(stage.slot);
      ring.hide();
      mode = 'theirs';
      clock = -0.6;
    },
    update(dt, phase) {
      t += dt;
      up = Math.min(1, up + dt / 1.1);
      build(stage.host, stage.hero, MINE, mine);
      for (const it of towers) build(it.under, it.top, it, it);
      if (phase === 'on') playing(dt);
      else hands(holder, at);
      happy = Math.max(0, happy - dt);
      cap.position.copy(at);
      if (mode === 'flies') cap.rotation.set(Math.sin(clock * 7) * 0.5, clock * 4, Math.cos(clock * 6) * 0.4);
      else if (mode !== 'fell') cap.rotation.set(0.1, topOf(holder).heading, 0);
      dust.update(dt);
    },
    leave() {
      for (const p of [stage.hero, stage.host, ...extras]) p.raised = false;
      idles();
      const { x, z, heading } = stage.host.start;
      cast.place(stage.host, x, z, heading);
    },
    view(camera) {
      const wide = clamp(1.45 / camera.aspect, 1, 1.7);
      stage.spot(mine.side * 0.2 - 0.62, MINE.z - 2.75 * wide, SHOULDER + 2.75, camera.position);
      stage.spot(0, 1.4, SHOULDER + 0.75, look);
      camera.lookAt(look);
    },
    get probe() {
      return { mode, clock, side: mine.side, off, comes: mode === 'flies' && isMine(goal), caller, caught };
    },
  };
}
