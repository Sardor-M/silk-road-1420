import { clamp, damp } from './motion.js';

const REACH = 13; // further out nobody can tell where somebody looks
const BLINK = 0.17;

export function giveFace(p, r) {
  p.gaze = { at: null, yaw: 0, pitch: 0, toYaw: 0, toPitch: 0, driftYaw: 0, driftPitch: 0, next: r() * 2 };
  const resting = r.range(0.2, 0.55) + (p.child ? 0.25 : 0);
  p.face = { blink: 0, jaw: 0, smile: 0, brow: 0, purse: 0, nextBlink: r() * 4, since: 1, resting };
  p.warmth = 0;
  p.voice = 0;
}

/** Eyes jump rather than glide, and rest a moment wherever they land. */
function moveEyes(p, dt, r) {
  const { gaze } = p;
  gaze.next -= dt;
  if (gaze.next < 0) {
    const wide = gaze.at ? 0.035 : 0.3;
    gaze.next = gaze.at ? r.range(0.3, 1.4) : r.range(0.6, 2.8);
    gaze.driftYaw = r.range(-wide, wide);
    gaze.driftPitch = r.range(-wide, wide) * (gaze.at ? 1 : 0.45) - (gaze.at ? 0 : 0.05);
    if (Math.abs(gaze.driftYaw) > 0.2 && r.chance(0.5)) p.face.nextBlink = 0;
  }
  const yaw = (gaze.at ? gaze.toYaw : 0) + gaze.driftYaw,
    pitch = (gaze.at ? gaze.toPitch : 0) + gaze.driftPitch;
  gaze.yaw = damp(gaze.yaw, clamp(yaw, -0.45, 0.45), 26, dt);
  gaze.pitch = damp(gaze.pitch, clamp(pitch, -0.42, 0.48), 26, dt);
}

function blink(face, dt, r) {
  face.nextBlink -= dt;
  face.since += dt;
  if (face.nextBlink < 0) {
    face.since = 0;
    face.nextBlink = r.chance(0.15) ? 0.32 : r.range(1.8, 6.5);
  }
  const x = face.since / BLINK;
  // lids fall faster than they rise
  face.blink = x < 0.35 ? x / 0.35 : Math.max(0, 1 - (x - 0.35) / 0.65);
}

/** Speech without sound: syllables inside phrases, with a breath between them. */
function speak(p, dt, t) {
  const { face } = p,
    own = p.seed * 50;
  p.voice = damp(p.voice, p.speaking ? 1 : 0, 6, dt);
  const phrase = clamp(1.6 * Math.sin(t * 1.3 + own) + 1.1 * Math.sin(t * 0.47 + own * 2) + 0.9, 0, 1);
  const beat = Math.abs(Math.sin(t * 9.5 + own + 1.4 * Math.sin(t * 3.1))) * (0.65 + 0.35 * Math.sin(t * 5.3 + own));
  const open = p.voice * phrase * beat,
    laughing = p.clipName === 'laugh' ? 0.35 + 0.12 * Math.sin(t * 13) : 0;
  face.jaw = damp(face.jaw, Math.max(open * 0.62, laughing), 24, dt);
  face.purse = damp(face.purse, p.voice * phrase * Math.max(0, Math.sin(t * 6.1 + own)) * 0.8, 14, dt);
  const accent = p.voice * phrase * Math.max(0, Math.sin(t * 1.9 + own) - 0.45) * 1.3;
  const warm = p.clipName === 'laugh' ? 1 : p.warmth;
  face.brow = damp(face.brow, 0.14 + accent + warm * 0.35, 7, dt);
  face.smile = damp(face.smile, clamp(face.resting + warm - 0.25 * p.voice, -0.2, 1), 5, dt);
}

export function liveFaces(people, dt, t, r) {
  for (const p of people) {
    if (p.distance > REACH) continue;
    moveEyes(p, dt, r);
    blink(p.face, dt, r);
    speak(p, dt, t);
  }
}
