import { RATE, TAU, add, buffer, each, fade, hump, loop, normal, pink, random, svf, wander } from '../dsp.js';

/** Adds one air bubble: a tone that rises a little as it dies away. Small bubbles are high and short. */
function bubble(out, at, f, level) {
  const decay = 26 / f;
  let phase = 0;
  add(out, at, decay * 6, (t) => {
    phase += (f * (1 + (t / decay) * 0.09)) / RATE;
    return Math.sin(TAU * phase) * Math.exp(-t / decay) * Math.min(1, (t * RATE) / 24) * level;
  });
}

/** Shallow water over stones: hundreds of bubbles on a thin bed of hiss. */
export function stream(seed) {
  const s = 12,
    r = random(seed),
    a = svf(),
    flow = wander(r, s - 1, 6);
  const out = each(buffer(s), (t) => a.run(r.noise(), 1500 + 900 * flow(t), 0.6).band * 0.1 * (0.6 + 0.4 * flow(t)));
  for (let t = 0; t < s; t += r.range(0.002, 0.022)) bubble(out, t, 420 * 2 ** (r() ** 1.5 * 2.7), 0.16 * r() ** 2.2 * (0.5 + flow(t)));
  return normal(loop(out), 0.5);
}

/** A wide slow river: a low even rush, and small waves turning over at the bank. */
export function river(seed) {
  const s = 19,
    r = random(seed),
    noise = pink(r),
    a = svf(),
    b = svf(),
    c = svf(),
    swell = wander(r, s - 1, 6),
    out = buffer(s);
  each(out, (t) => a.run(noise(), 420 + 160 * swell(t), 0.6).low * 0.36 + c.run(noise(), 900 + 500 * swell(t), 0.5).band * 0.3);
  for (let t = 0.5; t < s - 1.6; t += r.range(0.9, 2.1)) {
    const length = r.range(0.7, 1.3),
      level = r.range(0.25, 0.7);
    add(out, t, length, (_, k) => b.run(r.noise(), 700 + 900 * hump(k, 0.4), 0.7).band * hump(k, 0.35) * 0.13 * level);
    for (let i = 0; i < 9; i++) bubble(out, t + length * r.range(0.3, 0.9), r.range(260, 900), 0.1 * r() * level);
  }
  return normal(loop(out), 0.5);
}

/** A thick soup kept just below boiling. */
export function simmer(seed) {
  const s = 9,
    r = random(seed),
    a = svf(),
    out = each(buffer(s), () => a.run(r.noise(), 520, 0.6).low * 0.03);
  for (let t = 0.02; t < s - 0.1; t += r.range(0.02, 0.16)) bubble(out, t, r.range(170, 620), 0.1 + 0.4 * r() ** 2);
  return normal(loop(out), 0.4);
}

/** `size` 0 is a hand in a bowl, 1 a stone thrown into the river. */
export function splash(seed, size = 0.6) {
  const r = random(seed),
    length = 0.5 + 0.6 * size,
    out = buffer(length + 0.3),
    a = svf();
  add(out, 0, length, (_, k) => a.run(r.noise(), 900 + 1700 * hump(k, 0.15), 0.6).band * hump(k, 0.07) * (0.25 + 0.5 * size));
  for (let i = 0; i < 18 + 30 * size; i++) bubble(out, r.range(0.01, length), r.range(280, 1900 - 900 * size), 0.24 * r() ** 1.6);
  return fade(normal(out, 0.5), 0.003, 0.05);
}

/** A drop that falls into still water in a hollow place. */
export function drip(seed) {
  const r = random(seed),
    out = buffer(0.5),
    f = r.range(620, 1150);
  bubble(out, 0.01, f, 0.8);
  bubble(out, 0.055 + r() * 0.02, f * r.range(1.2, 1.5), 0.35);
  return fade(normal(out, 0.45), 0.001, 0.03);
}

/** An oar or a pole drawn through the water, with drops falling from it. */
export function oar(seed) {
  const r = random(seed),
    out = buffer(2.1),
    a = svf(),
    b = svf();
  add(out, 0, 1.1, (_, k) => a.run(r.noise(), 380 + 700 * hump(k, 0.35), 0.8).band * hump(k, 0.3) * 0.6);
  add(out, 0.02, 0.25, (_, k) => b.run(r.noise(), 1300, 0.7).band * hump(k, 0.2) * 0.22);
  for (let i = 0; i < 16; i++) bubble(out, r.range(0.2, 1.0), r.range(220, 800), 0.2 * r());
  for (let t = 1.05; t < 1.9; t += r.range(0.06, 0.2)) bubble(out, t, r.range(900, 1700), 0.12 * r.range(0.4, 1));
  return fade(normal(out, 0.45), 0.02, 0.05);
}

/** Poured from a ewer into a bowl; the note climbs while the bowl fills. */
export function pour(seed) {
  const s = 2.2,
    r = random(seed),
    out = buffer(s),
    a = svf(),
    b = svf();
  const flow = (k) => Math.min(1, k * 9, (1 - k) * 5);
  each(out, (t) => {
    const k = t / s,
      v = r.noise();
    return (a.run(v, 480 + 620 * k, 5).band * 0.2 + b.run(v, 2300, 0.6).band * 0.1) * flow(k);
  });
  for (let t = 0.05; t < s - 0.15; t += r.range(0.006, 0.03)) {
    bubble(out, t, r.range(450, 1300) * (1 + 0.6 * (t / s)), 0.2 * r() ** 1.5 * flow(t / s));
  }
  return fade(normal(out, 0.45), 0.02, 0.05);
}

/** Two small swallows and the breath after them, kept discreet. */
export function drink(seed) {
  const r = random(seed),
    out = buffer(1.5),
    a = svf();
  for (const at of [0.08, 0.62]) {
    for (let i = 0; i < 4; i++) bubble(out, at + i * 0.028, 210 + i * 38, 0.4);
    add(out, at, 0.13, (_, k) => a.run(r.noise(), 420, 1.2).band * hump(k) * 0.5);
  }
  const air = svf();
  add(out, 1.0, 0.45, (_, k) => air.run(r.noise(), 1300, 0.7).band * hump(k, 0.3) * 0.12);
  return fade(normal(out, 0.35), 0.01, 0.05);
}

/** A foot put down in shallow water and lifted out again. */
export function wade(seed) {
  const r = random(seed),
    out = buffer(0.9),
    a = svf(),
    lift = r.range(0.3, 0.4);
  each(
    out,
    (t) => a.run(r.noise(), 700 + 1500 * hump(t / 0.3, 0.2), 0.7).band * (hump(t / 0.3, 0.16) * 0.55 + hump((t - lift) / 0.34, 0.4) * 0.22),
  );
  for (let i = 0; i < 26; i++) bubble(out, r.range(0.03, 0.62), r.range(300, 1700), 0.22 * r() ** 1.6);
  return fade(normal(out, 0.55), 0.004);
}
