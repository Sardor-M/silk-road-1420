import * as THREE from 'three/webgpu';
import { texture, vec3 } from 'three/tsl';
import { damp } from '../actors/people/motion.js';
import { addStreetLight } from '../actors/camel/streetlight.js';
import { merged, painted, plain } from './shapes.js';

const EVERY = 34,
  MOST = 8,
  TALL = 3.9; // metres of road between two poles, poles in a place, height of a pole
const SPEED = 46,
  FALL = 9.8,
  FAR = 75; // metres a second, and as far as anybody aims
const DRAW = 0.55,
  LEAST = 0.35; // seconds to draw the bow, and how much of that it takes to shoot
const HELP = { gourd: 0.075, pot: 0.045 }; // radians round the middle of the picture within which a target is meant
const WALL = 3.2,
  ARROWS = 14,
  STAYS = 25;
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0),
  AHEAD = new THREE.Vector3(0, 0, 1);

export const GOURD = [
  [0, 0],
  [0.12, 0.015],
  [0.2, 0.09],
  [0.21, 0.18],
  [0.14, 0.28],
  [0.085, 0.33],
  [0.11, 0.4],
  [0.1, 0.47],
  [0.04, 0.52],
  [0.02, 0.6],
  [0, 0.61],
];

/** An arrow that points along +Z, its tip at the origin. */
export function arrowShape() {
  const shaft = painted(new THREE.CylinderGeometry(0.008, 0.008, 0.8, 6).rotateX(Math.PI / 2).translate(0, 0, -0.44), [0.42, 0.26, 0.12]);
  const head = painted(new THREE.ConeGeometry(0.02, 0.08, 6).rotateX(Math.PI / 2).translate(0, 0, -0.03), [0.32, 0.33, 0.36]);
  const vanes = [0, 2.09, 4.19].map((a) =>
    painted(new THREE.BoxGeometry(0.003, 0.045, 0.15).translate(0, 0.026, -0.75).rotateZ(a), [0.62, 0.1, 0.07]),
  );
  return merged([shaft, head, ...vanes]);
}
/** The short recurved bow of the steppe, strung; the string is drawn apart from it. */
export function bowShape() {
  const limb = (k) => {
    const line = new THREE.CatmullRomCurve3(
      [
        [0, 0, 0.02],
        [0, 0.14, 0.035],
        [0, 0.32, -0.02],
        [0, 0.48, -0.13],
        [0, 0.56, -0.2],
        [0, 0.63, -0.18],
      ].map(([x, y, z]) => new THREE.Vector3(x, y * k, z)),
    );
    return painted(new THREE.TubeGeometry(line, 20, 0.014, 7), [0.3, 0.13, 0.05]);
  };
  const grip = painted(new THREE.CylinderGeometry(0.02, 0.02, 0.13, 8).translate(0, 0, 0.02), [0.55, 0.08, 0.05]);
  return merged([limb(1), limb(-1), grip]);
}
export const TIP = 0.585,
  STRING = -0.19;

/** A strung bow with an arrow on the string. pull goes from 0 to 1. */
export function createBowModel(material) {
  const object = new THREE.Group(),
    limbs = new THREE.Mesh(bowShape(), material),
    nocked = new THREE.Mesh(arrowShape(), material),
    cord = new THREE.CylinderGeometry(0.0022, 0.0022, 1, 4).translate(0, 0.5, 0),
    linen = new THREE.MeshStandardNodeMaterial({ color: 0xe8dcc0, roughness: 0.9 }),
    line = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0);
  const strings = [1, -1].map((k) => {
    const mesh = new THREE.Mesh(cord, linen);
    mesh.position.set(0, TIP * k, STRING);
    object.add(mesh);
    return { mesh, k };
  });
  object.add(limbs, nocked);
  object.traverse((o) => {
    o.userData.moves = true;
    o.castShadow = true;
  });
  return {
    object,
    nocked,
    draw(pull) {
      const nock = STRING - pull * 0.42;
      nocked.position.z = nock + 0.84;
      for (const { mesh, k } of strings) {
        line.set(0, -TIP * k, nock - STRING);
        mesh.scale.y = line.length();
        mesh.quaternion.setFromUnitVectors(up, line.normalize());
      }
    },
  };
}

