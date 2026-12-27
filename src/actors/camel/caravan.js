import * as THREE from 'three/webgpu';
import { paintedMaterial, locksMaterial } from './materials.js';
import { buildStrips } from './strips.js';
import { mergeHerd } from './herd.js';
import { Walker } from './walker.js';
import { Passenger } from './passenger.js';
import { Reins } from './reins.js';
import { Cord } from './cord.js';
import { damp, wrapAngle } from './math.js';
import { slide } from '../../ride/collision.js';

/** Coats, as factors on the sandy one. */
const SAND = [1, 1, 1],
  DARK = [0.56, 0.47, 0.42],
  PALE = [1.32, 1.3, 1.24],
  RUST = [0.9, 0.72, 0.58];
const COATS = { sand: SAND, dark: DARK, pale: PALE, rust: RUST };
/** Tied nose to tail, the first one ridden. */
const STRING = [
  { size: 1.02, coat: DARK, gear: ['halter', 'cloth', 'seat'], rider: true },
  { size: 0.97, coat: SAND, gear: ['halter', 'cloth', 'bales'] },
  { size: 0.93, coat: PALE, gear: ['halter', 'cloth', 'bales'] },
];
const SPEED = 0.95,
  GAP = 4.5;
const LEAD = 14,
  WAIT = { slow: 28, stop: 42 }; // metres from you to the last camel: at first, and when they begin to wait for you
const ASIDE = 1.6,
  WIDE = 0.95; // how far beside the middle of the road they walk, and how much room a loaded camel needs
const CLEAR = { ahead: 6, beside: 1.5 }; // metres in front of the leader, and to each side, where it waits for you to move on
const v = new THREE.Vector3();

