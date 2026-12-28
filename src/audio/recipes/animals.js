import { RATE, TAU, add, buffer, each, fade, hump, loop, normal, puff, random, ring, svf, wander } from '../dsp.js';

/** Rock dove: a round "oo-ROO-coo" that swells in the middle. */
export function pigeon(seed) {
  const r = random(seed),
    f = r.range(255, 305),
    out = buffer(1.9),
    lp = svf();
  for (const [at, length, pitch, level] of [
    [0.02, 0.26, 0.86, 0.45],
    [0.34, 0.72, 1.12, 1],
    [1.12, 0.45, 0.93, 0.6],
  ]) {
    let phase = 0;
    add(out, at, length, (t, k) => {
      const trill = 1 + 0.16 * Math.sin(TAU * 21 * t) * hump(k, 0.5) * (level === 1 ? 1 : 0.3);
      phase += (f * pitch * (1 + 0.1 * hump(k, 0.45))) / RATE;
      return (Math.sin(TAU * phase) + 0.16 * Math.sin(TAU * 2 * phase)) * hump(k, 0.35) * level * trill;
    });
  }
  return fade(
    normal(
      each(out, (_, i) => lp.run(out[i] + r.noise() * 0.01 * Math.abs(out[i]), 900, 0.7).low),
      0.5,
    ),
    0.01,
  );
}

/** Quick slides one after the other: [shortest, longest] seconds, pitch and gap decide which small bird it is. */
function chatter(seed, { seconds, length, pitch, bend, gap, level = 0.35 }) {
  const r = random(seed),
    out = buffer(seconds);
  for (let t = 0.02; t < seconds - length[1] - 0.05;) {
    const s = r.range(...length),
      from = r.range(...pitch),
      to = from * r.range(...bend),
      loud = r.range(0.25, 1);
    let phase = 0;
    add(out, t, s, (_, k) => {
      phase += (from + (to - from) * k) / RATE;
      return (Math.sin(TAU * phase) + 0.12 * Math.sin(TAU * 2 * phase)) * hump(k, 0.3) * loud;
    });
    t += s + r.range(...gap);
  }
  return fade(normal(out, level), 0.005);
}
/** Kept below the range that hurts. */
export const swallow = (seed) =>
  chatter(seed, {
    seconds: 1.3,
    length: [0.035, 0.1],
    pitch: [3000, 4300],
    bend: [0.72, 1.18],
    gap: [0.012, 0.11],
  });
export const sparrow = (seed) =>
  chatter(seed, {
    seconds: 1.5,
    length: [0.05, 0.09],
    pitch: [2500, 3500],
    bend: [0.7, 1.35],
    gap: [0.09, 0.34],
  });

/** A skylark high up: one small figure repeated a few times, then at once the next, without a pause for breath. */
export function lark(seed) {
  const r = random(seed),
    seconds = 6,
    out = buffer(seconds);
  for (let t = 0.05; t < seconds - 0.3;) {
    const every = r.range(0.055, 0.12),
      times = r.pick([3, 4, 5, 7]),
      level = r.range(0.45, 1);
    const notes = Array.from({ length: r.pick([1, 2, 2, 3]) }, () => [r.range(2500, 4300), r.range(0.74, 1.3), r.range(0.55, 0.95)]);
    for (let n = 0; n < times && t < seconds - 0.3; n++) {
      for (const [from, bend, share] of notes) {
        let phase = 0;
        add(out, t, every * share, (_, k) => {
          phase += (from * (1 + (bend - 1) * k)) / RATE;
          return (Math.sin(TAU * phase) + 0.08 * Math.sin(TAU * 2 * phase)) * hump(k, 0.35) * level;
        });
        t += every;
      }
    }
    t += r.range(0, 0.06);
  }
  return fade(normal(out, 0.3), 0.08);
}