/** A bow, and gourds on poles to shoot at: the riders' game of qabaq, which means gourd. */
export async function createBow(ctx, { breakables, lanes, away, hear }) {
  const object = new THREE.Group(),
    { camera } = ctx,
    planks = await ctx.assets.texture('textures/bazaar/planks.webp', { kind: 'color', repeat: true });
  object.name = 'bow';
  object.userData.moves = true;
  const wood = new THREE.MeshStandardNodeMaterial({ roughness: 0.85 }),
    rind = new THREE.MeshStandardNodeMaterial({ roughness: 0.42 }),
    tools = plain(0.55);
  rind.colorNode = vec3(0.68, 0.27, 0.024);
  wood.colorNode = texture(planks).rgb.mul(vec3(0.75, 0.6, 0.45));

  const near = ([ax, az], [bx, bz], x, z) => {
    const l = (bx - ax) ** 2 + (bz - az) ** 2 || 1,
      k = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l));
    return Math.hypot(ax + (bx - ax) * k - x, az + (bz - az) * k - z);
  };
  /** Beside the road, where nobody rides a race and no roof is close. */
  function spots() {
    const { road = [] } = ctx.layout,
      out = [];
    let owed = 24,
      side = 1;
    for (let i = 1; i < road.length && out.length < MOST; i++) {
      const [ax, az] = road[i - 1],
        [bx, bz] = road[i],
        l = Math.hypot(bx - ax, bz - az),
        dx = (bx - ax) / l,
        dz = (bz - az) / l;
      for (; owed < l && out.length < MOST; owed += out.length ? EVERY : 8) {
        for (const off of [8, 7, 6, 5, 4.2, -8, -7, -6, -5, -4.2]) {
          const x = ax + dx * owed + dz * off * side,
            z = az + dz * owed - dx * off * side;
          if (ctx.collision.resolve({ x, z }, 1.3) || ctx.place.sound?.wet?.(x, z)) continue;
          if (away.some((it) => Math.hypot(x - it.x, z - it.z) < it.r)) continue;
          if (Math.abs(ctx.heightAt(x, z) - ctx.heightAt(ax + dx * owed, az + dz * owed)) > 1.6) continue;
          if (
            out.some((p) => Math.hypot(p.x - x, p.z - z) < EVERY * 0.7) ||
            lanes.some((lane) => lane.some((p, k) => near(p, lane[k + 1] ?? p, x, z) < 3.4))
          )
            continue;
          out.push({ x, z });
          side = -side;
          break;
        }
      }
      owed -= l;
    }
    return out;
  }

  const poles = spots().map(({ x, z }, i) => ({
    x,
    z,
    y: ctx.heightAt(x, z) + TALL,
    whole: true,
    kind: 'gourd',
    turn: i * 1.7,
    paid: false,
  }));
  const instanced = (geometry, material, count) => {
    const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, count));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    Object.assign(mesh, { castShadow: true, receiveShadow: true, frustumCulled: false, count });
    mesh.userData.moves = true;
    object.add(mesh);
    return mesh;
  };
  const poleMesh = instanced(new THREE.CylinderGeometry(0.045, 0.07, TALL + 0.3, 9).translate(0, TALL / 2 - 0.15, 0), wood, poles.length);
  const gourdMesh = instanced(
    new THREE.LatheGeometry(
      GOURD.map(([x, y]) => new THREE.Vector2(x, y)),
      20,
    ),
    rind,
    poles.length,
  );
  const arrowMesh = instanced(arrowShape(), tools, ARROWS),
    arrows = Array.from({ length: ARROWS }, () => ({
      left: 0,
      flying: false,
      p: new THREE.Vector3(),
      v: new THREE.Vector3(),
      mark: null,
      t: 0,
    }));
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    one = new THREE.Vector3(1, 1, 1),
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    dir = new THREE.Vector3(),
    hand = new THREE.Vector3(),
    aim = new THREE.Vector3();

  function showGourd(i) {
    const { x, y, z, whole, turn } = poles[i];
    gourdMesh.setMatrixAt(i, whole ? m.compose(a.set(x, y, z), q.setFromAxisAngle(b.set(0, 1, 0), turn), one) : HIDDEN);
    gourdMesh.instanceMatrix.needsUpdate = true;
  }
  poles.forEach(({ x, y, z }, i) => {
    poleMesh.setMatrixAt(i, m.makeTranslation(x, y - TALL, z));
    showGourd(i);
  });
  for (let i = 0; i < ARROWS; i++) arrowMesh.setMatrixAt(i, HIDDEN);

  const model = createBowModel(tools),
    bow = model.object;
  bow.visible = false;
  object.add(bow);
  let pull = 0,
    target = null,
    next = 0,
    hits = 0,
    lit = false,
    warned = 0;

  /** What stands closest to the middle of the picture. */
  function look() {
    camera.getWorldDirection(dir);
    let best = null,
      least = 1;
    const judge = (it, lift, help) => {
      a.set(it.x, it.y + lift, it.z).sub(camera.position);
      const d = a.length();
      if (!it.whole || d > FAR || d < 2) return;
      const off = Math.acos(Math.min(1, a.dot(dir) / d)) / help;
      if (off < least) {
        least = off;
        best = { it, lift, d };
      }
    };
    for (const it of poles) judge(it, 0.2, HELP.gourd);
    for (const it of breakables.pots) judge({ ...it, pot: it }, 0.22, HELP.pot);
    return best;
  }
  /** Where the arrow goes: into the target, or to the point of the ground the middle of the picture shows. */
  function pointAt() {
    if (target) return aim.set(target.it.x, target.it.y + target.lift, target.it.z);
    aim.copy(camera.position);
    for (let d = 3; d < FAR; d += 1) {
      aim.copy(camera.position).addScaledVector(dir, d);
      if (aim.y < ctx.heightAt(aim.x, aim.z)) break;
    }
    return aim;
  }
  function crowded(from, to) {
    const dx = to.x - from.x,
      dz = to.z - from.z,
      l = Math.hypot(dx, dz);
    return (ctx.modules.people?.people ?? []).some((p) => {
      if (p.hidden || p.hero) return false;
      const k = ((p.x - from.x) * dx + (p.z - from.z) * dz) / (l * l),
        at = k * l;
      if (at < 0.4 || k > 1.05 || Math.hypot(from.x + dx * k - p.x, from.z + dz * k - p.z) > 0.75) return false;
      return from.y + (to.y - from.y) * k < p.y + 2.2;
    });
  }
  function shoot() {
    const to = pointAt();
    if (crowded(hand, to)) {
      if (warned <= 0) {
        warned = 3;
        hear.people();
      }
      return;
    }
    const i = next++ % ARROWS,
      it = arrows[i],
      seconds = hand.distanceTo(to) / SPEED;
    it.p.copy(hand);
    it.v.copy(to).sub(hand).divideScalar(seconds);
    it.v.y += FALL * seconds * 0.5;
    Object.assign(it, { left: STAYS, flying: true, mark: target?.it ?? null, t: seconds });
    ctx.explore.tools.sound('snap', { at: hand, level: 1.6, rate: 1.5 });
    ctx.explore.tools.sound('rush', { at: hand, level: 0.5, rate: 2.2 });
  }
  function strike(mark, v) {
    const heading = Math.atan2(v.x, v.z);
    if (mark.pot) {
      if (mark.pot.whole) breakables.smash(mark.pot, 5, heading);
      return;
    }
    if (!mark.whole) return;
    mark.whole = false;
    showGourd(poles.indexOf(mark));
    breakables.burst({ x: mark.x, y: mark.y, z: mark.z }, 4, heading);
    hits++;
    hear.hit(mark, !mark.paid);
    mark.paid = true;
  }

  function fly(dt) {
    arrows.forEach((it, i) => {
      if (it.left <= 0) return;
      if (it.flying) {
        const steps = Math.max(1, Math.ceil((it.v.length() * dt) / 0.6)),
          step = dt / steps;
        for (let k = 0; k < steps && it.flying; k++) {
          it.v.y -= FALL * step;
          it.p.addScaledVector(it.v, step);
          it.t -= step;
          const ground = ctx.heightAt(it.p.x, it.p.z);
          if (it.mark && it.t <= 0.004) {
            strike(it.mark, it.v);
            it.left = it.mark.pot ? STAYS : 0;
            it.flying = false;
          } else if (
            it.p.y < ground + 0.02 ||
            (it.p.y < ground + WALL && it.t > 0.02 && ctx.collision.resolveOnFoot({ x: it.p.x, z: it.p.z }, 0.04))
          ) {
            it.flying = false;
            ctx.explore.tools.sound('wood', { at: it.p, level: 0.9, rate: 1.3 });
          }
        }
        it.left = it.flying && it.p.distanceTo(camera.position) > 160 ? 0 : it.left;
      } else it.left -= dt;
      if (it.left > 0) m.compose(it.p, q.setFromUnitVectors(AHEAD, a.copy(it.v).normalize()), one);
      arrowMesh.setMatrixAt(i, it.left > 0 ? m : HIDDEN);
      arrowMesh.instanceMatrix.needsUpdate = true;
    });
  }

  /** In your own hands seen through your eyes, or in front of whoever you see from behind. */
  function hold() {
    const { player } = ctx,
      own = player.onFoot ? !ctx.explore.seenBehind : ctx.rig?.view === 'saddle';
    camera.getWorldDirection(dir);
    if (own) hand.set(0.2, -0.2, -1.1).applyQuaternion(camera.quaternion).add(camera.position);
    else {
      const { x, y, z } = player.position,
        flat = Math.hypot(dir.x, dir.z) || 1;
      const [fx, fz] = [dir.x / flat, dir.z / flat],
        up = player.onFoot ? 1.42 : 2.72,
        out = player.onFoot ? 0.55 : 0.75;
      hand.set(x + fx * out - fz * 0.1, y + up, z + fz * out + fx * 0.1);
    }
    bow.position.copy(hand);
    bow.lookAt(pointAt());
    bow.rotateZ(own ? -0.28 : -0.12);
    model.draw(pull);
  }

  ctx.collision.add(poles.map(({ x, z }) => ({ type: 'circle', x, z, r: 0.12 })));

  return {
    object,
    poles,
    get hits() {
      return hits;
    },
    get pull() {
      return pull;
    },
    get onTarget() {
      return !!target;
    },
    get left() {
      return poles.filter((p) => p.whole).length;
    },
    nearest: () =>
      poles.reduce(
        (best, p) =>
          p.whole &&
          (!best ||
            Math.hypot(p.x - ctx.player.position.x, p.z - ctx.player.position.z) <
              Math.hypot(best.x - ctx.player.position.x, best.z - ctx.player.position.z))
            ? p
            : best,
        null,
      ),
    /** Hangs up new gourds. */
    renew() {
      poles.forEach((p, i) => {
        p.whole = true;
        showGourd(i);
      });
    },
    update(dt, able) {
      const light = ctx.local?.light;
      if (light && !lit) {
        lit = true;
        for (const material of [wood, rind, tools]) addStreetLight(material, light);
      }
      const drawing = able && ctx.input.state.draw;
      warned -= dt;
      ctx.input.state.aim = damp(ctx.input.state.aim ?? 0, drawing ? 1 : 0, 9, dt);
      if (drawing) {
        if (!pull) ctx.explore.tools.sound('rope', { at: ctx.player.position, level: 1.4, rate: 1.4 });
        pull = Math.min(1, pull + dt / DRAW);
        target = look();
      } else if (pull) {
        if (able && pull > LEAST) {
          target = look();
          hold();
          shoot();
        }
        pull = 0;
        target = null;
      }
      bow.visible = pull > 0;
      if (pull) hold();
      fly(dt);
    },
  };
}