/** Lighter camels: some lying down, three walking a loop or along the road with you. place.caravan says where. */
export async function createCaravan(ctx, pictures) {
  const { resting: beds = [], loop, travel, around } = ctx.place.caravan,
    RESTING = beds.map((b) => ({ ...b, coat: COATS[b.coat] }));
  const gltf = await ctx.assets.gltf('models/camel-herd.glb');
  const source = gltf.scene.clone(true),
    locks = source.getObjectByName('locks');
  locks.geometry = buildStrips(locks.geometry);
  const materials = {
    body: paintedMaterial(pictures.skin, { varied: true }),
    locks: locksMaterial(pictures.locks),
    gear: paintedMaterial(pictures.tack, { varied: true, side: THREE.DoubleSide }),
    people: paintedMaterial(pictures.rider, { varied: true }),
  };
  const object = new THREE.Group();
  const heightAt = (x, z) => ctx.heightAt(x, z);
  const resting = gather(RESTING),
    string = gather(STRING);

  function gather(members) {
    const herd = mergeHerd(source, members, materials);
    object.add(herd.object);
    herd.walkers = herd.roots.map((root, i) => new Walker(root, { heightAt, size: members[i].size, calm: 1.6 }));
    herd.walkers.forEach((w, i) => {
      w.feet.phase += i * 0.37;
    }); // everybody walks in their own time
    return herd;
  }

  resting.walkers.forEach((w, i) => {
    const { x, z, heading } = RESTING[i];
    w.place = { position: new THREE.Vector3(x, heightAt(x, z), z), heading };
  });
  if (around) resting.surround(new THREE.Vector3(around.x, 1, around.z), around.r);

  // the walking string
  const lead = string.walkers[0],
    seat = new THREE.Object3D(),
    driver = new Passenger(lead, seat),
    reins = new Reins(lead.sk);
  driver.view = 'behind';
  driver.k = 1;
  lead.root.add(reins.mesh);
  const ropes = new Cord(
    STRING.slice(1).map(() => 5),
    0.008,
    string.sphere,
  );
  object.add(ropes.mesh);
  const states = STRING.map(() => ({ position: new THREE.Vector3(), heading: null, speed: 0, turn: 0, off: 0 }));
  const colliders = [
    ...RESTING.flatMap(({ x, z, heading: h }) =>
      [0.75, -0.55].map((d) => ({ type: 'circle', x: x + Math.sin(h) * d, z: z + Math.cos(h) * d, r: 0.7 })),
    ),
    ...STRING.flatMap(() => [0, 1].map(() => ({ type: 'circle', x: 0, z: 0, r: 0.55 }))),
  ];
  const moving = colliders.slice(RESTING.length * 2);
  const path = travel ? roadTable(onward(travel.road, ctx.layout.exit)) : loopTable(loop);
  let along = travel ? (travel.start ?? GAP * 2 + LEAD) : path.length * 0.3,
    speed = travel ? 0 : SPEED;

  /** On the road the caravan keeps its own calm pace, however fast you are. Only when you fall far behind it slows down and waits. */
  let mine = null,
    side = 0;
  function paceOnRoad() {
    if (!ctx.player) return 0;
    const before = mine;
    mine = path.nearest(ctx.player.position, mine ?? 0);
    if (Math.abs(mine - (before ?? 0)) > 40) {
      // a link or a reset has put you somewhere else: be there already
      along = Math.min(path.length, mine + GAP * 2 + LEAD);
      states.forEach((st) => {
        st.heading = null;
        st.turn = st.off = 0;
      });
      return 0;
    }
    const ahead = along - GAP * 2 - mine,
      waits = Math.min(1, Math.max(0, (WAIT.stop - ahead) / (WAIT.stop - WAIT.slow)));
    return Math.min(SPEED * waits, (path.length - along) * 0.4);
  }

  /** How far a camel may leave the line to one side before it brushes a wall, for every two metres of the road. */
  const rooms = new Map();
  function roomAt(d, to) {
    const cell = Math.round(d / 2),
      key = `${cell} ${to}`;
    if (rooms.has(key)) return rooms.get(key);
    const own = new Set(moving),
      walls = [...ctx.collision.shapes].filter((s) => !own.has(s)),
      p = new THREE.Vector3(),
      heading = path.at(cell * 2, p);
    let far = 0;
    while (far < ASIDE) {
      const x = p.x + Math.cos(heading) * to * (far + 0.2),
        z = p.z - Math.sin(heading) * to * (far + 0.2);
      if (slide({ x, z }, WIDE, [walls], ctx.collision.playable)) break;
      far += 0.2;
    }
    rooms.set(key, far);
    return far;
  }
  /** The string keeps to one side of the road, where there is more room, so that others get past. It does not change over in front of you. */
  function keepToSide() {
    const { player } = ctx;
    if (side && player && Math.hypot(player.position.x - states[1].position.x, player.position.z - states[1].position.z) < 32) return;
    const room = (to) => [-9, -4, 0, 5, 10, 16].reduce((sum, d) => sum + Math.min(ASIDE, roomAt(along + d, to)), 0);
    const left = room(1),
      right = room(-1);
    if (!side || Math.abs(left - right) > 2) side = left >= right ? 1 : -1;
  }

  function walkString(dt) {
    // wait for a rider who stands in the way, not for one who rides beside the string
    let blocked = false;
    if (ctx.player) {
      const { position: p, heading } = states[0],
        dx = ctx.player.position.x - p.x,
        dz = ctx.player.position.z - p.z,
        sin = Math.sin(heading ?? 0),
        cos = Math.cos(heading ?? 0);
      const ahead = dx * sin + dz * cos;
      blocked = heading !== null && ahead > 1 && ahead < CLEAR.ahead && Math.abs(dx * cos - dz * sin) < CLEAR.beside;
    }
    speed = damp(speed, blocked ? 0 : travel ? paceOnRoad() : SPEED, blocked ? 2.5 : 1.2, dt);
    if (speed < 0.02 && blocked) speed = 0;
    along += speed * dt;
    if (travel && ctx.collision) keepToSide();
    states.forEach((s, i) => {
      // no two animals keep quite the same step
      const at = along - i * GAP + 0.28 * Math.sin(along * 0.31 + i * 2.1),
        way = path.at(at, s.position);
      const wish = side ? side * Math.min(ASIDE, roomAt(at, side), roomAt(at + 2, side)) : 0,
        before = s.off;
      s.off += s.heading === null ? wish - s.off : Math.max(-1, Math.min(1, wish - s.off)) * Math.min(1, speed * dt * 0.4);
      s.position.x += Math.cos(way) * s.off;
      s.position.z -= Math.sin(way) * s.off;
      const heading = way + (speed > 0.05 && dt && s.heading !== null ? Math.atan2(s.off - before, speed * dt) : 0);
      s.position.y = heightAt(s.position.x, s.position.z);
      const turn = s.heading === null || !dt ? 0 : wrapAngle(heading - s.heading) / dt;
      s.turn = damp(s.turn, turn, 4, dt);
      s.heading = heading;
      s.speed = speed;
      string.walkers[i].update(s, dt);
      [0.85, -0.65].forEach((d, k) => {
        const c = moving[i * 2 + k];
        c.x = s.position.x + Math.sin(heading) * d;
        c.z = s.position.z + Math.cos(heading) * d;
      });
    });
    driver.update(dt, states[0].turn);
    reins.update(1, states[0].turn);
    ropes.curves.forEach((curve, i) => {
      const from = string.walkers[i],
        to = string.walkers[i + 1],
        P = curve.points;
      world(from, 'pelvis', 0.0, 1.6, -0.92, P[0]);
      world(to, 'head', 0.045, 1.86, 1.8, P[4]);
      for (const [j, f, sag] of [
        [1, 0.25, 0.75],
        [2, 0.5, 1],
        [3, 0.75, 0.75],
      ]) {
        P[j].lerpVectors(P[0], P[4], f);
        P[j].y -= 0.22 * sag;
      }
    });
    ropes.draw();
    string.surround(states[1].position, GAP + 3.5);
  }

  function update(dt) {
    resting.walkers.forEach((w) => w.sit(w.place, dt));
    walkString(dt);
  }
  update(0);
  /** Where the walking string is: its first and last camel and its speed. */
  const where = () => ({ first: states[0].position, last: states.at(-1).position, speed });
  return { object, colliders, update, where };
}

