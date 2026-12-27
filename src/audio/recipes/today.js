import { RATE, TAU, add, buffer, each, fade, hump, loop, normal, pink, random, svf, wander } from '../dsp.js';

/** A city of today from far above: tyres on asphalt, engines, the mains. No single car can be told apart. */
export function city(seed) {
  const s = 18,
    r = random(seed),
    noise = pink(r),
    flow = wander(r, s - 1, 7),
    a = svf(),
    b = svf(),
    hp = svf(),
    out = buffer(s);
  each(
    out,
    (t) => a.run(noise(), 190 + 90 * flow(t), 0.8).low * 0.8 + b.run(noise(), 850 + 250 * flow(t), 0.6).band * 0.28 * (0.5 + 0.5 * flow(t)),
  );
  for (let i = 0; i < 9; i++) {
    const engine = svf(),
      f = r.range(62, 120),
      level = r.range(0.03, 0.09);
    let phase = 0;
    add(out, r.range(0, s - 6), r.range(3, 6), (_, k) => {
      phase += (f * (1.08 - 0.16 * k)) / RATE;
      return engine.run((phase % 1) - 0.5, 320, 0.8).low * hump(k) * level * 3;
    });
  }
  // whole turns of both hums fit into the loop
  const mains = (t) => 0.018 * Math.sin(TAU * 100 * t) + 0.007 * Math.sin(TAU * 200 * t);
  return normal(loop(each(out, (t, i) => hp.run(out[i], 45, 0.7).high + mains(t))), 0.5);
}

/** Breath of air on one note, wide and slow. Several of them make the chord that thins out on the way back in time. */
export function pad(frequency, seed) {
  const s = 13,
    r = random(seed),
    lp = svf(),
    swell = wander(r, s - 1, 3),
    out = buffer(s);
  for (const [ratio, level] of [
    [1, 1],
    [1.0018, 0.8],
    [0.9979, 0.8],
    [2.001, 0.24],
    [3.002, 0.07],
  ]) {
    // each partial makes whole turns within the loop
    const f = Math.round(frequency * ratio * (s - 1)) / (s - 1),
      phase = r() * TAU;
    add(out, 0, s, (t) => Math.sin(TAU * f * t + phase) * level);
  }
  return normal(loop(each(out, (t, i) => lp.run(out[i], 700 + 900 * swell(t), 0.6).low * (0.7 + 0.3 * swell(t)))), 0.4);
}

/** A struck, glassy note with a slow bloom: the voice of the present in the flight's music. */
export function glass(frequency) {
  const out = buffer(4.2);
  const partials = [
    [1, 0.6, 1.3, 0.02],
    [2, 0.18, 0.8, 0.012],
    [3.01, 0.05, 0.4, 0.006],
    [0.5, 0.12, 1.5, 0.2],
  ];
  for (const [ratio, level, fall, attack] of partials) {
    add(out, 0, 4.2, (t) => Math.sin(TAU * frequency * ratio * t) * level * Math.exp(-t / fall) * Math.min(1, t / attack));
  }
  return fade(normal(out, 0.5), 0.004, 0.4);
}
