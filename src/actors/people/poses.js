import { poseWidth } from './body.js';
import { dataTexture } from './library.js';
import { createLimbs } from './limbs.js';

const FADE = 0.45,
  JUMP = 1,
  EYES = { y: 1.603, z: 0.0835 };

/** The movement of somebody whose steps another module mixes, see p.gait. */
const GAIT = { seconds: 1, stride: 0 };

const onward = (phase, by) => (((phase + by) % 1) + 1) % 1;

/**
 * Keeps one pose per person. Movements are mixed here, once per person and frame, and written
 * as dual quaternions into a small texture: this frame in the first half, the last frame in the second.
 */
export function createPoses(library, people) {
  const { motion, clips, rest } = library,
    bones = library.bones.length;
  const width = poseWidth(bones),
    stride = width * 4;
  const data = new Float32Array(stride * people * 2);
  const texture = dataTexture(data, width, people * 2);
  const HEAD = library.bones.indexOf('head'),
    NECK = library.bones.indexOf('neck');
  const mixed = new Float32Array(bones * 7),
    limbs = createLimbs(library, mixed);

  /** Adds weight * (clip at phase) to `mixed`. */
  function gather(clip, phase, weight) {
    const x = phase * clip.frames,
      i = Math.floor(x),
      f = x - i,
      n = clip.frames;
    const a = (clip.first + (i % n)) * bones * 7,
      b = (clip.first + ((i + 1) % n)) * bones * 7;
    for (let k = 0; k < bones * 7; k += 7) {
      let dot = 0,
        side = 0;
      for (let j = 0; j < 4; j++) {
        dot += motion[a + k + j] * motion[b + k + j];
        side += motion[a + k + j] * mixed[k + j];
      }
      const s = side < 0 ? -weight : weight,
        wa = (1 - f) * s,
        wb = (dot < 0 ? -f : f) * s;
      for (let j = 0; j < 4; j++) mixed[k + j] += motion[a + k + j] * wa + motion[b + k + j] * wb;
      const ta = (1 - f) * weight,
        tb = f * weight;
      for (let j = 4; j < 7; j++) mixed[k + j] += motion[a + k + j] * ta + motion[b + k + j] * tb;
    }
  }

  /** p.gait: { parts: { clip: weight }, phase, clock }, several movements at once that share their steps. */
  function gatherGait({ parts, phase, clock }, weight) {
    for (const [name, share] of Object.entries(parts)) {
      const clip = clips[name];
      if (share > 0.002) gather(clip, clip.stride ? onward(phase, 0) : onward(clock / clip.seconds, 0), weight * share);
    }
  }
  const take = (p, clip, phase, weight) => (clip === GAIT ? gatherGait(p.gait, weight) : gather(clip, phase, weight));

  /** Turns a head or neck toward (yaw, pitch), measured from straight ahead, by `amount`. */
  function aim(bone, yaw, pitch, amount) {
    const k = bone * 7,
      r = rest[bone],
      m = mixed;
    const cy = Math.cos(yaw / 2),
      sy = Math.sin(yaw / 2),
      cp = Math.cos(pitch / 2),
      sp = Math.sin(pitch / 2);
    const qx = cy * sp,
      qy = sy * cp,
      qz = -sy * sp,
      qw = cy * cp;
    // where the joint is now
    const jx = m[k],
      jy = m[k + 1],
      jz = m[k + 2],
      jw = m[k + 3];
    const at = turn(jx, jy, jz, jw, r[0], r[1], r[2]);
    const px = at[0] + m[k + 4],
      py = at[1] + m[k + 5],
      pz = at[2] + m[k + 6];
    const same = Math.sign(qx * jx + qy * jy + qz * jz + qw * jw) || 1;
    const mixTo = (from, to) => from + (to * same - from) * amount;
    const x = mixTo(jx, qx),
      y = mixTo(jy, qy),
      z = mixTo(jz, qz),
      w = mixTo(jw, qw),
      l = 1 / Math.hypot(x, y, z, w);
    m.set([x * l, y * l, z * l, w * l], k);
    const to = turn(x * l, y * l, z * l, w * l, r[0], r[1], r[2]);
    m[k + 4] = px - to[0];
    m[k + 5] = py - to[1];
    m[k + 6] = pz - to[2];
  }

  const out = [0, 0, 0];
  /** (a, b, c) turned by a quaternion; the result is overwritten by the next call. */
  function turn(x, y, z, w, a, b, c) {
    const tx = 2 * (y * c - z * b),
      ty = 2 * (z * a - x * c),
      tz = 2 * (x * b - y * a);
    out[0] = a + w * tx + y * tz - z * ty;
    out[1] = b + w * ty + z * tx - x * tz;
    out[2] = c + w * tz + x * ty - y * tx;
    return out;
  }

  /** Starts another movement; the old one fades out underneath it. */
  function play(p, name, phase = Math.random()) {
    const next = name === 'gait' ? GAIT : clips[name];
    if (p.clip === next) return;
    Object.assign(p, { before: p.clip ?? null, beforePhase: p.phase, beforeRate: p.rate, clip: next, clipName: name, phase });
    p.fade = p.before ? 0 : 1;
  }

  /** p.travelled is set for walkers: their steps follow the ground covered, so feet never slide. */
  function advance(p, dt) {
    const { clip } = p;
    p.rate = clip === GAIT ? 0 : clip.stride ? p.travelled / dt / (clip.stride * p.height) : p.tempo / clip.seconds;
    if (dt > 0) p.phase = onward(p.phase, p.rate * dt);
    else p.rate = 0;
    if (p.fade === 1) return;
    p.fade = Math.min(1, p.fade + dt / FADE);
    p.beforePhase = onward(p.beforePhase, (p.beforeRate || 0) * dt);
  }

  /** Where the eyes are, in the street, and which way they must turn in the head to meet p.gaze.at. */
  function lookOut(p) {
    const k = HEAD * 7,
      [, py, pz] = rest[HEAD],
      m = mixed;
    const l = 1 / Math.hypot(m[k], m[k + 1], m[k + 2], m[k + 3]);
    const x = m[k] * l,
      y = m[k + 1] * l,
      z = m[k + 2] * l,
      w = m[k + 3] * l;
    const at = turn(x, y, z, w, 0, py + (EYES.y - py) * p.head, pz + (EYES.z - pz) * p.head);
    const bx = (at[0] + m[k + 4]) * p.width,
      by = (at[1] + m[k + 5]) * p.height,
      bz = (at[2] + m[k + 6]) * p.width;
    const s = Math.sin(p.heading),
      c = Math.cos(p.heading);
    p.eyes.x = p.x + bx * c + bz * s;
    p.eyes.y = p.y + by;
    p.eyes.z = p.z + bz * c - bx * s;
    if (!p.gaze.at) return;
    const dx = p.gaze.at.x - p.eyes.x,
      dy = p.gaze.at.y - p.eyes.y,
      dz = p.gaze.at.z - p.eyes.z;
    const to = turn(-x, -y, -z, w, dx * c - dz * s, dy, dz * c + dx * s);
    p.gaze.toYaw = Math.max(-0.45, Math.min(0.45, Math.atan2(to[0], to[2])));
    p.gaze.toPitch = Math.max(-0.42, Math.min(0.48, Math.atan2(to[1], Math.hypot(to[0], to[2]))));
  }

  function write(p) {
    mixed.fill(0);
    const k = p.fade * p.fade * (3 - 2 * p.fade);
    if (k < 1) take(p, p.before, p.beforePhase, 1 - k);
    take(p, p.clip, p.phase, k);
    if (p.attention > 0.01) {
      aim(NECK, p.lookYaw * 0.35, p.lookPitch * 0.3, p.attention * 0.8);
      aim(HEAD, p.lookYaw * 0.85, p.lookPitch, p.attention);
    }
    if (p.act) {
      limbs.begin(p);
      p.act(limbs);
    }
    lookOut(p);
    let o = p.id * stride;
    for (let b = 0; b < bones * 7; b += 7, o += 8) {
      let x = mixed[b],
        y = mixed[b + 1],
        z = mixed[b + 2],
        w = mixed[b + 3];
      const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w),
        tx = mixed[b + 4],
        ty = mixed[b + 5],
        tz = mixed[b + 6];
      x *= l;
      y *= l;
      z *= l;
      w *= l;
      data[o] = x;
      data[o + 1] = y;
      data[o + 2] = z;
      data[o + 3] = w;
      data[o + 4] = 0.5 * (tx * w + ty * z - tz * y);
      data[o + 5] = 0.5 * (ty * w + tz * x - tx * z);
      data[o + 6] = 0.5 * (tz * w + tx * y - ty * x);
      data[o + 7] = -0.5 * (tx * x + ty * y + tz * z);
    }
    const { gaze, face } = p;
    data.set(
      [
        p.x,
        p.y,
        p.z,
        p.heading,
        p.width,
        p.height,
        p.head,
        p.seed,
        gaze.yaw,
        gaze.pitch,
        face.blink,
        face.jaw,
        face.smile,
        face.brow,
        face.purse,
        0,
      ],
      o,
    );
    // somebody who was set down elsewhere must not leave a streak behind
    const was = o + stride * people;
    if (Math.abs(p.x - data[was]) + Math.abs(p.z - data[was + 2]) > JUMP) {
      data.copyWithin(p.id * stride + stride * people, p.id * stride, (p.id + 1) * stride);
    }
  }

  return {
    texture,
    play,
    advance,
    write,
    /** Call before writing: today's poses become yesterday's. */
    remember() {
      data.copyWithin(stride * people, 0, stride * people);
    },
    commit() {
      texture.needsUpdate = true;
    },
  };
}
