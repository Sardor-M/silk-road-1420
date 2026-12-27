import { clamp01, random, smoothstep } from '../../../../world/landscape/noise.js';
import { LAYOUT } from '../../layout.js';
import { WIND } from '../air.js';
import { onRoad } from '../plan.js';
import { createHoofDust } from './hoofDust.js';
import { createHerdShade } from './herdShade.js';
import { saigaHerd } from './saigaHerd.js';

const COUNT = 52,
  PASTURE = { x: -86, z: -122 };
/** They run before the dust, from the right of the road to the left, close before whoever comes along it. */
const BOLT = { from: { x: 166, z: -389 }, to: { x: -190, z: -202 }, along: 238, speed: 14.5 };
/** For somebody in the air the herd starts this much earlier, and this many metres further on its way. */
const SOONER = { along: 70, way: 115 };
const WAY = Math.atan2(BOLT.to.x - BOLT.from.x, BOLT.to.z - BOLT.from.z);
const CLOSE = 44;

/** How near and how low somebody on the carpet must come for the herd to run along. */
const RACE = { near: 135, below: 60, lost: 260, slowest: 9, fastest: 26, lead: 12, perMetreUp: 3.3, beside: 9 };
/** Metres from the first of the herd to the last. */
const LONG = 46;
/** Metres from the visitor to the storm at which a herd that runs before a carpet breaks away to the side. */
const BREAKS = 330;

const OBSTACLES = [
  { ...LAYOUT.camp, r: 19 },
  { ...LAYOUT.cistern, r: 17 },
  { ...LAYOUT.windbreak, r: 14 },
];

/**
 * Saiga antelopes: they graze to the south, run from people, and later bolt across the road out of the coming storm.
 * Before somebody in the air they run along, as fast as they can.
 */
