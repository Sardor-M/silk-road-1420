import * as THREE from 'three/webgpu';
import { X, clamp, smooth } from './math.js';

const BETWEEN_LEGS = 1.21; // metres from hip to shoulder
const KNEE_PAD = 0.076,
  FOLDED_FOOT = 0.08;
const STEPS = 24;
const rest = new THREE.Vector3(),
  bend = new THREE.Quaternion();

function lookUp(table, k) {
  const s = clamp(k, 0, 1) * STEPS,
    n = Math.min(STEPS - 1, Math.floor(s));
  return table[n] + (table[n + 1] - table[n]) * (s - n);
}

/**
 * Lying down and standing up again. A camel drops onto its front knees first and gets up hind legs first, so both
 * ways run through the same poses. The legs only fold; how far the trunk comes down follows from what touches the ground.
 */
export class Kneel {
  /** depth: how far the trunk comes down in all */
  constructor(walker, depth) {
    this.walker = walker;
    this.depth = depth;
    this.standing = null;
  }

  /** Remembers how the legs stand, and works out the height of the trunk for every stage of the fold. */
  begin() {
    const { sk, legs } = this.walker;
    this.standing = legs.map((leg) => leg.names.map((name) => sk.bones[name].quaternion.clone()));
    this.hips = legs.map((leg) => sk.bones[leg.names[0]].position.clone());
    this.base = sk.bones.spine.position.clone();
    this.baseTurn = sk.bones.spine.quaternion.clone();
    // legs fold toward the ground, so the trunk has to be down there first
    sk.bones.spine.position.copy(sk.local.spine).y -= this.depth;
    sk.bones.spine.quaternion.identity();
    sk.solve('root', 'spine', 'pelvis', 'chest', 'saddle');
    legs.forEach((leg) => leg.fold());
    this.folded = legs.map((leg) => leg.names.map((name) => sk.bones[name].quaternion.clone()));
    this.drops = [true, false].map((front) => this.measure(front));
  }

  /** For one pair of legs: how far below its standing height the trunk is, at each of STEPS stages. */
  measure(front) {
    const { sk, legs } = this.walker,
      i = legs.findIndex((leg) => leg.front === front);
    const leg = legs[i],
      [, , knee, foot] = leg.names,
      out = [];
    for (let s = 0; s <= STEPS; s++) {
      this.blend(i, s / STEPS);
      sk.solve(...leg.names);
      const under = leg.ankle + (FOLDED_FOOT - leg.ankle) * (s / STEPS);
      out.push(Math.min(sk.at[knee].y - KNEE_PAD, sk.at[foot].y - under));
    }
    const start = out[0];
    return out.map((v) => Math.max(0, v - start));
  }

  blend(i, k) {
    const { sk, legs } = this.walker,
      leg = legs[i];
    leg.names.forEach((name, j) => sk.bones[name].quaternion.slerpQuaternions(this.standing[i][j], this.folded[i][j], k));
    sk.bones[leg.names[0]].position.copy(this.hips[i]).lerp(sk.local[leg.names[0]], k);
  }

  /** lie: 0 standing, 1 lying. */
  pose(lie) {
    if (!this.standing) this.begin();
    const { sk, legs, motion } = this.walker,
      spine = sk.bones.spine;
    const fold = { front: smooth(0, 0.68, lie), hind: smooth(0.34, 1, lie) };
    const front = lookUp(this.drops[0], fold.front),
      hind = lookUp(this.drops[1], fold.hind);
    const tip = Math.atan2(front - hind, BETWEEN_LEGS);
    rest.copy(this.base);
    rest.y -= (front + hind) / 2;
    spine.position.copy(rest);
    spine.quaternion.copy(this.baseTurn).multiply(bend.setFromAxisAngle(X, tip));
    motion.y = 0;
    motion.pitch = tip;
    sk.solve('root', 'spine', 'pelvis', 'chest', 'saddle');
    legs.forEach((leg, i) => {
      this.blend(i, leg.front ? fold.front : fold.hind);
      sk.solve(...leg.names);
    });
  }

  end() {
    this.standing = null;
  }
}
