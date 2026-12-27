import * as THREE from 'three/webgpu';
import { createCord, merged, painted, plain, pole } from '../shapes.js';
import { clamp, createGlow, createRing, damp, ease, mix, mixAll } from './props.js';

const STICK = 0.95,
  HITS = 5,
  MEDALS = [85, 130, 170]; // metres of the stick, and stick lengths in five hits for a medal
const RISE = 4.5,
  FALL = 5.4,
  TEE = 0.1; // the peg jumps slowly enough to be hit: metres a second, and a second faster
const BEST = 1.08,
  WINDOW = 0.42,
  LEAD = 0.1; // metres above the ground at which it is hit best, how far off still counts, seconds of the swing
const WIDE = 0.5,
  NEAR = 11,
  FAR = 32; // radians to each side, metres of a poor and a perfect hit
const CATCHES = 2.1,
  RUNS = 2.6,
  WOOD = [0.36, 0.2, 0.08],
  PALE = [0.62, 0.43, 0.22];
const PEG = { x: -0.42, z: 0.85 };

/** Where the right hand is and where the stick points, from the first tap to the end of the swing. */
const POSE = {
  ready: [-0.3, 0.92, 0.36, -0.12, -0.62, 0.52],
  tap: [-0.32, 0.86, 0.44, -0.08, -0.78, 0.4],
  back: [-0.44, 1.42, -0.12, -0.5, 0.62, -0.6],
  strike: [-0.12, 1.12, 0.52, -0.3, -0.02, 1],
  through: [0.3, 1.3, 0.3, 0.9, 0.35, 0.1],
};

