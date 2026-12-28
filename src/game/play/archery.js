import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { GOURD, arrowShape, createBowModel } from '../bow.js';
import { merged, painted, plain, pole } from '../shapes.js';
import { clamp, createCrowd, createCursor, createGlow, createPieces, createRing, damp, ease, mix, starGeometry, sway } from './props.js';

const ARROWS = 10,
  MEDALS = [4, 6, 8]; // gourds for bronze, silver and gold; nine hang in three rounds
const FULL = 0.85,
  TIRES = 2.6,
  LEAST = 0.25; // seconds until the bow is drawn and steady, until the arm shakes, and to shoot at all
const SPEED = 40,
  G = 9.8,
  FAR = 26;
const HELP = 0.02,
  WIND = 0.36; // radians round the mark that still count, and metres an arrow drifts in the last round
const STANDS = [
  { x: 2.7, z: 13, high: 2.7 },
  { x: -2.9, z: 17, high: 3.2 },
  { x: 0.2, z: 22, high: 5.4, top: true }, // the old way: on the tip of a tall pole
];
const WOOD = [0.27, 0.17, 0.09],
  HEMP = [0.42, 0.31, 0.17],
  RED = [0.42, 0.05, 0.035],
  CORD = 0.62;
const AHEAD = new THREE.Vector3(0, 0, 1);

/** The poles, with an arm for the gourds that swing, and a ribbon that shows the wind. */
function frame() {
  const parts = [];
  for (const { x, z, high, top } of STANDS) {
    parts.push(painted(pole([x, -0.4, z], [x, top ? high : high + 1, z], 0.075, 0.045), WOOD));
    if (top) continue;
    const s = -Math.sign(x);
    parts.push(
      painted(pole([x, high + 0.92, z], [x + s * 0.95, high + 0.98, z], 0.035), WOOD),
      painted(pole([x, high + 0.4, z], [x + s * 0.5, high + 0.95, z], 0.024), WOOD),
      painted(new THREE.TorusGeometry(0.055, 0.02, 6, 14).rotateX(Math.PI / 2).translate(x, high + 0.92, z), HEMP),
    );
  }
  // the line behind which archers stand
  parts.push(painted(pole([-1.5, 0.03, 0.55], [1.5, 0.03, 0.55], 0.035), WOOD));
  return merged(parts);
}
const gourdShape = () => {
  const g = new THREE.LatheGeometry(
      GOURD.map(([x, y]) => new THREE.Vector2(x, y)),
      26,
    ),
    p = g.attributes.position,
    colours = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)),
      k = 0.86 + 0.14 * Math.cos(a * 9) + 0.08 * Math.sin(p.getY(i) * 40);
    colours.set([0.68 * k, 0.29 * k, 0.03 * k], i * 3);
  }
  return g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
};