/** A flock goes up: many wings that beat out of step and fly away. */
export function wings(seed) {
  const r = random(seed),
    s = 1.9,
    out = buffer(s);
  for (let bird = 0; bird < 7; bird++) {
    const beat = r.range(0.085, 0.12),
      level = r.range(0.3, 1);
    for (let t = 0.02 + r() * 0.25; t < s - 0.1; t += beat * r.range(0.92, 1.08)) {
      puff(out, r, t, { freq: r.range(450, 900), q: 0.8, level: level * (1 - t / s) ** 1.3, fall: 0.014, attack: 0.006 });
    }
  }
  return fade(normal(out, 0.45), 0.01, 0.1);
}

/** Field crickets: groups of three or four soft pulses, several insects slightly out of step. */
export function crickets(seed) {
  const s = 13,
    r = random(seed),
    out = buffer(s);
  for (let c = 0; c < 5; c++) {
    const f = r.range(3500, 4300),
      every = r.range(0.62, 0.95),
      pulses = r.pick([3, 3, 4]),
      level = r.range(0.2, 1);
    for (let t = r() * every; t < s - 0.2; t += every * r.range(0.95, 1.06)) {
      if (r() < 0.06) {
        t += r.range(0.5, 1.6);
        continue;
      }
      for (let p = 0; p < pulses; p++) {
        const loud = level * (0.6 + 0.4 * (p / pulses));
        add(out, t + p * 0.034, 0.021, (u, k) => Math.sin(TAU * (f - 90 * k) * u) * hump(k, 0.35) * loud);
      }
    }
  }
  return normal(loop(out), 0.35);
}

/** A hum of wings that comes near, turns and goes off again. */
function insects(seed, { count, pitch, near }) {
  const s = 12,
    r = random(seed),
    out = buffer(s),
    lp = svf();
  for (let n = 0; n < count; n++) {
    const f = r.range(...pitch),
      way = wander(r, s - 1, 7),
      turn = wander(r, s - 1, 9);
    let phase = r(),
      pace = f,
      loud = 0;
    add(out, 0, s, (t, _, i) => {
      if (i % 64 === 0) {
        pace = f * (0.93 + 0.14 * turn(t));
        loud += (Math.max(0, way(t) - near) ** 2 - loud) * 0.3;
      }
      phase = (phase + pace / RATE) % 1;
      return (phase - 0.5 + 0.25 * Math.sin(TAU * phase)) * loud;
    });
  }
  return normal(loop(each(out, (_, i) => lp.run(out[i], 1500, 0.6).low)), 0.3);
}
export const flies = (seed) => insects(seed, { count: 4, pitch: [165, 215], near: 0.52 });
export const bees = (seed) => insects(seed, { count: 9, pitch: [205, 265], near: 0.25 });

/** A source with a rough voice, sent through a throat: used for every animal that calls. */
function call(out, r, at, { length, pitch, rough = 0.3, throat, shape = 0.25, level = 1 }) {
  const filters = throat.map(() => svf());
  let phase = 0;
  add(out, at, length, (t, k) => {
    phase += pitch(k, t) / RATE;
    const v = (phase % 1) - 0.5 + r.noise() * rough;
    return filters.reduce((sum, f, i) => sum + f.run(v, throat[i][0](k), throat[i][1]).band * throat[i][2], 0) * hump(k, shape) * level;
  });
}

/** A dog several streets away. */
export function dog(seed) {
  const r = random(seed),
    out = buffer(3.4),
    lp = svf(),
    base = r.range(270, 330);
  for (let b = 0, t = 0.05, barks = r.pick([2, 3, 4]); b < barks; b++) {
    const length = r.range(0.13, 0.19);
    call(out, r, t, {
      length,
      pitch: (k) => base * (1 + 0.55 * hump(k, 0.3)),
      rough: 0.35,
      shape: 0.16,
      level: r.range(0.65, 1),
      throat: [
        [(k) => 640 + 260 * hump(k, 0.4), 3, 1],
        [() => 1350, 4, 0.4],
      ],
    });
    t += length + r.range(0.18, 0.7);
  }
  return fade(
    normal(
      each(out, (_, i) => lp.run(out[i], 780, 0.6).low),
      0.5,
    ),
    0.01,
  );
}