/** Chillak: a pointed peg is made to jump with one tap and struck far away with the next. */
export async function create(stage) {
  const { ctx, pointer, extras } = stage,
    object = new THREE.Group(),
    glow = createGlow(ctx),
    wood = plain(0.75);
  const add = (geometry, material = wood) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    object.add(mesh);
    return mesh;
  };
  const stick = add(
    merged([painted(pole([0, 0, -0.1], [0, 0, STICK - 0.1], 0.016, 0.021), WOOD), painted(pole([0, 0, -0.1], [0, 0, 0.08], 0.0185), PALE)]),
  );
  const peg = add(
    merged([
      painted(pole([0, 0, -0.06], [0, 0, 0.06], 0.02), PALE),
      painted(pole([0, 0, 0.06], [0, 0, 0.115], 0.02, 0.003), PALE),
      painted(pole([0, 0, -0.06], [0, 0, -0.115], 0.02, 0.003), PALE),
    ]),
  );
  const stone = add(painted(new THREE.DodecahedronGeometry(0.13, 1).scale(1.2, 0.5, 1), [0.3, 0.26, 0.21]));
  const flags = Array.from({ length: HITS }, () => {
    const f = add(
      merged([
        painted(pole([0, 0, 0], [0, 0.7, 0], 0.012), WOOD),
        painted(new THREE.BoxGeometry(0.26, 0.16, 0.006).translate(0.13, 0.6, 0), [0.5, 0.05, 0.03]),
      ]),
    );
    f.visible = false;
    return f;
  });
  const dots = Array.from({ length: 9 }, () => {
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.13, 20).rotateX(-Math.PI / 2), glow.paint(0xf2b84a, { opacity: 0.8 }));
    d.visible = false;
    object.add(d);
    return d;
  });

  const trail = createCord({ points: 16, width: 0.05, material: glow.paint(0xf2b84a, { opacity: 0.55 }) });
  trail.mesh.visible = false;
  object.add(trail.mesh);
  const at = new THREE.Vector3(),
    speed = new THREE.Vector3(),
    home = new THREE.Vector3(),
    v = new THREE.Vector3(),
    aimAt = new THREE.Vector3(),
    eye = new THREE.Vector3(),
    dir = new THREE.Vector3();
  let state = 'rest',
    clock = 0,
    aim = 0,
    hits = 0,
    sum = 0,
    pose = POSE.ready,
    from = POSE.ready,
    to = POSE.ready,
    posed = 1,
    pace = 6,
    ring = null,
    shot = null,
    swung = null,
    seen = 0,
    idle = 0;
  const children = extras.slice(0, 2);

  const move = (name, seconds) => {
    from = pose;
    to = POSE[name];
    posed = 0;
    pace = 1 / seconds;
  };
  function hold(body) {
    const swing = to === POSE.strike || to === POSE.through;
    body.sink(0.07);
    body.bend(to === POSE.ready || to === POSE.tap ? 0.32 : 0.1, 0, swing ? 0.35 : to === POSE.back ? -0.45 : -0.1);
    const [x, y, z, dx, dy, dz] = pose;
    body.arm('R', x, y, z, { out: 0.7 });
    body.arm('L', 0.3, to === POSE.ready ? 1 : 1.12, 0.22, { amount: 0.8 });
    body.look(0.1, state === 'flies' ? 0.2 : -0.25);
    body.where('fingers.R', v);
    stick.position.copy(v);
    stage.spot(0, 0, 0, aimAt);
    const h = stage.hero.heading,
      sin = Math.sin(h),
      cos = Math.cos(h);
    dir.set(dx * cos + dz * sin, dy, dz * cos - dx * sin).normalize();
    stick.quaternion.setFromUnitVectors(v.set(0, 0, 1), dir);
  }
  function tee() {
    stage.spot(PEG.x, PEG.z, 0, home);
    stone.position.copy(home).y += 0.02;
    at.copy(home).y += TEE;
    peg.position.copy(at);
    peg.rotation.set(-0.35, stage.heading, 0, 'YXZ');
  }
  /** The children spread out anew before every hit. */
  function spread() {
    children.forEach((p, i) => {
      const side = (i ? 1 : -1) * (0.12 + Math.random() * 0.3),
        far = 13 + Math.random() * 13,
        x = Math.sin(side) * far,
        z = Math.cos(side) * far;
      p.goal = stage.spot(x, z).clone();
    });
  }
  function next() {
    if (hits === HITS) {
      stage.finish({ medal: MEDALS.filter((n) => sum >= n).length, line: stage.word('end', sum) });
      state = 'rest';
      return;
    }
    state = 'aim';
    clock = 0;
    swung = null;
    shot = null;
    tee();
    spread();
    move('ready', 0.35);
  }
  function strike(quality, late) {
    const far = mix(NEAR, FAR, quality ** 1.2),
      side = clamp(aim + late * 0.16, -WIDE - 0.1, WIDE + 0.1),
      up = 0.62,
      g = 9.8;
    const v0 = Math.sqrt((far * g) / Math.sin(2 * up)),
      yaw = stage.heading - side;
    speed.set(Math.sin(yaw) * Math.cos(up) * v0, Math.sin(up) * v0, Math.cos(yaw) * Math.cos(up) * v0);
    shot = { far, bounces: 0, seconds: (2 * Math.sin(up) * v0) / g, land: stage.spot(-Math.sin(side) * far, Math.cos(side) * far).clone() };
    state = 'flies';
    clock = 0;
    trail.at.forEach((p) => p.copy(at));
    stage.sound('knock', { at, level: 2.6, rate: 1.1 });
  }
  function result(words, good, n) {
    hits++;
    sum += n;
    stage.call(words, good);
    state = 'done';
    clock = 0;
  }

  function playing(dt) {
    clock += dt;
    if (state === 'aim') {
      aim = damp(aim, pointer.steer(0.7).x * WIDE, 8, dt);
      stage.hint(stage.word('aim'));
      if (clock > 0.35 && pointer.pressed) {
        state = 'tap';
        clock = 0;
        move('tap', 0.09);
      }
    } else if (state === 'tap' && clock > 0.1) {
      state = 'up';
      clock = 0;
      move('back', 0.22);
      stage.sound('knock', { at, level: 1.6, rate: 1.6 });
    } else if (state === 'up') {
      const h = TEE + RISE * clock - (FALL * clock * clock) / 2,
        off = Math.abs(h - BEST) / WINDOW;
      at.set(home.x, home.y + h, home.z);
      peg.rotation.x += dt * 9;
      ring.show(stage.project(at), Math.max(46, innerHeight * 0.085) * (0.85 + Math.min(2.2, off) * 0.4), off < 0.75);
      stage.hint(stage.word('hit'));
      if (pointer.pressed && swung === null && clock > 0.08) {
        swung = clock + LEAD;
        move('strike', LEAD);
        stage.sound('rush', { at, level: 0.7, rate: 2 });
      }
      if (swung !== null && clock >= swung && clock - dt < swung) {
        move('through', 0.18);
        if (off < 1) strike(1 - off, clamp((h - BEST) / WINDOW, -1, 1) * Math.sign(RISE - FALL * clock));
      }
      if (state === 'up' && h < TEE && clock > 0.3) {
        at.copy(home);
        result(stage.word('missed'), false, 0);
      }
    } else if (state === 'flies') {
      peg.rotation.x += dt * 22 * (shot.bounces ? 0.4 : 1);
      speed.y -= 9.8 * dt;
      at.addScaledVector(speed, dt);
      for (const p of children)
        if (clock < shot.seconds) stage.cast.send(p, shot.land, RUNS, dt);
        else stage.cast.rest(p, dt);
      const low = ctx.heightAt(at.x, at.z) + 0.03;
      if (at.y < low) {
        at.y = low;
        if (!shot.bounces) {
          stage.sound('wood', { at, level: 1.6 });
          const catcher = children.find((p) => Math.hypot(p.x - shot.land.x, p.z - shot.land.z) < CATCHES);
          if (catcher) {
            at.set(catcher.x, catcher.y + 1.1, catcher.z);
            speed.set(0, 0, 0);
            shot.held = catcher;
            ctx.modules.people.play(catcher, 'wave');
            result(stage.word('caught'), false, 0);
            return;
          }
        }
        speed.multiplyScalar(0.45);
        speed.y = Math.abs(speed.y) * 0.5;
        if (++shot.bounces > 4 || speed.length() < 0.5) {
          const n = Math.round(Math.hypot(at.x - home.x, at.z - home.z) / STICK);
          const flag = flags[hits];
          flag.visible = true;
          flag.position.set(at.x + 0.2, low - 0.03, at.z);
          flag.rotation.y = stage.heading;
          result(stage.word('far', n), true, n);
        }
      }
    } else if (state === 'done' && clock > 1.7) next();
    if (state !== 'up') ring.hide();
    if (state !== 'aim' && state !== 'up') stage.hint('');
    if (state !== 'flies')
      for (const p of children) {
        if (state === 'aim' || state === 'tap' || state === 'up') stage.cast.send(p, p.goal, 2, dt);
        else stage.cast.rest(p, dt);
        if (state !== 'done' && p.pace < 0.3) stage.cast.face(p, stage.hero, dt);
      }
    peg.position.copy(at);
    peg.scale.setScalar(1 + seen * 1.3);
    trail.mesh.visible = state === 'flies' && !shot.bounces;
    if (trail.mesh.visible) {
      for (let i = trail.at.length - 1; i > 0; i--) trail.at[i].lerp(trail.at[i - 1], 0.6);
      trail.at[0].copy(at);
      trail.update(ctx.camera);
    }
    dots.forEach((d, i) => {
      d.visible = state === 'aim';
      if (d.visible) {
        const far = 3 + i * 2.6;
        stage.spot(-Math.sin(aim) * far, Math.cos(aim) * far, 0.04, d.position);
        d.scale.setScalar(1 + i * 0.16);
      }
    });
    stage.show(stage.word('score', sum, Math.min(HITS, hits + 1), HITS));
  }

  return {
    get probe() {
      return { state, clock, high: at.y - home.y };
    },
    object,
    lights: [wood],
    fov: 52,
    settle() {
      tee();
      children.forEach((p, i) => stage.place(p, i ? 1.6 : -1.9, i ? 1.9 : 2.4, i ? -2.2 : 2.6));
      stick.position.copy(stage.spot(-0.2, 0.2, 0.05));
      stick.rotation.y = 1;
    },
    /** Between games one child shows the other how the peg jumps. */
    idle(dt) {
      idle += dt;
      if (ctx.camera.position.distanceTo(home) > 60) return;
      const c = idle % 3.4,
        h = c < 1.7 ? Math.max(0, RISE * c - (FALL * c * c) / 2) * 0.7 : 0;
      peg.position.set(home.x, home.y + TEE + h, home.z);
      if (h) peg.rotation.x += dt * 9;
      else peg.rotation.x = -0.35;
      for (const p of children) {
        stage.cast.rest(p, dt);
        stage.cast.face(p, home, dt);
      }
    },
    arrive() {
      stage.place(stage.hero, 0, 0);
      stage.place(stage.host, 1.9, 0.9, -0.6);
      stage.hero.act = hold;
      pose = POSE.ready;
      state = 'rest';
      aim = 0;
      seen = 0;
      tee();
    },
    begin() {
      hits = sum = 0;
      flags.forEach((f) => {
        f.visible = false;
      });
      stage.slot.replaceChildren();
      ring = createRing(stage.slot);
      ring.hide();
      next();
    },
    update(dt, phase) {
      glow.shine();
      posed = Math.min(1, posed + dt * pace);
      pose = mixAll(from, to, ease(posed));
      if (phase === 'on') playing(dt);
      else {
        dots.forEach((d) => {
          d.visible = false;
        });
        children.forEach((p) => stage.cast.rest(p, dt));
      }
    },
    leave() {
      trail.mesh.visible = false;
      peg.scale.setScalar(1);
      dots.forEach((d) => {
        d.visible = false;
      });
      const { x, z, heading } = stage.host.start;
      stage.cast.place(stage.host, x, z, heading);
      children.forEach((p, i) => stage.place(p, i ? 1.6 : -1.9, i ? 1.9 : 2.4, i ? -2.2 : 2.6));
      tee();
      stick.position.copy(stage.spot(-0.2, 0.2, 0.05));
      stick.rotation.set(0, 1, 0);
    },
    view(camera, dt) {
      const follows = state === 'flies' || (state === 'done' && shot);
      seen = damp(seen, follows ? 1 : 0, follows ? 2.4 : 5, dt);
      stage.spot(-1.5, -2.5, 1.7, camera.position);
      stage.spot(-Math.sin(aim) * 7 + 0.7, 7, 0.55, eye);
      if (seen > 0.002 && shot) {
        const far = Math.hypot(at.x - home.x, at.z - home.z);
        v.copy(at).sub(home).normalize();
        camera.position.x += v.x * far * 0.5 * seen;
        camera.position.z += v.z * far * 0.5 * seen;
        camera.position.y += Math.min(2.4, far * 0.09) * seen;
        eye.lerp(at, seen);
      }
      camera.lookAt(eye);
    },
  };
}