/** Qabaq: ten arrows for nine gourds. They hang still, then they swing, and then the wind gets up. */
export async function create(stage) {
  const { ctx, pointer } = stage,
    object = new THREE.Group(),
    glow = createGlow(ctx),
    wood = plain(0.85),
    rind = plain(0.42),
    tools = plain(0.55);
  const stands = new THREE.Mesh(frame(), wood);
  const shape = gourdShape();
  const gourds = STANDS.map((at) => {
    const mesh = new THREE.Mesh(shape, rind),
      string = new THREE.Mesh(painted(pole([0, 0, 0], [0, -CORD, 0], 0.007), HEMP), wood);
    string.visible = !at.top;
    object.add(mesh, string);
    return { ...at, mesh, string, whole: true, swing: 0, at: new THREE.Vector3(), hook: new THREE.Vector3() };
  });
  const ribbons = STANDS.map(() => {
    const mesh = new THREE.Mesh(
      painted(new THREE.PlaneGeometry(0.6, 0.12, 10, 1).translate(0.3, 0, 0), RED),
      plain(0.9, { side: THREE.DoubleSide }),
    );
    object.add(mesh);
    return mesh;
  });
  const gusset = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshStandardNodeMaterial({ roughness: 0.95 })),
    cloth = uniform(new THREE.Color());
  gusset.material.colorNode = cloth;
  gusset.scale.set(0.058, 0.115, 0.082);
  gusset.visible = false;
  object.add(gusset);
  const model = createBowModel(tools),
    arrows = Array.from({ length: ARROWS }, () => {
      const mesh = new THREE.Mesh(arrowShape(), tools);
      mesh.visible = false;
      object.add(mesh);
      return { mesh, p: new THREE.Vector3(), v: new THREE.Vector3(), flying: false, t: 0, mark: null };
    });
  const shards = createPieces(ctx, {
    geometry: painted(new THREE.SphereGeometry(0.12, 7, 4, 0, 1.3, 0.9, 0.9).translate(-0.08, -0.05, 0), [0.7, 0.36, 0.07]),
    material: plain(0.5, { side: THREE.DoubleSide }),
  });
  const star = new THREE.Mesh(starGeometry(0.14, 0.03), glow.paint(0xf2b84a));
  star.visible = false;
  model.object.visible = false;
  object.add(stands, model.object, shards.object, star);
  object.traverse((o) => {
    if (o.isMesh && o !== star) o.castShadow = o.receiveShadow = true;
  });

  const crowd = createCrowd(
      stage,
      [
        [2.3, -0.7],
        [2.9, 0.9],
        [-2.7, -0.4],
      ],
      [0, 10],
    ),
    cursor = createCursor(pointer, { speed: 0.55, left: -0.62, right: 0.62, low: -0.5, high: 0.72 });
  const eye = new THREE.Vector3(),
    look = new THREE.Vector3(),
    aim = new THREE.Vector3(),
    ray = new THREE.Vector3(),
    hand = new THREE.Vector3(),
    nock = new THREE.Vector3(),
    v = new THREE.Vector3(),
    w = new THREE.Vector3(),
    line = new THREE.Vector3(0, 0, 1),
    lean = { x: 0, y: 0 };
  let t = 0,
    mode = 'rest',
    clock = 0,
    held = 0,
    pull = 0,
    left = 0,
    hits = 0,
    round = 0,
    wind = 0,
    target = null,
    ring = null,
    follow = 0;

  function hang() {
    for (const g of gourds) {
      stage.spot(g.x + (g.top ? 0 : -Math.sign(g.x) * 0.88), g.z, 0, g.hook);
      stage.spot(g.x, g.z, 0, v);
      g.hook.y = v.y + g.high + (g.top ? 0 : 0.96);
      g.whole = true;
    }
  }
  function swing(dt) {
    const rises = [0, 0.42, 0.55][round] ?? 0;
    gourds.forEach((g, i) => {
      g.swing = damp(g.swing, g.top ? 0 : rises, 1.5, dt);
      const a = Math.sin(t * (1.75 + i * 0.22) + i * 2) * g.swing;
      g.mesh.visible = g.whole;
      if (g.top) g.mesh.position.copy(g.hook).y -= 0.02;
      else {
        const side = stage.heading;
        v.set(Math.cos(side) * Math.sin(a), -Math.cos(a), -Math.sin(side) * Math.sin(a));
        g.mesh.position.copy(g.hook).addScaledVector(v, CORD + 0.6);
        g.string.position.copy(g.hook);
        g.string.quaternion.setFromUnitVectors(w.set(0, -1, 0), v);
        g.mesh.quaternion.copy(g.string.quaternion);
      }
      g.at.copy(g.mesh.position).y += 0.2;
      const ribbon = ribbons[i],
        blows = Math.abs(wind);
      stage.spot(g.x, g.z, 0, ribbon.position).y += g.high + (g.top ? -0.25 : 1);
      ribbon.rotation.set(
        0,
        stage.heading + (wind > 0 ? 0 : Math.PI) + sway(t * 3, i) * 0.25,
        mix(-1.35, -0.12, blows) + sway(t * 5, i) * 0.12,
        'YXZ',
      );
    });
  }

  /** What the mark points at: a gourd close to it, or the ground far behind. */
  function point() {
    const { camera } = ctx,
      tired = Math.max(0, held - TIRES) * 0.03,
      loose = mix(0.03, 0.0035, ease(held / FULL)) + tired;
    ray
      .set(cursor.x + sway(t * 1.9, 3) * loose * 1.4, cursor.y + sway(t * 1.6, 9) * loose * 1.6, 0.5)
      .unproject(camera)
      .sub(camera.position)
      .normalize();
    target = null;
    let least = 1;
    for (const g of gourds) {
      if (!g.whole) continue;
      v.copy(g.at).sub(camera.position);
      const d = v.length(),
        off = Math.acos(Math.min(1, v.dot(ray) / d)) / (0.19 / d + HELP);
      if (off < least) {
        least = off;
        target = g;
      }
    }
    const d = target ? target.at.distanceTo(camera.position) : FAR;
    aim.copy(camera.position).addScaledVector(ray, d);
    return loose;
  }
  function shoot() {
    const it = arrows[ARROWS - left];
    left--;
    v.copy(aim);
    if (wind) v.add(w.set(Math.cos(stage.heading), 0, -Math.sin(stage.heading)).multiplyScalar(wind * WIND * (aim.distanceTo(hand) / 17)));
    const strong = mix(0.72, 1, ease(held / FULL)),
      seconds = v.distanceTo(hand) / (SPEED * strong);
    it.p.copy(hand);
    it.v.copy(v).sub(hand).divideScalar(seconds);
    it.v.y += G * seconds * 0.5 - (1 - strong) * 3;
    it.t = 0;
    it.flying = true;
    it.mesh.visible = true;
    mode = 'flies';
    clock = 0;
    held = 0;
    stage.sound('snap', { at: hand, level: 1.8, rate: 1.5 });
    stage.sound('rush', { at: hand, level: 0.6, rate: 2.2 });
  }
  function fly(dt) {
    for (const it of arrows) {
      if (!it.flying) continue;
      const steps = Math.ceil((it.v.length() * dt) / 0.12) || 1,
        step = dt / steps;
      for (let k = 0; k < steps && it.flying; k++) {
        it.v.y -= G * step;
        it.p.addScaledVector(it.v, step);
        it.t += step;
        const g = gourds.find((o) => o.whole && o.at.distanceTo(it.p) < 0.27);
        if (g) strike(g, it);
        else if (it.p.y < ctx.heightAt(it.p.x, it.p.z) + 0.04 || it.t > 2.4) {
          it.flying = false;
          stage.sound('wood', { at: it.p, level: 0.8, rate: 1.3 });
          lands(false);
        }
      }
      it.mesh.position.copy(it.p);
      it.mesh.quaternion.setFromUnitVectors(AHEAD, v.copy(it.v).normalize());
    }
  }
  function strike(g, it) {
    g.whole = false;
    shards.burst(g.at, 8, 2.6);
    it.v.multiplyScalar(0.5);
    it.flying = false;
    it.mesh.visible = false;
    hits++;
    stage.sound('pottery', { at: g.at, level: 2.4, rate: 0.8 });
    stage.sound('smallbell', { level: 1.8, rate: 1 + hits * 0.04 });
    crowd.cheer(0.7);
    lands(true);
  }
  function lands(good) {
    stage.call(good ? stage.word(hits % 3 ? 'hit' : 'all') : stage.word('missed'), good);
    mode = 'waits';
    clock = 0;
    if (gourds.some((g) => g.whole)) return;
    round++;
    if (round < 3) stage.sound('whistle', { level: 1 });
  }
  function next() {
    if (!left || hits >= 9) {
      mode = 'rest';
      ring.hide();
      stage.finish({ medal: MEDALS.filter((n) => hits >= n).length, line: stage.word('end', hits) });
      return;
    }
    if (!gourds.some((g) => g.whole)) hang();
    wind = round === 2 ? (Math.random() < 0.5 ? -1 : 1) : 0;
    mode = 'aim';
    clock = 0;
  }

  function playing(dt) {
    clock += dt;
    if (mode === 'aim') {
      cursor.move(dt);
      if (pointer.held && clock > 0.15) {
        if (!held) stage.sound('rope', { level: 1.3, rate: 1.4 });
        held += dt;
      }
      const loose = point();
      ring.show(
        { x: innerWidth * (cursor.x * 0.5 + 0.5), y: innerHeight * (0.5 - cursor.y * 0.5) },
        26 + (loose - 0.0035) * 2600,
        held > FULL && !!target,
      );
      if (!pointer.held && held) {
        if (held > LEAST) shoot();
        else held = 0;
      }
    } else {
      ring.hide();
      if (mode === 'waits' && clock > (gourds.some((g) => g.whole) ? 0.55 : 1.3)) next();
    }
    pull = damp(pull, mode === 'aim' ? clamp(held / FULL, 0, 1) : 0, mode === 'aim' ? 14 : 30, dt);
    stage.hint(mode === 'aim' && !held ? stage.word(wind ? (wind > 0 ? 'toLeft' : 'toRight') : 'aim') : '');
    stage.show(stage.word('score', hits, left));
  }

  /** Side on to the mark, with the string at the chin. */
  const archer = (body) => {
    const p = stage.hero;
    body.sink(0.03);
    const l = body.foot('L'),
      r = body.foot('R');
    body.leg('L', l.x + 0.13, l.y, l.z);
    body.leg('R', r.x - 0.13, r.y, r.z);
    body.bend(-0.02, clamp(line.y, -0.2, 0.6) * -0.55);
    body.look(1.18, line.y * 0.5);
    body.where('shoulder.L', v);
    hand.copy(v).addScaledVector(line, 0.6);
    nock.copy(hand).addScaledVector(line, -(0.2 + 0.42 * pull));
    body.arm('L', ...body.local(hand, w).toArray(), { out: 0.4, down: 0.3, back: 0 });
    body.arm('R', ...body.local(nock, w).toArray(), { out: 1, down: mode === 'rest' ? 1 : 0.55, back: 0.6 });
    p.y = ctx.heightAt(p.x, p.z);
    body.where('fingers.L', v);
    model.object.position.copy(v);
    // the robe gapes under the raised arm: a gusset of the same cloth, a little inside the armhole
    body.where('shoulder.R', gusset.position);
    gusset.position.addScaledVector(body.where('shoulder.L', w).sub(gusset.position), 0.2).y -= 0.1;
    gusset.rotation.y = p.heading;
    const { robe } = p.look;
    cloth.value.setRGB(...[0, 1, 2].map((i) => robe[i] * 0.93 + robe[i + 4] * 0.07));
    model.object.lookAt(w.copy(v).add(line));
    model.object.rotateZ(-0.16);
    model.draw(pull);
  };
  function follows(dt) {
    v.copy(mode === 'aim' ? aim : stage.spot(0, 17, 2.4, w)).sub(hand.lengthSq() ? hand : stage.hero);
    if (v.lengthSq() > 1) line.lerp(v.normalize(), 1 - Math.exp(-12 * dt)).normalize();
    model.nocked.visible = mode === 'aim' || mode === 'rest';
  }

  return {
    object,
    lights: [wood, rind, tools, gusset.material],
    fov: 46,
    colliders: STANDS.map(({ x, z }) => {
      const p = stage.spot(x, z);
      return { type: 'circle', x: p.x, z: p.z, r: 0.14 };
    }),
    settle() {
      stage.spot(0, 0, 0, stands.position);
      stands.rotation.y = stage.heading;
      // each pole follows the ground it stands on
      const p = stands.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const near = STANDS.find((s) => Math.abs(s.z - p.getZ(i)) < 0.5);
        if (near) p.setY(i, p.getY(i) + stage.spot(near.x, near.z, 0, v).y - stands.position.y);
      }
      p.needsUpdate = true;
      hang();
      swing(0);
      crowd.settle();
    },
    idle(dt) {
      t += dt;
      shards.update(dt);
      if (ctx.camera.position.distanceTo(stands.position) > 120) return;
      round = 0;
      wind = 0.25;
      swing(dt);
      crowd.update(dt);
    },
    arrive() {
      stage.place(stage.hero, 0, 0, -1.2);
      stage.cast.play(stage.hero, 'stand');
      stage.place(stage.host, 1.35, -0.7, -0.5);
      stage.hero.act = archer;
      model.object.visible = gusset.visible = true;
      line.set(Math.sin(stage.heading), 0.1, Math.cos(stage.heading));
      hand.set(0, 0, 0);
      cursor.x = 0;
      cursor.y = 0.1;
      mode = 'rest';
      round = wind = pull = 0;
      hang();
    },
    begin() {
      left = ARROWS;
      hits = round = held = 0;
      for (const it of arrows) it.mesh.visible = it.flying = false;
      stage.slot.replaceChildren();
      ring = createRing(stage.slot);
      ring.hide();
      hang();
      next();
    },
    update(dt, phase) {
      t += dt;
      glow.shine();
      swing(dt);
      if (phase === 'on') playing(dt);
      else pull = damp(pull, 0, 8, dt);
      fly(dt);
      shards.update(dt);
      follows(dt);
      follow = damp(follow, mode === 'flies' ? 1 : 0, 4, dt);
      crowd.update(dt);
      stage.cast.rest(stage.host, dt);
      const b = phase === 'on' && mode === 'aim' ? target : null;
      star.visible = !!b;
      if (b) {
        star.position.copy(b.at).y += b.top ? 0.75 : 0.5;
        star.rotation.y = t * 2;
      }
    },
    leave() {
      model.object.visible = gusset.visible = false;
      star.visible = false;
      for (const it of arrows) it.mesh.visible = it.flying = false;
      hang();
      const { x, z, heading } = stage.host.start;
      stage.cast.place(stage.host, x, z, heading);
      crowd.settle();
    },
    /** Behind the right shoulder; it leans a little toward the mark. */
    view(camera, dt) {
      lean.x = damp(lean.x, cursor.x, 3, dt);
      lean.y = damp(lean.y, cursor.y, 3, dt);
      const wide = clamp(1.4 / camera.aspect, 1, 1.9);
      stage.spot(-0.78 - lean.x * 0.12, -2.15 * wide + follow * 0.4, 1.72, camera.position);
      stage.spot(-0.1 - lean.x * 1.8, 17, 3.05 + lean.y * 0.9, look);
      camera.lookAt(eye.copy(look));
    },
    get probe() {
      let want = null;
      const g = gourds.find((o) => o.whole);
      if (g) {
        v.copy(g.at);
        if (wind)
          v.add(w.set(Math.cos(stage.heading), 0, -Math.sin(stage.heading)).multiplyScalar(-wind * WIND * (g.at.distanceTo(hand) / 17)));
        v.project(ctx.camera);
        want = { x: v.x - cursor.x, y: v.y - cursor.y };
      }
      return { mode, held, want, on: !!target, hits, left };
    },
  };
}
