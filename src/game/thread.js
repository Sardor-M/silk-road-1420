import * as THREE from 'three/webgpu';
import { cos, attribute, color, distance, positionWorld, smoothstep, uniform, varying } from 'three/tsl';
import { store } from '../ui/dom.js';

const STITCH = { wide: 0.17, long: 0.92, every: 1.9, most: 34 }; // metres
const ASKED = 0.6; // seconds between two looks for the way
const NEAR = 5; // metres from the goal at which it speaks for itself
const LIFT = 0.07;
const ROAD = { least: 16, ahead: 7, most: 1.5 }; // metres along the road that are worth it, how far ahead you join it, and how much longer the way may be

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const lengthOf = (from, points) => points.reduce((sum, p, i) => sum + flat(p, points[i - 1] ?? from), 0);

/** Finds ways that keep to the road where one leads there, as people do. */
function createWays(ctx, nav) {
  const road = (ctx.layout.road ?? []).map(([x, z]) => ({ x, z })),
    far = [0];
  for (let i = 1; i < road.length; i++) far.push(far[i - 1] + flat(road[i], road[i - 1]));
  /** How far along the road the point nearest to p lies. */
  function along(p) {
    let best = 0,
      least = Infinity;
    for (let i = 1; i < road.length; i++) {
      const a = road[i - 1],
        b = road[i],
        long = far[i] - far[i - 1] || 1;
      const k = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / long ** 2)),
        d = Math.hypot(a.x + (b.x - a.x) * k - p.x, a.z + (b.z - a.z) * k - p.z);
      if (d < least) {
        least = d;
        best = far[i - 1] + long * k;
      }
    }
    return best;
  }
  function pointAt(s) {
    const i = Math.max(
        1,
        far.findIndex((d) => d >= s),
      ),
      a = road[i - 1],
      b = road[i],
      k = (s - far[i - 1]) / (far[i] - far[i - 1] || 1);
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
  }
  return (from, goal) => {
    const direct = nav.way(from, goal);
    if (road.length < 2) return direct;
    const start = along(from),
      end = along(goal),
      on = Math.sign(end - start);
    if (Math.abs(end - start) < ROAD.least) return direct;
    const first = start + on * ROAD.ahead,
      between = road.filter((_, i) => (far[i] - first) * on > 0 && (end - far[i]) * on > 0);
    if (on < 0) between.reverse();
    const join = pointAt(first),
      leave = pointAt(end),
      round = nav.way(from, join);
    // a pole on the way is not worth a corner in the thread
    const way = [...(lengthOf(from, round) < flat(from, join) * ROAD.most ? [join] : round), ...between, leave, ...nav.way(leave, goal)];
    return lengthOf(from, way) < lengthOf(from, direct) * ROAD.most ? way : direct;
  };
}

/** A silk thread sewn into the ground, from your feet to the next goal. nav finds the way, glow keeps it as bright at night as at noon. */
export function createThread(ctx, { nav, glow }) {
  const shape = new THREE.Shape(
    [
      [0, -0.5],
      [1, -0.32],
      [1, 0.32],
      [0, 0.5],
      [-1, 0.32],
      [-1, -0.32],
    ].map(([x, y]) => new THREE.Vector2((x * STITCH.wide) / 2, y * STITCH.long)),
  );
  const geometry = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2),
    along = new THREE.InstancedBufferAttribute(new Float32Array(STITCH.most), 1);
  geometry.setAttribute('along', along);
  const you = uniform(new THREE.Vector3()),
    time = uniform(0),
    material = new THREE.MeshBasicNodeMaterial({ fog: false, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const away = distance(positionWorld.xz, you.xz),
    wave = varying(cos(attribute('along').mul(0.55).add(time.mul(3.2))))
      .mul(0.5)
      .add(0.5);
  material.colorNode = color(0x46d2cf).mul(wave.mul(0.45).add(0.75)).mul(glow);
  material.opacityNode = smoothstep(2.2, 5, away)
    .mul(smoothstep(52, 30, away))
    .mul(wave.mul(0.45).add(0.4));
  const object = new THREE.InstancedMesh(geometry, material, STITCH.most),
    m = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    tilt = new THREE.Euler(0, 0, 0, 'YXZ'),
    at = new THREE.Vector3(),
    one = new THREE.Vector3(1, 1, 1);
  object.name = 'thread';
  object.frustumCulled = false;
  object.visible = false;
  object.userData.moves = true;
  const wayTo = createWays(ctx, nav);
  let points = [],
    clock = 0,
    on = store.get('thread', true);

  /** Stitches are counted from the goal, so that they stay where they are while you come nearer. */
  function sew(goal) {
    const line = [ctx.player.position, ...points],
      lengths = line.slice(1).map((p, i) => flat(p, line[i]));
    let left = lengths.reduce((a, b) => a + b, 0),
      n = 0;
    for (let i = 0; i < lengths.length && n < STITCH.most; i++) {
      const a = line[i],
        b = line[i + 1],
        long = lengths[i];
      if (!long) continue;
      const dx = (b.x - a.x) / long,
        dz = (b.z - a.z) / long;
      for (let k = Math.floor(left / STITCH.every); k * STITCH.every > left - long && n < STITCH.most; k--) {
        const d = left - k * STITCH.every,
          x = a.x + dx * d,
          z = a.z + dz * d;
        if (flat({ x, z }, goal) < 1.6) continue;
        const rise = ctx.heightAt(x + dx * 0.4, z + dz * 0.4) - ctx.heightAt(x - dx * 0.4, z - dz * 0.4);
        turn.setFromEuler(tilt.set(-Math.atan2(rise, 0.8), Math.atan2(dx, dz), 0));
        object.setMatrixAt(n, m.compose(at.set(x, ctx.heightAt(x, z) + LIFT, z), turn, one));
        along.array[n++] = k * STITCH.every;
      }
      left -= long;
    }
    object.count = n;
    object.instanceMatrix.needsUpdate = along.needsUpdate = true;
  }

  return {
    object,
    get on() {
      return on;
    },
    set on(wanted) {
      on = wanted;
      clock = 0;
      store.set('thread', on);
    },
    /** The way as points for the small map, empty when there is nothing to show. */
    get points() {
      return object.visible ? points : [];
    },
    /** goal: { x, z }, or null while no way is needed. */
    update(dt, goal) {
      time.value += dt;
      you.value.copy(ctx.player.position);
      if (!on || !goal || flat(goal, you.value) < NEAR) {
        object.visible = false;
        clock = 0;
        return;
      }
      if ((clock -= dt) > 0) return;
      clock = ASKED;
      points = wayTo(ctx.player.position, goal);
      sew(goal);
      object.visible = object.count > 0;
    },
  };
}