/** Four calls, the last one long and falling. */
export function crow(seed) {
  const r = random(seed),
    out = buffer(2.4),
    base = r.range(560, 650);
  let t = 0.04;
  for (const [length, from, to, level] of [
    [0.13, 0.86, 1.1, 0.6],
    [0.17, 1.12, 1.24, 0.85],
    [0.2, 1.3, 1.42, 1],
    [r.range(0.8, 1.05), 1.46, 0.92, 0.95],
  ]) {
    call(out, r, t, {
      length,
      pitch: (k) => base * (from + (to - from) * k ** 1.5) * (1 + 0.03 * hump(k, 0.2)),
      rough: 0.3,
      shape: 0.12,
      level,
      throat: [
        [() => 1150, 3.5, 1],
        [() => 2300, 5, 0.6],
        [() => 3400, 6, 0.2],
      ],
    });
    t += length + 0.035;
  }
  return fade(normal(out, 0.45), 0.005, 0.12);
}

/** A sheep or a goat, once, not too close. */
export function bleat(seed) {
  const r = random(seed),
    out = buffer(1.2),
    base = r.range(330, 470),
    shake = r.range(8.5, 11),
    lp = svf();
  call(out, r, 0.03, {
    length: r.range(0.6, 0.95),
    pitch: (k, t) => base * (1 + 0.08 * hump(k, 0.2) - 0.14 * k + 0.035 * Math.sin(TAU * shake * t)),
    rough: 0.18,
    shape: 0.18,
    throat: [
      [(k) => 620 + 330 * hump(k, 0.35), 4, 1],
      [() => 1650, 6, 0.55],
      [() => 2700, 6, 0.2],
    ],
  });
  each(out, (t, i) => lp.run(out[i] * (0.78 + 0.22 * Math.sin(TAU * shake * t)), 3000, 0.6).low);
  return fade(normal(out, 0.45), 0.01, 0.06);
}

/** A hen that talks to herself. */
export function cluck(seed) {
  const r = random(seed),
    out = buffer(1.6);
  for (let t = 0.03; t < 1.35; t += r.range(0.16, 0.42)) {
    const base = r.range(400, 520);
    call(out, r, t, {
      length: r.range(0.05, 0.1),
      pitch: (k) => base * (1.25 - 0.5 * k),
      rough: 0.25,
      shape: 0.15,
      level: r.range(0.4, 1),
      throat: [
        [() => 900, 3, 1],
        [() => 1900, 4, 0.5],
      ],
    });
  }
  return fade(normal(out, 0.4), 0.004, 0.05);
}

/** A horse, donkey or camel blows through loose lips. */
export function snort(seed) {
  const r = random(seed),
    s = r.range(0.7, 0.95),
    a = svf(),
    b = svf(),
    out = buffer(s),
    flutter = r.range(19, 25);
  add(out, 0, s, (t, k) => {
    const lips = 0.35 + 0.65 * Math.max(0, Math.sin(TAU * flutter * t)) ** 0.7,
      v = r.noise() * lips;
    return (a.run(v, 420 - 120 * k, 1).band + b.run(v, 1500, 0.7).band * 0.35) * hump(k, 0.2);
  });
  return fade(normal(out, 0.45), 0.01, 0.06);
}

/** One hoof on dry ground. */
export function hoof(seed) {
  const r = random(seed),
    out = buffer(0.3),
    f = r.range(210, 270);
  ring(
    out,
    0.002,
    [
      [f, 0.7, 0.06],
      [f * 2.3, 0.3, 0.035],
      [92, 0.5, 0.07],
    ],
    0.0015,
  );
  puff(out, r, 0.002, { freq: 1100, level: 0.35, fall: 0.007 });
  return fade(normal(out, 0.5), 0.001, 0.05);
}

/** The camel's own slow breath, heard only beside its head. */
export function camelBreath(seed) {
  const r = random(seed),
    s = 2.6,
    a = svf(),
    b = svf(),
    out = buffer(s);
  add(out, 0, 1.1, (_, k) => a.run(r.noise(), 700 + 200 * k, 1).band * hump(k, 0.55) * 0.5);
  add(out, 1.2, 1.35, (_, k) => b.run(r.noise(), 430 - 130 * k, 1.1).band * hump(k, 0.2));
  return fade(normal(out, 0.4), 0.05, 0.08);
}
