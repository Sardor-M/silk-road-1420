import * as THREE from 'three/webgpu';
import { texture, vec3 } from 'three/tsl';
import { dice } from '../actors/people/dice.js';
import { addStreetLight } from '../actors/camel/streetlight.js';

const EVERY = 13,
  MOST = 26; // metres of road between two heaps, and heaps in one place
const SHARDS = 72,
  EACH = 9;
const FALL = 9.8,
  TOUCH = { camel: 1.05, foot: 0.5 };
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

const POT = [
  [0, 0],
  [0.09, 0],
  [0.17, 0.08],
  [0.21, 0.2],
  [0.2, 0.32],
  [0.12, 0.43],
  [0.075, 0.47],
  [0.07, 0.52],
  [0.105, 0.56],
  [0.09, 0.56],
  [0.055, 0.5],
  [0, 0.48],
];

/** Pots and melons that stand beside the road, and what is left of them when somebody runs into them. */
export async function createBreakables(ctx, { onBreak }) {
  const r = dice(420),
    object = new THREE.Group(),
    picture = (name) => ctx.assets.texture(`textures/bazaar/${name}.webp`, { kind: 'color', repeat: true });
  const [clay, melon] = await Promise.all([picture('clay'), picture('melon')]);
  const paint = (map, roughness, dye = vec3(1)) => {
    const m = new THREE.MeshStandardNodeMaterial({ roughness, side: THREE.DoubleSide });
    m.colorNode = texture(map).rgb.mul(dye);
    return m;
  };
  const paints = { pot: paint(clay, 0.82, vec3(0.86, 0.5, 0.33)), melon: paint(melon, 0.6) };
  object.name = 'breakables';
  object.userData.moves = true;

  /** Places close to a wall or a bank, but never in the way. */
  function spots() {
    const { road = [] } = ctx.layout,
      out = [];
    let owed = 6;
    for (let i = 1; i < road.length && out.length < MOST; i++) {
      const [ax, az] = road[i - 1],
        [bx, bz] = road[i],
        l = Math.hypot(bx - ax, bz - az),
        dx = (bx - ax) / l,
        dz = (bz - az) / l;
      for (; owed < l && out.length < MOST; owed += EVERY * r.range(0.8, 1.3)) {
        const side = r.chance(0.5) ? 1 : -1;
        for (let off = 5.2; off >= 2.1; off -= 0.25) {
          const at = { x: ax + dx * owed + dz * off * side, z: az + dz * owed - dx * off * side },
            was = { ...at };
          if (ctx.collision.resolveOnFoot(at, 0.75)) continue;
          if (
            Math.abs(ctx.heightAt(was.x, was.z) - ctx.heightAt(ax + dx * owed, az + dz * owed)) > 0.5 ||
            ctx.place.sound?.wet?.(was.x, was.z)
          )
            continue;
          out.push(was);
          break;
        }
      }
      owed -= l;
    }
    return out;
  }

  const pots = [],
    melons = [];
  for (const { x, z } of spots()) {
    const list = r.chance(0.68) ? pots : melons,
      n = list === pots ? 3 : 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.3 + r(),
        far = list === pots ? 0.3 : 0.24,
        size = r.range(0.75, 1.15),
        px = x + Math.sin(a) * far,
        pz = z + Math.cos(a) * far;
      list.push({ x: px, z: pz, y: ctx.heightAt(px, pz), size, turn: r() * 6, whole: true, vx: 0, vz: 0, roll: 0 });
    }
  }
  const instanced = (geometry, material, count) => {
    const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, count));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    Object.assign(mesh, { castShadow: true, receiveShadow: true, frustumCulled: false, count });
    mesh.userData.moves = true;
    object.add(mesh);
    return mesh;
  };
  const potMesh = instanced(
    new THREE.LatheGeometry(
      POT.map(([x, y]) => new THREE.Vector2(x, y)),
      18,
    ),
    paints.pot,
    pots.length,
  );
  const melonMesh = instanced(new THREE.SphereGeometry(0.15, 16, 12).scale(1, 1, 1.25), paints.melon, melons.length);
  const shard = new THREE.SphereGeometry(0.2, 4, 3, 0, 0.9, 1, 0.8);
  shard.center();
  const shardMesh = instanced(shard, paints.pot, SHARDS),
    shards = Array.from({ length: SHARDS }, () => ({ left: 0, spin: 0, p: new THREE.Vector3(), v: new THREE.Vector3() }));
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler(),
    s = new THREE.Vector3(),
    v = new THREE.Vector3();
  let next = 0,
    lit = false;

  function put(mesh, i, it, lift = 0) {
    m.compose(v.set(it.x, it.y + lift, it.z), q.setFromEuler(e.set(it.roll, it.turn, 0, 'YXZ')), s.setScalar(it.size));
    mesh.setMatrixAt(i, m);
    mesh.instanceMatrix.needsUpdate = true;
  }
  pots.forEach((it, i) => put(potMesh, i, it));
  melons.forEach((it, i) => put(melonMesh, i, it, 0.14 * it.size));
  for (let i = 0; i < SHARDS; i++) shardMesh.setMatrixAt(i, HIDDEN);

  function shatter(it, i, push, heading) {
    it.whole = false;
    potMesh.setMatrixAt(i, HIDDEN);
    potMesh.instanceMatrix.needsUpdate = true;
    burst(it, push, heading);
  }
  function burst(it, push, heading) {
    for (let k = 0; k < EACH; k++) {
      const piece = shards[next++ % SHARDS],
        a = heading + (Math.random() - 0.5) * 2.6,
        fast = 0.6 + Math.random() * push * 0.55;
      piece.p.set(it.x, it.y + 0.1 + Math.random() * 0.35, it.z);
      piece.v.set(Math.sin(a) * fast, 1.2 + Math.random() * 2, Math.cos(a) * fast);
      piece.left = 9;
      piece.spin = Math.random() * 9;
    }
    ctx.explore.tools.sound('pottery', { at: { x: it.x, y: it.y + 0.3, z: it.z }, level: 2.4, rate: 0.9 + Math.random() * 0.3 });
  }

  function meet(player) {
    if (player.flying || player.speed < 0.6) return;
    const camel = !player.onFoot,
      reach = camel ? TOUCH.camel : TOUCH.foot,
      { heading, speed } = player;
    const x = player.position.x + (camel ? Math.sin(heading) * 0.9 : 0),
      z = player.position.z + (camel ? Math.cos(heading) * 0.9 : 0);
    let broken = 0;
    pots.forEach((it, i) => {
      if (!it.whole || Math.abs(it.x - x) > reach || Math.abs(it.z - z) > reach || Math.hypot(it.x - x, it.z - z) > reach) return;
      shatter(it, i, speed, heading);
      broken++;
    });
    for (const it of melons) {
      const dx = it.x - x,
        dz = it.z - z,
        d = Math.hypot(dx, dz);
      if (d > reach || d < 1e-3) continue;
      it.vx = (dx / d) * speed * 0.9;
      it.vz = (dz / d) * speed * 0.9;
      if (!it.moved) {
        it.moved = true;
        broken += 0.34;
      }
    }
    if (broken) onBreak(broken);
  }

  function roll(dt) {
    melons.forEach((it, i) => {
      const fast = Math.hypot(it.vx, it.vz);
      if (fast < 0.03) return;
      it.x += it.vx * dt;
      it.z += it.vz * dt;
      const was = { x: it.x, z: it.z };
      if (ctx.collision.resolveOnFoot(it, 0.14)) {
        it.vx = (it.x - was.x) * 4 + it.vx * -0.3;
        it.vz = (it.z - was.z) * 4 + it.vz * -0.3;
      }
      it.y = ctx.heightAt(it.x, it.z);
      it.turn = Math.atan2(it.vx, it.vz);
      it.roll += (fast * dt) / 0.15;
      const slower = Math.exp(-1.1 * dt);
      it.vx *= slower;
      it.vz *= slower;
      put(melonMesh, i, it, 0.14 * it.size);
    });
  }
  function fly(dt) {
    let any = false;
    shards.forEach((it, i) => {
      if (it.left <= 0) return;
      any = true;
      it.left -= dt;
      const ground = ctx.heightAt(it.p.x, it.p.z) + 0.02;
      if (it.p.y > ground || it.v.y > 0) {
        it.v.y -= FALL * dt;
        it.p.addScaledVector(it.v, dt);
        it.spin += dt * 9;
        if (it.p.y < ground) {
          it.p.y = ground;
          it.v.set(it.v.x * 0.3, it.v.y < -1.2 ? -it.v.y * 0.25 : 0, it.v.z * 0.3);
        }
      }
      m.compose(it.p, q.setFromEuler(e.set(it.spin, it.spin * 0.7, 0)), s.setScalar(it.left > 0 ? Math.min(1, it.left) * 0.8 : 0));
      shardMesh.setMatrixAt(i, m);
    });
    if (any) shardMesh.instanceMatrix.needsUpdate = true;
  }

  return {
    object,
    get whole() {
      return pots.filter((p) => p.whole).length;
    },
    pots,
    burst,
    /** Breaks a pot from afar. */
    smash(it, push, heading) {
      shatter(it, pots.indexOf(it), push, heading);
      onBreak(1);
    },
    update(dt) {
      const light = ctx.local?.light;
      if (light && !lit) {
        lit = true;
        for (const material of Object.values(paints)) addStreetLight(material, light);
      }
      if (dt <= 0) return;
      meet(ctx.player);
      roll(dt);
      fly(dt);
    },
  };
}
