import * as THREE from 'three/webgpu';
import { merged, painted, plain } from '../shapes.js';
import { createGlow, damp, ease } from './props.js';
import { PITS, choose, copy, fresh, moves, path, play, settled } from './sowing.js';

const ALL = 162,
  SHORT = 41,
  FULL = 82,
  MARGIN = [1, 10, 20]; // pebbles ahead for bronze, silver and gold
const BOARD = { wide: 1.18, deep: 0.6, high: 0.07 },
  ROW = 0.178,
  GAP = 0.12,
  PIT = { x: 0.044, z: 0.084 },
  KAZAN = { x: 0.5, z: 0.046, row: 0.049 };
const BALL = 0.0125,
  SOW = 0.085,
  FLIGHT = 0.24,
  THINK = 0.9,
  LIFT = 0.3; // seconds between two pebbles, of one flight, and of the old player's thought; metres the board lies above the ground
const WALNUT = [0.17, 0.075, 0.032],
  DARK = [0.075, 0.032, 0.014],
  BRASS = [0.55, 0.36, 0.12];

/** A plank with nine oval pits on each side and the two long kazans between them. */
function board() {
  const nx = 220,
    nz = 110,
    top = new THREE.PlaneGeometry(BOARD.wide, BOARD.deep, nx, nz).rotateX(-Math.PI / 2),
    p = top.attributes.position,
    colours = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      column = Math.max(-4, Math.min(4, Math.round(x / GAP))),
      row = Math.abs(z) > 0.093 ? Math.sign(z) * ROW : null;
    const r = row
      ? Math.hypot((x - column * GAP) / PIT.x, (z - row) / PIT.z)
      : Math.max(Math.abs(x) / KAZAN.x, Math.abs(Math.abs(z) - KAZAN.row) / (KAZAN.z * 0.92));
    const deep = Math.max(0, 1 - r * r),
      grain = 0.86 + 0.14 * Math.sin(z * 260 + Math.sin(x * 9) * 5),
      edge = Math.abs(r - 1.06) < 0.075;
    p.setY(i, BOARD.high - Math.sqrt(deep) * (row ? 0.038 : 0.03));
    const c = r < 1 ? DARK : edge && row ? BRASS : WALNUT,
      dim = r < 1 ? 0.8 + 0.6 * (1 - deep) : grain;
    colours.set([c[0] * dim, c[1] * dim, c[2] * dim], i * 3);
  }
  top.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  top.computeVertexNormals();
  const side = (w, d, x, z) => painted(new THREE.BoxGeometry(w, BOARD.high, d).translate(x, BOARD.high / 2, z), WALNUT);
  return merged([
    top,
    side(BOARD.wide + 0.03, 0.022, 0, BOARD.deep / 2),
    side(BOARD.wide + 0.03, 0.022, 0, -BOARD.deep / 2),
    side(0.022, BOARD.deep, BOARD.wide / 2, 0),
    side(0.022, BOARD.deep, -BOARD.wide / 2, 0),
  ]);
}
/** The low bench the board lies on, and the rug under both players. */
function seat() {
  const rug = new THREE.PlaneGeometry(2.3, 2.7, 116, 136).rotateX(-Math.PI / 2),
    p = rug.attributes.position,
    colours = new Float32Array(p.count * 3);
  const madder = [0.2, 0.024, 0.018],
    navy = [0.022, 0.035, 0.1],
    cream = [0.4, 0.31, 0.19];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      edge = Math.min(1.15 - Math.abs(x), 1.35 - Math.abs(z)),
      lattice = (Math.round(x * 13) + Math.round(z * 13)) % 4 === 0;
    const bud = Math.hypot(((Math.abs(x) + 0.075) % 0.15) - 0.075, ((Math.abs(z) + 0.075) % 0.15) - 0.075) < 0.036;
    colours.set(
      edge < 0.04 ? navy : edge < 0.08 ? cream : edge < 0.24 ? (bud ? cream : navy) : edge < 0.28 ? cream : lattice ? navy : madder,
      i * 3,
    );
    p.setY(i, 0.018);
  }
  rug.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const leg = (x, z) => painted(new THREE.BoxGeometry(0.07, LIFT, 0.07).translate(x, LIFT / 2, z), WALNUT);
  return merged([
    rug,
    painted(new THREE.BoxGeometry(1.3, 0.035, 0.7).translate(0, LIFT - 0.018, 0), DARK),
    leg(0.56, 0.27),
    leg(-0.56, 0.27),
    leg(0.56, -0.27),
    leg(-0.56, -0.27),
  ]);
}