export function createSaiga(ctx, { heightAt, front, air, drift, storm, visitor }) {
  const r = random(77),
    herd = saigaHerd(COUNT, front, air),
    shade = createHerdShade(ctx, COUNT, air),
    dust = createHoofDust(ctx, drift, air);
  const beasts = Array.from({ length: COUNT }, (_, i) => ({
    x: 0,
    z: 0,
    heading: 0,
    stride: r() * 6,
    size: r.range(0.85, 1.12),
    lag: r.range(0, 1.3),
    hornless: r() < 0.6 ? 1 : 0,
    head: 1,
    pace: 0,
    roll: 0,
    // place in the herd, across and along its way
    ...place(i),
  }));
  /** A drop: a few in front, most of them in the middle, some that trail behind. */
  function place(i) {
    const k = (i + r()) / COUNT,
      wide = 13 * Math.sin(Math.PI * Math.min(1, k * 0.86 + 0.1)) ** 0.8;
    return { behind: k ** 1.15 * LONG, across: r.range(-1, 1) * wide };
  }
  let mode = 'graze',
    clock = 0,
    drum = 0,
    chased = WAY,
    tired = false;
  const middle = { x: 0, z: 0 };
  let side = 1;

  function begin(next) {
    mode = next;
    clock = 0;
    for (const b of beasts) {
      if (next === 'graze')
        Object.assign(b, {
          x: PASTURE.x + r.range(-1, 1) * r.range(6, 30),
          z: PASTURE.z + r.range(-1, 1) * r.range(5, 22),
          heading: r() * 6.3,
        });
      if (next !== 'bolt') continue;
      const s = Math.sin(WAY),
        c = Math.cos(WAY),
        behind = b.behind - (visitor.flying ? SOONER.way : 0);
      b.x = BOLT.from.x + c * b.across - s * behind;
      b.z = BOLT.from.z - s * b.across - c * behind;
      b.heading = WAY;
    }
  }
  begin('graze');

  function choose() {
    const p = visitor.position,
      { along } = onRoad(p.x, p.z);
    if (visitor.flying && mode !== 'gone' && race(p)) return;
    if (mode === 'race') {
      tired = true;
      begin('flee');
    }
    const start = BOLT.along - (visitor.flying ? SOONER.along : 0);
    if (along < start - 60 && (mode === 'gone' || mode === 'bolt')) {
      tired = false;
      begin('graze');
    }
    if (mode === 'graze' && beasts.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < CLOSE)) begin('flee');
    if (!tired && mode !== 'bolt' && mode !== 'gone' && along > start) begin(along > start + 90 ? 'gone' : 'bolt');
    if ((mode === 'flee' || mode === 'bolt') && clock > 27) begin('gone');
  }

  /** Whether the herd is running with somebody in the air. */
  function race(p) {
    middle.x = beasts.reduce((sum, b) => sum + b.x, 0) / COUNT;
    middle.z = beasts.reduce((sum, b) => sum + b.z, 0) / COUNT;
    const away = Math.hypot(middle.x - p.x, middle.z - p.z),
      racing = mode === 'race';
    if (!racing && away < RACE.near && p.y - heightAt(p.x, p.z) < RACE.below && visitor.velocity.length() > 5) {
      const { x, y } = visitor.velocity;
      side = (middle.x - p.x) * y - (middle.z - p.z) * x < 0 ? -1 : 1;
      begin('race');
    }
    if (racing && away > RACE.lost) return false;
    if (mode !== 'race') return false;
    // they go where the carpet goes, but never into the storm
    const { x, y } = visitor.velocity,
      into = -(x * WIND.x + y * WIND.y) / Math.max(1, Math.hypot(x, y));
    chased = into > 0.3 && storm.distance < BREAKS ? WAY : Math.atan2(x, y);
    return true;
  }

  /** Turns away from what stands in the way of somebody running, -1..1. */
  function swerve({ x, z, heading }) {
    let turn = 0;
    for (const o of OBSTACLES) {
      const dx = o.x - x,
        dz = o.z - z,
        across = dx * Math.cos(heading) - dz * Math.sin(heading),
        ahead = dx * Math.sin(heading) + dz * Math.cos(heading);
      if (ahead > -o.r && ahead < o.r + 30 && Math.abs(across) < o.r) turn += (across > 0 ? -1 : 1) * (1 - Math.abs(across) / o.r / 2);
    }
    return turn;
  }

  /** Turns run through the herd from front to back, as through water. */
  const wave = (b) => 5.5 * Math.sin(clock * 0.75 - b.behind * 0.075);

  function gallop(b, i, dt) {
    // they keep a little ahead of the carpet: faster when it comes up to them, slower when it falls behind
    const { position: p, velocity } = visitor,
      ahead = (middle.x - p.x) * Math.sin(chased) + (middle.z - p.z) * Math.cos(chased),
      // the higher it flies, the further ahead, or its front edge would hide them
      up = Math.max(0, p.y - heightAt(p.x, p.z)),
      lead = RACE.lead + RACE.perMetreUp * up,
      wanted = velocity.length() + Math.max(-7, Math.min(11, (lead - ahead) * 0.3)),
      pace = Math.min(RACE.fastest + up * 0.25, Math.max(RACE.slowest, wanted)),
      // each keeps its place in the drop
      along = (b.x - middle.x) * Math.sin(chased) + (b.z - middle.z) * Math.cos(chased),
      catching = Math.max(-0.16, Math.min(0.16, (LONG * 0.47 - b.behind - along) * 0.02)),
      speed = pace * (1 + catching) * smoothstep(0, 1.4, clock + 0.4 - b.lag * 0.3) * (0.97 + 0.06 * Math.sin(clock * 0.8 + i * 2.1));
    // the herd closes in on the way of the carpet, a little to the side it came from
    const beside = (middle.x - p.x) * Math.cos(chased) - (middle.z - p.z) * Math.sin(chased),
      closer = Math.max(-0.4, Math.min(0.4, (side * RACE.beside - beside) * 0.012));
    // each keeps its own place abreast, so the herd spreads out and closes again
    const aside = (b.x - middle.x) * Math.cos(chased) - (b.z - middle.z) * Math.sin(chased),
      want =
        chased +
        closer +
        swerve(b) * 0.9 +
        Math.max(-0.3, Math.min(0.3, (b.across + wave(b) - aside) * 0.05)) +
        0.05 * Math.sin(clock * 0.9 + i);
    b.heading += Math.atan2(Math.sin(want - b.heading), Math.cos(want - b.heading)) * Math.min(1, dt * 2.4);
    b.stride += 15 * dt * clamp01(speed / 8);
    return speed;
  }

  function run(b, i, dt, t) {
    const speed = mode === 'bolt' ? BOLT.speed * (0.94 + 0.1 * Math.sin(t * 0.7 + i)) : 12 * smoothstep(b.lag, b.lag + 1.2, clock);
    const want = mode === 'bolt' ? WAY + 0.1 * Math.sin(clock * 0.9 + i) : -2.05 + 0.25 * Math.sin(clock * 0.7 + i);
    b.heading += Math.atan2(Math.sin(want - b.heading), Math.cos(want - b.heading)) * Math.min(1, dt * 3);
    b.stride += 13 * dt * clamp01(speed / 6);
    return speed;
  }

  function graze(b, i, dt, t) {
    const speed = Math.sin(t * 0.13 + i) > 0.6 ? 0.5 : 0;
    b.stride += speed * 6 * dt;
    return speed;
  }

  /** The ground carries the sound of the hooves before anybody sees them. */
  function hooves(dt) {
    drum -= dt;
    if ((mode !== 'bolt' && mode !== 'race') || drum > 0) return;
    drum = r.range(0.07, 0.13);
    const { x, z } = r.pick(beasts);
    ctx.events.emit('sound at', { name: 'hoof', at: { x, y: 0.2, z }, level: 1.4, rate: r.range(0.8, 1.1) });
  }

  const moves = { graze, race: gallop, flee: run, bolt: run };
  function update(dt, t) {
    choose();
    clock += dt;
    dust.update(dt);
    herd.mesh.visible = shade.mesh.visible = mode !== 'gone';
    if (mode === 'gone') return;
    hooves(dt);
    shade.begin();
    beasts.forEach((b, i) => {
      const before = b.heading,
        speed = moves[mode](b, i, dt, t),
        settle = Math.min(1, dt * 3);
      b.x += Math.sin(b.heading) * speed * dt;
      b.z += Math.cos(b.heading) * speed * dt;
      b.pace += (clamp01(speed / 11) - b.pace) * settle;
      // most of them eat; now and then one lifts its head and looks round
      const eats = speed < 3 && Math.sin(t * 0.21 + i * 2.4) > -0.55;
      b.head += ((eats ? 1 : 0) - b.head) * settle;
      b.roll += (Math.max(-0.25, Math.min(0.25, ((before - b.heading) / Math.max(dt, 0.001)) * 0.3)) - b.roll) * settle;
      const ground = heightAt(b.x, b.z);
      herd.put(i, { ...b, y: ground + Math.max(0, Math.sin(b.stride + 1.9)) * 0.24 * b.pace });
      shade.put(i, b.x, ground, b.z, b.size);
      if (speed > 6 && r() < dt * 1.9) dust.puff(b.x, ground, b.z);
    });
    herd.done();
    shade.done();
  }
  return { meshes: [herd.mesh, shade.mesh, dust.mesh], update };
}
