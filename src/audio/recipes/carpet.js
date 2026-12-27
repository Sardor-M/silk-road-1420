import { TAU, add, buffer, each, fade, hump, loop, normal, pink, puff, random, svf, wander } from '../dsp.js';

/** Air that streams past both ears at speed: broad and buffeting, played faster as the carpet does. */
export function rushing(seed) {
  const s = 15,
    r = random(seed),
    noise = pink(r),
    gust = wander(r, s - 1, 9),
    buffet = wander(r, s - 1, 60);
  const a = svf(),
    b = svf(),
    hp = svf();
  return normal(
    loop(
      each(buffer(s), (t) => {
        const g = gust(t),
          v = noise();
        const body = hp.run(a.run(v, 480 + 700 * g, 0.6).low, 85, 0.7).high * (0.55 + 0.5 * buffet(t));
        return body + b.run(v, 1500 + 900 * g, 0.8).band * 0.24 * g;
      }),
    ),
    0.55,
  );
}

/** The loose edge of a wool carpet and its fringe, beating nine or ten times a second. */
export function flutter(seed) {
  const s = 11,
    r = random(seed),
    swell = wander(r, s - 1, 9),
    out = buffer(s);
  for (let t = 0.02; t < s - 0.2; t += r.range(0.085, 0.125)) {
    const level = (0.25 + swell(t) ** 1.5) * r.range(0.6, 1),
      wool = svf(),
      fringe = svf(),
      pitch = r.range(170, 250);
    add(out, t, r.range(0.075, 0.11), (_, k) => {
      const v = r.noise();
      return (wool.run(v, pitch, 0.9).low + fringe.run(v, 1500, 0.8).band * 0.09) * hump(k, 0.22) * level;
    });
  }
  return normal(loop(out), 0.5);
}

/** Something big goes by very close: a wall, an arch, a tower. */
export function rush(seed) {
  const s = 1.5,
    r = random(seed),
    noise = pink(r),
    a = svf(),
    b = svf(),
    hp = svf(),
    peak = r.range(0.34, 0.42);
  return fade(
    normal(
      each(buffer(s), (t) => {
        const k = t / s,
          v = noise(),
          near = hump(k, peak) ** 1.6;
        return hp.run((a.run(v, 260 + 1500 * near, 0.7).band + b.run(v, 170, 0.7).low * 0.8) * near, 50, 0.7).high;
      }),
      0.55,
    ),
    0.03,
    0.2,
  );
}

/** A hard turn: the whole cloth cracks once and shivers. */
export function snap(seed) {
  const r = random(seed),
    out = buffer(0.55);
  puff(out, r, 0.004, { freq: 420, q: 0.8, level: 0.9, fall: 0.022, kind: 'low', attack: 0.002 });
  puff(out, r, 0.004, { freq: 1700, q: 0.7, level: 0.3, fall: 0.01 });
  for (let t = 0.07, level = 0.4; t < 0.4; t += r.range(0.05, 0.075), level *= 0.66) {
    puff(out, r, t, { freq: r.range(220, 320), q: 0.8, level, fall: 0.016, kind: 'low', attack: 0.004 });
  }
  return fade(normal(out, 0.6), 0.001, 0.05);
}

/** Pigeons that burst up all at once: thirty pairs of wings, first together, then each at its own pace, going away. */
export function flock(seed) {
  const s = 3.4,
    r = random(seed),
    out = buffer(s);
  for (let bird = 0; bird < 30; bird++) {
    const start = 0.02 + r() ** 2 * 0.8,
      last = r.range(1.6, s - 0.15),
      pace = r.range(8, 11),
      size = r.range(0.4, 1);
    for (let t = start; t < last;) {
      const flown = t - start,
        away = Math.exp(-flown * 1.15) * size,
        wing = svf(),
        pitch = r.range(650, 1300);
      add(out, t, 0.042, (_, k) => wing.run(r.noise(), pitch, 0.9).band * hump(k, 0.3) * away);
      if (flown < 0.25) puff(out, r, t, { freq: 1900, q: 0.8, level: 0.25 * size, fall: 0.004 });
      t += r.range(0.95, 1.05) / (pace * (1.35 - 0.35 * Math.min(1, flown / 0.6)));
    }
  }
  return fade(normal(out, 0.55), 0.005, 0.25);
}

/** Low reeds that hold one note for a long time and breathe one after the other. */
export function drone(f, seed) {
  const s = 14,
    r = random(seed),
    out = buffer(s),
    air = svf(),
    top = svf();
  for (const detune of [0.9985, 1, 1.0018]) {
    const swell = wander(r, s - 1, 3),
      start = r();
    each(out, (t, i) => {
      const w = TAU * (f * detune * t + start);
      const tone = Math.sin(w) + 0.34 * Math.sin(2 * w) + 0.2 * Math.sin(3 * w) + 0.07 * Math.sin(5 * w);
      return out[i] + tone * (0.35 + 0.65 * swell(t));
    });
  }
  return normal(loop(each(out, (_, i) => top.run(out[i] + air.run(r.noise(), f * 4, 1.4).band * 0.12, 1300, 0.6).low)), 0.4);
}
