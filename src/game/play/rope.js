import * as THREE from 'three/webgpu';
import { vec3 } from 'three/tsl';
import { createCord, merged, painted, plain, pole } from '../shapes.js';
import { clamp, createGlow, damp, ease, starGeometry, sway } from './props.js';

const LONG = 14,
  HIGH = 4.6,
  SAG = 0.34,
  HOME = 0.7; // metres of rope between the trestles, its height, how far it gives, and where the walk begins
const PACE = 0.95,
  TIPS = 2.1,
  HELP = 5.4,
  STOPS = 2.6; // metres a second; how fast a lean grows by itself; what steering does against it; how it is braked
const LIMIT = 0.5,
  BOWS = 2.4,
  MIDDLE = 0.9; // the lean from which nobody comes back, seconds of a bow, and how near the middle it counts
const WOOD = [0.3, 0.19, 0.1],
  WOOL = [0.4, 0.05, 0.035],
  STRAW = [0.62, 0.46, 0.19],
  HEMP = [0.42, 0.31, 0.17];

/** Two pairs of crossed poles, their ropes to the ground, a rug on each perch, and straw below for those who learn. */
function trestles() {
  const parts = [],
    bind = (z, y) => painted(new THREE.TorusGeometry(0.1, 0.035, 8, 16).rotateY(Math.PI / 2).translate(0, y, z), HEMP);
  for (const [z, s] of [
    [0, -1],
    [LONG, 1],
  ]) {
    for (const k of [-1, 1]) {
      parts.push(painted(pole([k * 1.25, -0.2, z + s * 0.35], [-k * 0.32, HIGH + 0.85, z], 0.075, 0.05), WOOD));
      parts.push(painted(pole([k * 1.25, 0.9, z + s * 0.27], [k * 0.4, 2.9, z + s * 0.1], 0.02), HEMP));
    }
    parts.push(
      painted(pole([-0.62, HIGH - 0.06, z + s * 0.02], [0.62, HIGH - 0.06, z + s * 0.02], 0.045), WOOD),
      painted(pole([-0.62, HIGH - 0.06, z + s * 0.62], [0.62, HIGH - 0.06, z + s * 0.62], 0.045), WOOD),
    );
    for (const k of [-1, 1])
      parts.push(painted(pole([k * 0.55, -0.2, z + s * 0.75], [k * 0.45, HIGH - 0.02, z + s * 0.62], 0.055, 0.045), WOOD));
    for (let i = 0; i < 6; i++)
      parts.push(painted(new THREE.BoxGeometry(1.1, 0.03, 0.11).translate(0, HIGH - 0.01, z + s * (0.06 + i * 0.115)), WOOD));
    parts.push(painted(new THREE.BoxGeometry(0.9, 0.014, 0.6).translate(0, HIGH + 0.013, z + s * 0.35), WOOL), bind(z, HIGH + 0.25));
    for (let i = 0; i < 13; i++)
      parts.push(painted(pole([-0.24, 0.32 * (i + 1), z + s * 0.78], [0.24, 0.32 * (i + 1), z + s * 0.78], 0.018), WOOD));
  }
  return merged(parts);
}
function straw() {
  const g = new THREE.BoxGeometry(3.2, 0.7, LONG - 2.2, 64, 8, 220).translate(0, 0.3, LONG / 2),
    p = g.attributes.position,
    colours = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      edge = Math.max(Math.abs(x) / 1.6, Math.abs(z - LONG / 2) / (LONG / 2 - 1.1)),
      up = Math.max(0, y) * (1 - edge ** 6);
    const heap = Math.sin(z * 1.7 + x) * 0.05 + Math.sin(z * 3.9 - x * 2.6) * 0.035,
      rough = (Math.random() - 0.5) * 0.075,
      tone = 0.7 + Math.random() * 0.42;
    p.setXYZ(i, x + heap + rough, up + (y > 0 ? (heap + rough) * (1 - edge ** 4) : 0), z + rough);
    colours.set(
      STRAW.map((c) => c * tone),
      i * 3,
    );
  }
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  g.computeVertexNormals();
  return g;
}