/** Nine pebbles against an old player at the inn, by the full rules. The near row is yours and is sown from left to right. */
export async function create(stage) {
  const { ctx, pointer } = stage,
    object = new THREE.Group(),
    table = new THREE.Group(),
    glow = createGlow(ctx),
    wood = plain(0.48),
    cloth = plain(0.95),
    stone = plain(0.32);
  const plank = new THREE.Mesh(board(), wood),
    under = new THREE.Mesh(seat(), cloth);
  plank.position.y = LIFT;
  for (const m of [plank, under]) {
    m.castShadow = m.receiveShadow = true;
    table.add(m);
  }
  const balls = new THREE.InstancedMesh(painted(new THREE.IcosahedronGeometry(BALL, 2).scale(1, 0.86, 1), [0.74, 0.66, 0.5]), stone, ALL);
  balls.frustumCulled = false;
  balls.castShadow = true;
  const mark = (hex, opacity) => {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.1, 40).rotateX(-Math.PI / 2).scale(PIT.x, 1, PIT.z),
      glow.paint(hex, { opacity }),
    );
    m.visible = false;
    table.add(m);
    return m;
  };
  const chosen = mark(0xf2b84a, 1),
    landing = mark(0x46d2cf, 1),
    houses = [mark(0x46d2cf, 0.8), mark(0xff6a4d, 0.8)];
  const lamp = ctx.lamps.add(new THREE.Vector3(0, -50, 0), { color: 0xffc98a, intensity: 0, range: 3.2, flicker: 0.05 });
  table.add(balls);
  object.add(table);

  /** The middle of a pit on the table: x to the right of whoever plays the near row, z toward them. */
  const pitAt = (i) => ({ x: i < PITS ? (i - 4) * GAP : (13 - i) * GAP, z: i < PITS ? ROW : -ROW });
  /** The n-th pebble of a pit lies in rings that grow upward. */
  function lay(i, n, out) {
    const at = pitAt(i),
      layer = Math.floor(n / 9),
      k = n % 9,
      a = k * 2.4 + layer,
      r = k ? 0.34 + 0.3 * (k / 9) : 0;
    return out.set(
      at.x + Math.cos(a) * r * PIT.x * 1.05,
      LIFT + BOARD.high - 0.026 + layer * 0.019 + r * 0.014,
      at.z + Math.sin(a) * r * PIT.z * 1.05,
    );
  }
  const layHome = (who, n, out) => {
    const per = 34,
      layer = Math.floor(n / (per * 2)),
      row = Math.floor(n / per) % 2,
      k = n % per;
    return out.set(
      (who ? -1 : 1) * (-0.46 + k * 0.0278),
      LIFT + BOARD.high - 0.014 + layer * 0.02,
      (who ? -1 : 1) * (KAZAN.row + (row ? 0.014 : -0.014)),
    );
  };

  const pebbles = Array.from({ length: ALL }, () => ({
    at: new THREE.Vector3(),
    from: new THREE.Vector3(),
    to: new THREE.Vector3(),
    wait: 0,
    k: 1,
    sounds: false,
  }));
  const m = new THREE.Matrix4(),
    v = new THREE.Vector3(),
    eye = new THREE.Vector3(),
    ray = new THREE.Raycaster(),
    flat = new THREE.Plane(),
    spot = new THREE.Vector2();
  let state = fresh(),
    held = [],
    homes = [[], []],
    goal = SHORT,
    mode = 'rest',
    clock = 0,
    hover = -1,
    armed = -1,
    labels = [],
    bubble = null,
    careless = 5;

  function set() {
    state = fresh();
    homes = [[], []];
    held = state.pits.map((n, i) => pebbles.slice(i * 9, i * 9 + 9));
    held.forEach((list, i) =>
      list.forEach((b, n) => {
        lay(i, n, b.at);
        b.to.copy(b.at);
        b.k = 1;
        b.wait = 0;
      }),
    );
  }
  function send(b, to, wait, sounds = false) {
    b.from.copy(b.wait || b.k < 1 ? b.to : b.at);
    b.to.copy(to);
    b.wait = wait;
    b.k = 0;
    b.sounds = sounds;
  }
  /** Plays a pit by the rules, and lets the pebbles follow. */
  function make(pit) {
    const who = state.turn,
      way = path(state, pit),
      before = state.house.slice(),
      hand = held[pit].slice();
    held[pit] = [];
    const { last, takes, made } = play(state, pit);
    way.forEach((to, i) => {
      const b = hand[i],
        owner = before.indexOf(to);
      if (owner >= 0) {
        homes[owner].push(b);
        send(b, layHome(owner, homes[owner].length - 1, v), i * SOW, true);
      } else {
        held[to].push(b);
        send(b, lay(to, held[to].length - 1, v), i * SOW, true);
      }
    });
    let ends = way.length * SOW + FLIGHT;
    if (takes) {
      const won = held[last];
      held[last] = [];
      after(ends + 0.25, () => {
        won.forEach((b, i) => {
          homes[who].push(b);
          send(b, layHome(who, homes[who].length - 1, v), i * 0.025);
        });
        stage.sound('coins', { at: table.position, level: 1.6, rate: 1.2 });
        stage.call(made ? stage.word(who ? 'his' : 'house') : stage.word('takes', takes), !who);
      });
      ends += 0.7 + takes * 0.025;
    }
    mode = 'sows';
    clock = -ends - 0.15;
    hover = armed = -1;
  }
  let later = [];
  const after = (seconds, run) => later.push({ left: seconds, run });

  function finish() {
    const [a, b] = state.home,
      ahead = a - b;
    mode = 'rest';
    stage.finish({
      medal: ahead > 0 ? MARGIN.filter((n) => ahead >= n).length : 0,
      line: ahead > 0 ? stage.word('won', a, b) : ahead < 0 ? stage.word('lost', a, b) : stage.word('even'),
    });
    careless = ahead > 0 ? Math.max(0, careless - 2.5) : careless + 1.5;
  }
  function next() {
    if (settled(state, goal)) {
      finish();
      return;
    }
    mode = state.turn ? 'thinks' : 'choose';
    clock = 0;
    stage.hint(stage.word(state.turn ? 'thinks' : 'choose'));
  }
  /** The pit under the pointer, or the one the arrow keys have come to. */
  function pick() {
    const open = moves(state);
    if (pointer.flick && !pointer.moved) {
      const i = open.indexOf(hover);
      if (pointer.flick.x) hover = i < 0 ? open[Math.floor(open.length / 2)] : open[(i + pointer.flick.x + open.length) % open.length];
      return pointer.pressed;
    }
    if (pointer.moved) {
      ray.setFromCamera(spot.set(pointer.x, pointer.y), ctx.camera);
      flat.setFromNormalAndCoplanarPoint(v.set(0, 1, 0), eye.set(0, table.position.y + LIFT + BOARD.high, 0));
      if (ray.ray.intersectPlane(flat, eye)) {
        table.worldToLocal(eye);
        const i = Math.round(eye.x / GAP) + 4;
        hover = eye.z > 0.07 && eye.z < 0.34 && i >= 0 && i < PITS && open.includes(i) ? i : -1;
      }
      if (pointer.touch && pointer.pressed && hover >= 0 && armed !== hover) {
        armed = hover;
        stage.hint(stage.word('again'));
        return false;
      }
    }
    return pointer.pressed;
  }
  function show(pit) {
    chosen.visible = landing.visible = pit >= 0;
    bubble.hidden = pit < 0;
    if (pit < 0) return;
    const { last, takes, made } = play(copy(state), pit),
      place = (mesh, i) => {
        const at = pitAt(i);
        mesh.position.set(at.x, LIFT + BOARD.high + 0.004, at.z);
      };
    place(chosen, pit);
    place(landing, last);
    const at = pitAt(last),
      p = stage.project(table.localToWorld(v.set(at.x, LIFT + BOARD.high + 0.09, at.z)));
    bubble.hidden = !takes;
    bubble.textContent = made ? 'Tuzdik +3' : `+${takes}`;
    bubble.style.translate = `calc(${p.x}px - 50%) ${p.y - 30}px`;
  }
  function write() {
    for (let i = 0; i < 20; i++) {
      const home = i >= 18,
        who = i - 18,
        n = home ? state.home[who] : state.pits[i];
      const at = home
        ? { x: who ? -0.55 : 0.55, z: who ? -KAZAN.row : KAZAN.row }
        : { x: pitAt(i).x, z: pitAt(i).z + (i < PITS ? 0.115 : -0.112) };
      const p = stage.project(table.localToWorld(v.set(at.x, LIFT + BOARD.high, at.z))),
        text = String(n);
      if (labels[i].textContent !== text) labels[i].textContent = text;
      labels[i].style.translate = `calc(${p.x.toFixed(1)}px - 50%) calc(${p.y.toFixed(1)}px - 50%)`;
    }
    state.house.forEach((pit, who) => {
      houses[who].visible = pit >= 0;
      if (pit >= 0) {
        const at = pitAt(pit);
        houses[who].position.set(at.x, LIFT + BOARD.high + 0.003, at.z);
      }
    });
  }
  function playing(dt) {
    clock += dt;
    if (mode === 'choose') {
      const go = pick();
      show(hover);
      if (go && hover >= 0) make(hover);
    } else {
      show(-1);
      if (mode === 'thinks' && clock > THINK) make(choose(state, { depth: 4, careless }));
      else if (mode === 'sows' && clock > 0) next();
    }
    if (mode !== 'choose' && mode !== 'thinks') stage.hint('');
    write();
    stage.show(stage.word('score', state.home[0], state.home[1], goal));
  }
  function fly(dt) {
    later = later.filter((it) => {
      if ((it.left -= dt) > 0) return true;
      it.run();
      return false;
    });
    pebbles.forEach((b, i) => {
      if (b.k < 1) {
        if (b.wait > 0) b.wait -= dt;
        else {
          b.k = Math.min(1, b.k + dt / FLIGHT);
          b.at.lerpVectors(b.from, b.to, ease(b.k));
          b.at.y += Math.sin(Math.PI * b.k) * 0.09;
          if (b.k === 1 && b.sounds)
            stage.sound('knock', { at: table.localToWorld(v.copy(b.at)), level: 0.55, rate: 2.1 + (i % 5) * 0.09 });
        }
      }
      balls.setMatrixAt(i, m.makeTranslation(b.at.x, b.at.y, b.at.z));
    });
    balls.instanceMatrix.needsUpdate = true;
  }

  return {
    object,
    lights: [wood, cloth, stone],
    fov: 42,
    settle() {
      stage.spot(0, 0, 0, table.position);
      table.rotation.y = stage.heading + Math.PI;
      set();
      fly(0);
      lamp.position.copy(table.position).setY(table.position.y + 1.7);
      const { x, z, heading } = stage.host.start;
      stage.cast.place(stage.host, x, z, heading);
    },
    arrive() {
      stage.cast.hide(stage.hero);
      set();
    },
    begin({ longer = false }) {
      goal = longer ? FULL : SHORT;
      set();
      later = [];
      labels = Array.from({ length: 20 }, (_, i) => {
        const l = document.createElement('b');
        l.className = `play-count${i >= 18 ? ' home' : ''}`;
        return l;
      });
      bubble = document.createElement('b');
      bubble.className = 'play-gain';
      bubble.hidden = true;
      stage.slot.replaceChildren(...labels, bubble);
      hover = armed = -1;
      next();
    },
    update(dt, phase) {
      glow.shine();
      lamp.intensity = damp(lamp.intensity, 1.4 / (Math.max(0.25, ctx.lamps.level) * ctx.sky.values.exposure ** 2), 3, dt);
      if (phase === 'on') playing(dt);
      else {
        chosen.visible = landing.visible = false;
      }
      fly(dt);
    },
    leave() {
      chosen.visible = landing.visible = false;
      houses.forEach((h) => {
        h.visible = false;
      });
      later = [];
      lamp.intensity = 0;
      set();
      fly(0);
    },
    view(camera) {
      // a narrow picture stands higher, so that the whole board fits
      const wide = Math.max(1, 1.5 / camera.aspect);
      stage.spot(0, -0.74 * wide, LIFT + 0.98 * wide, camera.position);
      stage.spot(0, 0.05, LIFT + 0.05, eye);
      camera.lookAt(eye);
    },
    get probe() {
      return { state, mode };
    },
    make,
  };
}
