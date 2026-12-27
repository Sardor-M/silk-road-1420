import * as THREE from 'three/webgpu';

const ARM = { top: 'shoulder', mid: 'elbow', end: 'hand', rest: ['cuff', 'fingers', 'tips', 'thumb'] };
const LEG = { top: 'thigh', mid: 'shin', end: 'foot', rest: [] };
const UPPER = [
  'spine',
  'chest',
  'neck',
  'head',
  'veil',
  'veil_end',
  ...['L', 'R'].flatMap((s) => [ARM.top, ARM.mid, ARM.end, ...ARM.rest].map((b) => `${b}.${s}`)),
];

/**
 * Bends a body that a movement has already posed. Positions are metres in front of the person: x to their left,
 * y up from the ground, z ahead. Whoever has p.act gets this object there every frame, after the movement.
 */
export function createLimbs({ bones, rest }, mixed) {
  const at = Object.fromEntries(bones.map((name, i) => [name, i])),
    all = bones.map((_, i) => i);
  const upper = UPPER.filter((name) => name in at).map((name) => at[name]),
    LEGS = ['L', 'R'].flatMap((s) => [`thigh.${s}`, `shin.${s}`, `foot.${s}`]).map((name) => at[name]);
  const HEAD = ['neck', 'head', 'veil', 'veil_end'].map((name) => at[name]).filter((i) => i !== undefined);
  const trunk = all.filter((i) => !LEGS.includes(i));
  const v = () => new THREE.Vector3(),
    q = new THREE.Quaternion(),
    old = new THREE.Quaternion(),
    euler = new THREE.Euler();
  const [s, e, w, to, hint, a, b, move] = Array.from({ length: 8 }, v);

  function joint(i, out) {
    const k = i * 7,
      r = rest[i];
    return out
      .set(r[0], r[1], r[2])
      .applyQuaternion(old.set(mixed[k], mixed[k + 1], mixed[k + 2], mixed[k + 3]))
      .add(move.set(mixed[k + 4], mixed[k + 5], mixed[k + 6]));
  }
  function rotate(list, pivot, by) {
    for (const i of list) {
      const k = i * 7;
      old.set(mixed[k], mixed[k + 1], mixed[k + 2], mixed[k + 3]).premultiply(by);
      move
        .set(mixed[k + 4], mixed[k + 5], mixed[k + 6])
        .sub(pivot)
        .applyQuaternion(by)
        .add(pivot);
      mixed[k] = old.x;
      mixed[k + 1] = old.y;
      mixed[k + 2] = old.z;
      mixed[k + 3] = old.w;
      mixed[k + 4] = move.x;
      mixed[k + 5] = move.y;
      mixed[k + 6] = move.z;
    }
  }
  const shift = (list, x, y, z) => {
    for (const i of list) {
      mixed[i * 7 + 4] += x;
      mixed[i * 7 + 5] += y;
      mixed[i * 7 + 6] += z;
    }
  };

  /** Two bones that reach for a point; `bend` says which way the elbow or knee goes. */
  function reach(chain, target, bend, amount) {
    const { top, mid, end, tip } = chain;
    joint(top, s);
    joint(mid, e);
    joint(end, w);
    to.copy(target).sub(w).multiplyScalar(amount).add(w);
    const one = s.distanceTo(e),
      two = e.distanceTo(w);
    a.copy(to).sub(s);
    const far = Math.min(a.length(), (one + two) * 0.995),
      along = (one * one - two * two + far * far) / (2 * far || 1);
    a.normalize();
    to.copy(s).addScaledVector(a, far);
    hint.copy(bend).addScaledVector(a, -bend.dot(a)).normalize();
    b.copy(s)
      .addScaledVector(a, along)
      .addScaledVector(hint, Math.sqrt(Math.max(0, one * one - along * along)));
    rotate([top, mid, end, ...tip], s, q.setFromUnitVectors(e.sub(s).normalize(), a.copy(b).sub(s).normalize()));
    joint(mid, e);
    joint(end, w);
    rotate([mid, end, ...tip], e, q.setFromUnitVectors(w.sub(e).normalize(), a.copy(to).sub(e).normalize()));
  }
  const chainOf = (kind, side) => ({
    top: at[`${kind.top}.${side}`],
    mid: at[`${kind.mid}.${side}`],
    end: at[`${kind.end}.${side}`],
    tip: kind.rest.map((name) => at[`${name}.${side}`]),
  });
  const arms = { L: chainOf(ARM, 'L'), R: chainOf(ARM, 'R') },
    legs = { L: chainOf(LEG, 'L'), R: chainOf(LEG, 'R') };
  const target = v(),
    bend = v(),
    pivot = v(),
    feet = { L: v(), R: v() };
  let who = null;

  return {
    begin(p) {
      who = p;
      for (let k = 0; k < mixed.length; k += 7) {
        const l = 1 / Math.hypot(mixed[k], mixed[k + 1], mixed[k + 2], mixed[k + 3]);
        for (let j = 0; j < 4; j++) mixed[k + j] *= l;
      }
    },
    /** A hand goes to (x, y, z). out: how far the elbow points away from the body. */
    arm(side, x, y, z, { amount = 1, out = 0.6, down = 1, back = 0.35 } = {}) {
      reach(arms[side], target.set(x, y, z), bend.set(side === 'L' ? out : -out, -down, -back), amount);
    },
    leg(side, x, y, z, amount = 1) {
      reach(legs[side], target.set(x, y, z), bend.set(side === 'L' ? 0.12 : -0.12, 0, 1), amount);
    },
    foot: (side) => joint(legs[side].end, feet[side]).clone(),
    /** Bends everything above the hips: forward, sideways to the left, and turned to the left. */
    bend(forward, left = 0, turned = 0) {
      joint(at.spine, pivot);
      rotate(upper, pivot, q.setFromEuler(euler.set(forward, turned, -left, 'YXZ')));
    },
    /** Turns the head: to the left, and up. */
    look(left, high) {
      joint(at.neck, pivot);
      rotate(HEAD, pivot, q.setFromEuler(euler.set(-high, left, 0, 'YXZ')));
    },
    /** The hips go down or aside while the feet stay. */
    sink(down, x = 0, z = 0) {
      joint(legs.L.end, feet.L);
      joint(legs.R.end, feet.R);
      shift(trunk, x, -down, z);
      shift(LEGS, x, -down, z);
      for (const side of ['L', 'R']) reach(legs[side], target.copy(feet[side]), bend.set(0, 0, 1), 1);
    },
    /** The whole body turns stiffly about a point at this height: forward, and sideways to the left. */
    tilt(forward, left = 0, high = 0) {
      rotate(all, pivot.set(0, high, 0), q.setFromEuler(euler.set(forward, 0, -left)));
    },
    shift(x, y, z) {
      shift(all, x, y, z);
    },
    /** A joint in the world. */
    where(name, out = v()) {
      joint(at[name], out);
      const x = out.x * who.width,
        z = out.z * who.width,
        sin = Math.sin(who.heading),
        cos = Math.cos(who.heading);
      return out.set(who.x + x * cos + z * sin, who.y + out.y * who.height, who.z + z * cos - x * sin);
    },
    /** A point of the world as this person sees it, for arm() and leg(). */
    local(p, out = v()) {
      const dx = p.x - who.x,
        dz = p.z - who.z,
        sin = Math.sin(who.heading),
        cos = Math.cos(who.heading);
      return out.set((dx * cos - dz * sin) / who.width, (p.y - who.y) / who.height, (dz * cos + dx * sin) / who.width);
    },
  };
}