/** A rope over the square. Lean too far and you are down; bow in the middle, and come back if you can. */
export async function create(stage) {
  const { ctx, pointer, extras } = stage,
    object = new THREE.Group(),
    frame = new THREE.Group(),
    glow = createGlow(ctx),
    wood = plain(0.85),
    hay = plain(1),
    hemp = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, side: THREE.DoubleSide });
  hemp.colorNode = vec3(...HEMP);
  for (const [g, m] of [
    [trestles(), wood],
    [straw(), hay],
  ]) {
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = mesh.receiveShadow = true;
    frame.add(mesh);
  }
  const cord = createCord({ points: 41, width: 0.045, material: hemp }),
    stays = [0, 1].map(() => createCord({ points: 2, width: 0.035, material: hemp }));
  cord.mesh.castShadow = true;
  const langar = new THREE.Mesh(
    merged([
      painted(pole([-2.7, 0, 0], [2.7, 0, 0], 0.026), WOOD),
      ...[-2.62, 2.62].flatMap((x) => [painted(new THREE.SphereGeometry(0.06, 10, 8).translate(x, 0, 0), WOOL)]),
    ]),
    wood,
  );
  langar.castShadow = true;
  const star = new THREE.Mesh(starGeometry(0.3, 0.06), glow.paint(0xf2b84a));
  star.visible = false;
  object.add(frame, cord.mesh, ...stays.map((s) => s.mesh), langar, star);

  const at = new THREE.Vector3(),
    v = new THREE.Vector3(),
    eye = new THREE.Vector3(),
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    x = new THREE.Vector3();
  let t = 0,
    z = HOME,
    dir = 1,
    lean = 0,
    tips = 0,
    pace = 0,
    steer = 0,
    mode = 'rest',
    clock = 0,
    bowed = 0,
    back = false,
    level = 0,
    fell = 0,
    drop = 0,
    meter = null,
    wind = 0,
    deep = 0,
    shy = 0,
    trouble = 0,
    base = 0,
    crossed = false,
    begun = 0;

  /** The rope gives way under whoever stands on it. */
  const under = (k, load) => {
    const own = Math.sin(Math.PI * clamp(k / LONG, 0, 1)) * 0.12,
      l = clamp(load / LONG, 0.001, 0.999),
      s = k / LONG;
    return HIGH - own - SAG * 4 * l * (1 - l) * (s < l ? s / l : (1 - s) / (1 - l));
  };
  function rope(load) {
    cord.at.forEach((p, i) => {
      const k = (i / (cord.at.length - 1)) * LONG;
      stage.spot(0, k, 0, p);
      p.y = base + under(k, load) + sway(t * 6, k) * 0.006 * (load > 1 ? 1 : 0.4);
    });
    cord.update(ctx.camera);
    [
      [0, -3.4],
      [LONG, LONG + 3.4],
    ].forEach(([from, to], i) => {
      stage.spot(0, from, 0, stays[i].at[0]).y = base + HIGH;
      stage.spot(0, to, 0, stays[i].at[1]);
      stays[i].update(ctx.camera);
    });
  }
  const walk = (body) => {
    const down = fell ? 1 : 0,
      wide = 0.42,
      tilt = -lean * 0.5 - steer * 0.35;
    if (!down) {
      const l = body.foot('L'),
        r = body.foot('R');
      body.sink(0.07 + deep * 0.2);
      body.leg('L', 0.018, l.y, l.z);
      body.leg('R', -0.018, r.y, r.z);
      body.bend(0.05 + deep * 0.85, lean * 0.7);
      body.look(0, -0.3 + deep * 0.2);
    }
    const h = 1.06 - deep * 0.2,
      far = 0.36 + deep * 0.16;
    body.arm('L', wide, h + Math.sin(tilt) * wide, far, { out: 0.9 });
    body.arm('R', -wide, h - Math.sin(tilt) * wide, far, { out: 0.9 });
    if (!down) body.tilt(0, lean);
    body.where('fingers.L', a);
    body.where('fingers.R', b);
    langar.position.copy(a).add(b).multiplyScalar(0.5);
    langar.quaternion.setFromUnitVectors(x.set(1, 0, 0), a.sub(b).normalize());
    if (down) body.tilt(-1.35 * ease(drop * 1.2), lean * 0.6, 0.9);
  };
  function reset() {
    Object.assign(at, stage.spot(0, 0));
    z = HOME * 0.2;
    dir = 1;
    lean = tips = pace = steer = wind = deep = fell = drop = trouble = 0;
    bowed = 0;
    back = crossed = false;
    begun = 0;
  }
  function stand() {
    const p = stage.hero;
    stage.spot(0, z, 0, v);
    p.x = v.x;
    p.z = v.z;
    p.heading = stage.heading + (dir > 0 ? 0 : Math.PI) + shy;
    p.y = base + (z <= 0.05 || z >= LONG - 0.05 ? HIGH + 0.02 : under(z, z) + 0.02);
    if (!fell) return;
    drop = Math.min(1, drop + 0.02);
    const down = Math.min(HIGH - 0.75, 4.9 * fell * fell),
      side = Math.sign(lean) * Math.min(0.9, fell * 1.1) * dir,
      along = z + (clamp(z, 2.4, LONG - 2.4) - z) * ease(fell / 0.9);
    stage.spot(side, along, 0, v);
    p.x = v.x;
    p.z = v.z;
    p.y -= down;
  }

  function playing(dt) {
    clock += dt;
    if (mode === 'falls') {
      const was = fell;
      fell += dt;
      if (was < 0.93 && fell >= 0.93) {
        stage.sound('robe', { level: 3, rate: 0.6 });
        stage.sound('step earth', { level: 2, rate: 0.6 });
      }
      if (fell > 1.9) {
        mode = 'rest';
        stage.finish({ medal: crossed ? 2 : bowed >= BOWS ? 1 : 0, line: stage.word(crossed ? 'once' : bowed >= BOWS ? 'half' : 'none') });
      }
      return;
    }
    if (mode === 'turns') {
      shy = Math.min(Math.PI, shy + dt * 2.2);
      lean = damp(lean, 0, 5, dt);
      tips = 0;
      pace = 0;
      steer = 0;
      if (shy >= Math.PI) {
        shy = 0;
        dir = -1;
        back = true;
        mode = 'walks';
        clock = 0;
        z = LONG - 0.12;
      }
      return;
    }
    const keys = pointer.steer(0.45),
      go = pointer.held || (keys.keys && keys.y > 0),
      nearMiddle = Math.abs(z - LONG / 2) < MIDDLE && !back && bowed < BOWS;
    const target = nearMiddle && Math.abs(z - LONG / 2) < 0.2 ? 0 : go ? PACE : 0;
    pace = damp(pace, target, 4, dt);
    steer = damp(steer, -keys.x, 9, dt);
    const hard = (back ? 1.35 : 1) * (0.5 + 0.7 * (pace / PACE)) * ease(clock / 3),
      gust = Math.max(0, sway(t * 0.55, 6) - 0.35) * (back ? 2.6 : 1.5) * Math.sign(sway(t * 0.3, 11));
    if (Math.abs(gust) > 0.35 && !wind) stage.sound('rush', { level: 1.5, rate: 0.6 });
    wind = Math.abs(gust) > 0.35 ? 1 : 0;
    // nobody loses their balance before the first step, and the first seconds are gentle
    if (go) begun += dt;
    const learns = begun ? 0.2 + 0.8 * ease(begun / 5) : 0;
    tips += ((lean * TIPS + sway(t * 1.7, 3) * 0.62 * hard + gust * 0.9) * learns + steer * HELP * 0.34 - tips * STOPS * 0.62) * dt;
    lean = begun ? lean + tips * dt : damp(lean, 0, 3, dt);
    trouble = Math.max(trouble, Math.abs(lean));
    z += pace * dir * dt;
    const moved = pace * dt;
    stage.hero.travelled += moved;
    ctx.modules.people.play(stage.hero, pace > 0.12 ? 'walk' : 'stand');
    if (Math.random() < dt * pace * 0.9) stage.sound('rope', { at: stage.hero, level: 0.8 });
    // a bow in the middle, for those who can stand still
    const still = nearMiddle && pace < 0.15 && !go;
    deep = damp(deep, still ? 1 : 0, 3, dt);
    if (still) {
      const was = bowed;
      bowed += dt;
      if (was < BOWS && bowed >= BOWS) {
        stage.call(stage.word('cheer'));
        stage.sound('smallbell', { level: 2.4 });
        cheer();
      }
    }
    star.visible = bowed < BOWS && !back;
    stage.hint(
      wind ? stage.word('wind') : nearMiddle && Math.abs(z - LONG / 2) < 0.25 ? stage.word('bow') : clock < 7 ? stage.word('walk') : '',
    );
    if (nearMiddle && z > LONG / 2 + 0.2) z = LONG / 2 + 0.2;
    if (Math.abs(lean) > LIMIT) {
      mode = 'falls';
      fell = 0.001;
      clock = 0;
      stage.call(stage.word('fell'), false);
      stage.sound('rope', { level: 2.6, rate: 0.7 });
      star.visible = false;
      stage.hint('');
    }
    if (dir > 0 && z >= LONG) {
      z = LONG;
      crossed = true;
      mode = 'turns';
      stage.call(stage.word('back'));
      stage.sound('smallbell', { level: 2.4 });
      cheer();
    }
    if (dir < 0 && z <= 0) {
      z = 0;
      mode = 'rest';
      cheer();
      stage.finish({ medal: 3, line: stage.word('over') });
    }
    meter.firstChild.style.left = `${50 - (lean / LIMIT) * 50}%`;
    meter.classList.toggle('danger', Math.abs(lean) > LIMIT * 0.6);
    stage.show(stage.word('score', Math.round(back ? LONG * 2 - z : z)));
  }
  const cheer = () =>
    extras.forEach((p, i) => {
      p.cheers = 2.4 + i * 0.2;
      ctx.modules.people.play(p, 'wave');
    });
  const around = [
    [-3.6, 3.2],
    [3.8, 4.6],
    [-3.9, 8.2],
    [3.7, 10],
    [-3.3, 11.4],
    [3.4, 1.6],
  ];
  function crowd(dt) {
    for (const p of extras) {
      if (p.cheers > 0 && (p.cheers -= dt) <= 0) ctx.modules.people.play(p, p.clipFirst);
      p.pace = 0;
    }
  }

  return {
    object,
    lights: [wood, hay, hemp],
    fov: 56,
    colliders: [0, LONG]
      .flatMap((k) =>
        [-1.1, 1.1].map((s) => {
          const p = stage.spot(s, k);
          return { type: 'circle', x: p.x, z: p.z, r: 0.35 };
        }),
      )
      .concat(
        [2.5, 4.5, 6.5, 8.5, 10.5, 12].map((k) => {
          const p = stage.spot(0, k);
          return { type: 'circle', x: p.x, z: p.z, r: 1.5 };
        }),
      ),
    settle() {
      stage.spot(0, 0, 0, frame.position);
      base = frame.position.y;
      frame.rotation.y = stage.heading;
      extras.forEach((p, i) => {
        const [px, pz] = around[i];
        stage.place(p, px, pz, Math.atan2(-px, LONG / 2 - pz));
      });
      stage.spot(0.6, -0.9, 0.05, langar.position);
      langar.rotation.set(0, stage.heading, 0);
      rope(-1);
      stage.spot(0, LONG / 2, HIGH + 2.35, star.position);
    },
    idle(dt) {
      t += dt;
      if (ctx.camera.position.distanceTo(frame.position) > 160) return;
      rope(-1);
      crowd(dt);
    },
    arrive() {
      stage.cast.place(stage.hero, frame.position.x, frame.position.z, stage.heading);
      stage.hero.act = walk;
      reset();
      mode = 'rest';
      z = 0;
      shy = 0;
      stage.hero.raised = true;
    },
    begin() {
      reset();
      mode = 'walks';
      clock = 0;
      shy = 0;
      z = 0;
      star.visible = true;
      meter = document.createElement('p');
      meter.className = 'play-balance';
      meter.append(document.createElement('i'));
      stage.slot.replaceChildren(meter);
    },
    update(dt, phase) {
      t += dt;
      glow.shine();
      if (phase === 'on') playing(dt);
      else star.visible = false;
      stand();
      rope(fell ? -1 : z);
      crowd(dt);
      star.rotation.y = t * 1.4;
      level = fell ? damp(level, 1, 5, dt) : 0;
    },
    leave() {
      star.visible = false;
      fell = 0;
      stage.hero.raised = false;
      stage.spot(0.6, -0.9, 0.05, langar.position);
      langar.rotation.set(0, stage.heading, 0);
      rope(-1);
    },
    view(camera) {
      const p = stage.hero,
        k = mode === 'turns' ? shy : 0,
        far = 3.3;
      const yaw = stage.heading + (dir > 0 ? 0 : Math.PI) + k + 0.16,
        sx = Math.sin(yaw),
        cx = Math.cos(yaw),
        top = base + HIGH;
      camera.position.set(p.x - sx * far, top + 2.55, p.z - cx * far);
      eye.set(p.x + sx * 2.4, top + 0.85, p.z + cx * 2.4);
      if (level) {
        // from the side and lower, as the crowd sees it
        stage.spot(-Math.sign(lean) * dir * -4.6, clamp(z, 2.4, LONG - 2.4) + 1.6 * dir, 2.1, v);
        camera.position.lerp(v, ease(level));
        eye.lerp(v.set(p.x, p.y + 0.5, p.z), level);
      }
      camera.lookAt(eye);
      if (!fell) camera.rotateZ(-lean * 0.16);
    },
    get probe() {
      return { lean, tips, z, mode, back, bowed };
    },
  };
}