/** A point of a camel's standing pose, carried by a bone, in the world. */
function world(walker, bone, x, y, z, out) {
  walker.sk.carry(bone, v.set(x, y, z), out);
  return out.multiplyScalar(walker.size).applyAxisAngle(THREE.Object3D.DEFAULT_UP, walker.root.rotation.y).add(walker.root.position);
}

/** A table of points along any line, looked up by distance. */
function table(points, closed) {
  const N = points.length - 1,
    s = [0];
  for (let i = 1; i <= N; i++) s.push(s[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const length = s[N],
    AHEAD = 0.9;
  const find = (d) => {
    d = closed ? ((d % length) + length) % length : Math.min(length, Math.max(0, d));
    let lo = 0,
      hi = N;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (s[m] <= d) lo = m;
      else hi = m;
    }
    const k = (d - s[lo]) / (s[hi] - s[lo] || 1);
    return [points[lo][0] + (points[hi][0] - points[lo][0]) * k, points[lo][1] + (points[hi][1] - points[lo][1]) * k];
  };
  /** Writes the place into `out` and returns the heading there. */
  const at = (d, out) => {
    const [x, z] = find(d),
      [ax, az] = find(d + AHEAD),
      [bx, bz] = find(d - AHEAD);
    out.set(x, 0, z);
    return Math.atan2(ax - bx, az - bz);
  };
  /** Distance along the line of the point nearest to p. Looks near `last` first, so that a bend does not make it jump. */
  const nearest = (p, last) => {
    const search = (from, to) => {
      let best = last,
        d2 = Infinity;
      for (let i = 0; i <= N; i++) {
        if (s[i] < from || s[i] > to) continue;
        const d = (points[i][0] - p.x) ** 2 + (points[i][1] - p.z) ** 2;
        if (d < d2) {
          d2 = d;
          best = s[i];
        }
      }
      return [best, d2];
    };
    const [close, d2] = search(last - 25, last + 25);
    return d2 < 900 ? close : search(0, length)[0];
  };
  return { length, at, nearest };
}

/** A road that ends at the way out goes on straight for 40 m, so that the caravan is still walking when you leave. */
function onward(road, exit) {
  const [[ax, az], [bx, bz]] = road.slice(-2),
    l = Math.hypot(bx - ax, bz - az);
  if (Math.hypot(bx - exit.x, bz - exit.z) > 20) return road;
  return [...road, [bx + ((bx - ax) / l) * 40, bz + ((bz - az) / l) * 40]];
}

/** The way round a square: a soft-cornered loop. */
function loopTable(loop) {
  const N = 720,
    points = [],
    round = (c) => Math.sign(c) * Math.abs(c) ** 0.8;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    points.push([loop.x + loop.rx * round(Math.sin(a)), loop.z + loop.rz * round(Math.cos(a))]);
  }
  return table(points, true);
}

/** A road through a few points [x, z], with rounded bends. */
function roadTable(road) {
  const curve = new THREE.CatmullRomCurve3(
    road.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'centripetal',
  );
  return table(
    curve.getSpacedPoints(Math.ceil(curve.getLength() / 0.8)).map((q) => [q.x, q.z]),
    false,
  );
}
