import * as THREE from 'three/webgpu';
import { lathe, sheet } from '../../../world/bazaar/kit/shapes.js';
import * as P from '../../../world/bazaar/goods/pieces.js';
import { capital } from '../../../explore/words.js';
import { getLanguage } from '../../../ui/text.js';
import { inYard } from '../layout.js';
import { loose } from './site.js';
import { STALLS } from './stalls.js';

const NEAR = 15;
const GRAVITY = 9.8;
const R = 0.135;
/** Where each melon ends, in the axes of the stall, when it leaves, and how far it swings to the side on the way. */
const RUNS = [
  { from: -1.5, to: [-2.1, 5.3], late: 0, swing: 0.3 },
  { from: -0.9, to: [-0.7, 6.6], late: 0.25, swing: -0.4 },
  { from: -1.2, to: [-1.5, 4.0], late: 0.5, swing: 0.2, splits: true },
  { from: 0.5, to: [1.2, 5.8], late: 0.7, swing: 0.35 },
  { from: 1.1, to: [2.4, 4.6], late: 0.95, swing: -0.25 },
  { from: 0.8, to: [0.5, 3.4], late: 1.2, swing: 0.15 },
];
const EDGE = 1.35,
  TOP = 0.42,
  ROLLING = 3.4;
export const LINES = [
  { en: 'My melons! Stop them, they are not paid for!', uz: 'Qovunlarim! Toʻxtating, hali puli toʻlanmagan!' },
  {
    en: 'Well. The broken one is the sample. Taste it, everybody.',
    uz: 'Mayli. Yorilgani namuna boʻladi. Tatib koʻring, odamlar.',
  },
];
const SELLER = { en: 'the melon seller', uz: 'qovun sotuvchi' };

const whole = (k) => P.melon(k, 0, -R, 0, { r: R, long: 1.3 });
/** One half, cut side up: rind outside, pale flesh, and the hollow with the seeds. */
function half(k) {
  k.solid(
    lathe(
      [
        [0, -R],
        [R * 0.6, -R * 0.8],
        [R * 0.95, -R * 0.3],
        [R, 0],
      ],
      18,
    ),
    { layer: 'melon', tint: 0xf8f0c0 },
    0,
    R,
    0,
    0,
    [1, 1, 1.3],
  );
  k.solid(
    sheet(
      (u, v) => {
        const a = -u * Math.PI * 2,
          q = R * (1 - v);
        return [Math.cos(a) * q, R - (q < R * 0.45 ? 0.045 * (1 - (q / (R * 0.45)) ** 2) : 0), Math.sin(a) * q * 1.3];
      },
      18,
      8,
      0.3,
      0.1,
    ),
    { layer: 'clay', tint: 0xf6e6b4, rough: 0.35 },
  );
}

/** Distance covered, 0..1, by something that rolls out: quick at first, then slower until it stops. */
const covered = (t) => 1 - (1 - Math.min(1, t / ROLLING)) ** 2;
/** Height above the ground after leaving the edge of the pile: a fall and two small hops. */
function hop(t) {
  let v = 0,
    y = TOP;
  for (let bounce = 0, left = t; bounce < 4; bounce++) {
    const land = (v + Math.sqrt(v * v + 2 * GRAVITY * y)) / GRAVITY;
    if (left < land) return y + v * left - (GRAVITY * left * left) / 2;
    left -= land;
    v = (GRAVITY * land - v) * 0.36;
    y = 0;
  }
  return 0;
}

/** The pile at the melon stall gives way when the visitor comes by, and the fruit rolls out over the square. */
export function createSpill(ctx, material, heightAt) {
  const object = new THREE.Group(),
    axis = new THREE.Vector3(),
    lying = new THREE.Quaternion();
  const mesh = (build, seed) => {
    const m = new THREE.Mesh(loose(build, seed), material);
    m.castShadow = m.receiveShadow = true;
    object.add(m);
    return m;
  };
  const stall = STALLS.melons;
  const melons = RUNS.map(({ from, to, splits, ...run }, i) => {
    const a = inYard(stall, from, EDGE),
      b = inYard(stall, ...to),
      long = Math.hypot(b.x - a.x, b.z - a.z),
      way = Math.atan2(b.x - a.x, b.z - a.z);
    const melon = { ...run, a, b, long, way, body: mesh(whole, `melon${i}`), halves: [] };
    if (splits) melon.halves = [0, 1].map((n) => mesh(half, `half${n}`));
    return melon;
  });

  let clock = -1,
    said = 0;
  function place(melon, t) {
    const { a, b, long, way, swing, body, halves } = melon,
      share = covered(t),
      aside = Math.sin(share * Math.PI) * swing,
      x = a.x + (b.x - a.x) * share + Math.cos(way) * aside,
      z = a.z + (b.z - a.z) * share - Math.sin(way) * aside,
      y = heightAt(x, z) + (t > 0 ? hop(t) : TOP) + R;
    const broken = halves.length > 0 && share > 0.55;
    body.visible = !broken;
    body.position.set(x, y, z);
    axis.set(Math.cos(way), 0, -Math.sin(way));
    lying.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, way + Math.PI / 2);
    body.quaternion.setFromAxisAngle(axis, (share * long) / R).multiply(lying);
    halves.forEach((h, n) => {
      const s = n ? 1 : -1,
        apart = 0.1 + 0.12 * Math.min(1, Math.max(0, share - 0.55) / 0.3);
      h.visible = broken;
      h.position.set(x + Math.cos(way) * s * apart, heightAt(x, z) + 0.004, z - Math.sin(way) * s * apart);
      h.rotation.set(0.12 * s, way + s * 0.5, 0.2 * s);
    });
  }
  function speak(n) {
    const line = LINES[n],
      { events, explore } = ctx,
      mouth = inYard(stall, -2.75, 0.7);
    events.emit('voice', { at: { ...mouth, y: 1.6 }, voice: 'man', text: line, heat: 1 - n });
    if (explore?.mode === 'busy') return;
    events.emit('caption', { title: capital(SELLER[getLanguage()]), text: line[getLanguage()] });
  }
  for (const m of melons) place(m, 0);

  return {
    object,
    update(dt) {
      if (clock < 0) {
        const { x, z } = ctx.player.position;
        if (ctx.paused || Math.hypot(x - stall.x, z - stall.z) > NEAR) return;
        clock = 0;
      }
      if (clock > 12) return;
      const before = clock;
      clock += dt;
      if (clock < 12) for (const m of melons) place(m, clock - m.late);
      for (const m of melons) {
        const down = m.late + Math.sqrt((2 * TOP) / GRAVITY);
        if (before < down && clock >= down) ctx.events.emit('sound at', { name: 'knock', at: m.body.position, level: 0.6, rate: 0.7 });
      }
      if (said === 0 && clock > 0.9) speak(said++);
      if (said === 1 && clock > 6) speak(said++);
      if (before < 10.5 && clock >= 10.5 && ctx.explore?.mode !== 'busy') ctx.events.emit('caption', null);
    },
  };
}
