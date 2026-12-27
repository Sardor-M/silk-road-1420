import { add, buffer, each, fade, hump, normal, puff, random, ring, svf } from '../dsp.js';

/** Fired clay: a short dull ring with a dry edge. */
export function pottery(seed) {
  const r = random(seed),
    out = buffer(0.42),
    f = r.range(620, 860);
  ring(
    out,
    0.002,
    [
      [f, 0.55, 0.14],
      [f * 1.63, 0.32, 0.1],
      [f * 2.71, 0.18, 0.06],
      [f * 4.1, 0.06, 0.03],
    ],
    0.0012,
  );
  puff(out, r, 0.001, { freq: 2100, level: 0.22, fall: 0.005 });
  puff(out, r, 0.05, { freq: 1500, level: 0.05, fall: 0.03 });
  return fade(normal(out, 0.5), 0.001, 0.05);
}

/** Brass or tinned copper touched with a fingernail. */
export function metal(seed) {
  const r = random(seed),
    out = buffer(1.3),
    f = r.range(980, 1240);
  ring(
    out,
    0.002,
    [
      [f, 0.42, 1.0],
      [f * 1.004, 0.22, 0.9],
      [f * 2.32, 0.24, 0.6],
      [f * 3.87, 0.12, 0.32],
      [f * 5.4, 0.05, 0.16],
      [f * 0.41, 0.18, 0.2],
    ],
    0.002,
  );
  puff(out, r, 0.001, { freq: 2600, level: 0.1, fall: 0.004 });
  return fade(normal(out, 0.42), 0.001, 0.1);
}

export function cloth(seed) {
  const r = random(seed),
    s = r.range(0.45, 0.65),
    a = svf(),
    b = svf(),
    out = buffer(s);
  add(out, 0, s, (_, k) => {
    const v = r.noise() * (r() < 0.5 ? 1 : 0.35);
    return a.run(v, 850 + 650 * hump(k, 0.4), 0.6).band * hump(k, 0.4) + b.run(v, 3000, 0.7).band * hump(k, 0.35) * 0.2;
  });
  return fade(normal(out, 0.4), 0.015, 0.05);
}

/** Thick sized paper: crisp, with small folds that give way. `folds` more of them when a whole page turns. */
function sheet(seed, seconds, folds) {
  const r = random(seed),
    out = buffer(seconds),
    a = svf();
  add(out, 0, seconds, (_, k) => a.run(r.noise(), 2300 + 900 * hump(k, 0.6), 0.6).band * hump(k, 0.45) * 0.28);
  for (let i = 0; i < folds; i++) {
    const at = seconds * (0.08 + 0.8 * r());
    puff(out, r, at, { freq: r.range(1500, 4200), q: 1.4, level: 0.6 * r() ** 2 * hump(at / seconds, 0.45), fall: r.range(0.001, 0.005) });
  }
  return fade(normal(out, 0.4), 0.01, 0.04);
}
export const paper = (seed) => sheet(seed, 0.4, 26);
export const page = (seed) => sheet(seed, 0.85, 60);

export function wood(seed) {
  const r = random(seed),
    out = buffer(0.32),
    f = r.range(330, 440);
  ring(
    out,
    0.002,
    [
      [f, 0.6, 0.07],
      [f * 2.2, 0.3, 0.045],
      [f * 3.9, 0.12, 0.025],
      [f * 0.55, 0.4, 0.08],
    ],
    0.0015,
  );
  puff(out, r, 0.001, { freq: 1700, level: 0.25, fall: 0.005 });
  return fade(normal(out, 0.5), 0.001, 0.05);
}
/** Knuckles on a door, three times. */
export function knock(seed) {
  const r = random(seed),
    out = buffer(1.0);
  for (const [at, level] of [
    [0.01, 0.8],
    [0.24, 0.65],
    [0.46, 1],
  ]) {
    ring(
      out,
      at,
      [
        [176, 0.6 * level, 0.13],
        [342, 0.35 * level, 0.08],
        [905, 0.1 * level, 0.03],
      ],
      0.002,
    );
    puff(out, r, at, { freq: 900, level: 0.4 * level, fall: 0.006, kind: 'low' });
  }
  return fade(normal(out, 0.55), 0.004, 0.06);
}

/** A handful of grain, seeds or spice that runs through the fingers. */
export function grain(seed) {
  const r = random(seed),
    s = 0.85,
    out = buffer(s);
  for (let i = 0; i < 420; i++) {
    const k = r() * 0.94;
    puff(out, r, k * s, { freq: r.range(2100, 4800), q: 2, level: 0.3 * r() * hump(k, 0.3), fall: r.range(0.0008, 0.0025) });
  }
  return fade(normal(out, 0.35), 0.01, 0.05);
}

export function scratch(seed) {
  const r = random(seed),
    s = 0.7,
    a = svf(),
    out = buffer(s);
  add(out, 0, s, (t, k) => a.run(r.noise() * (0.4 + 0.6 * Math.abs(Math.sin(t * 38))), 2100, 1).band * hump(k, 0.4));
  return fade(normal(out, 0.3), 0.02, 0.05);
}

/** Flat bread, or a camel that thinks about it. */
export function chew(seed) {
  const r = random(seed),
    out = buffer(0.5),
    a = svf();
  add(out, 0, 0.42, (_, k) => a.run(r.noise(), 620 + 300 * hump(k, 0.4), 1).band * hump(k, 0.35) * 0.5);
  for (let i = 0; i < 9; i++) puff(out, r, r.range(0.03, 0.3), { freq: r.range(900, 2100), q: 1.5, level: 0.5 * r(), fall: 0.004 });
  return fade(normal(out, 0.35), 0.01, 0.05);
}

/** Silver put down on silver, a few pieces at once. */
export function coins(seed) {
  const r = random(seed),
    out = buffer(0.9);
  for (let i = 0, at = 0.003; i < 5; i++, at += r.range(0.03, 0.11)) {
    const f = r.range(2900, 4300),
      level = r.range(0.3, 1);
    const tones = [
      [f, 0.4, 0.18],
      [f * 1.41, 0.3, 0.12],
      [f * 2.2, 0.12, 0.07],
      [f * 0.45, 0.15, 0.04],
    ];
    ring(
      out,
      at,
      tones.map(([hz, loud, fall]) => [hz, loud * level, fall]),
      0.0008,
    );
  }
  return fade(normal(out, 0.35), 0.001, 0.06);
}

/** Two glazed bowls that touch. */
export function clink(seed) {
  const r = random(seed),
    out = buffer(0.6),
    f = r.range(1500, 1900),
    lp = svf();
  ring(
    out,
    0.002,
    [
      [f, 0.5, 0.3],
      [f * 1.31, 0.3, 0.24],
      [f * 2.1, 0.2, 0.12],
      [f * 3.3, 0.07, 0.06],
    ],
    0.001,
  );
  return fade(
    normal(
      each(out, (_, i) => lp.run(out[i], 5200, 0.6).low),
      0.4,
    ),
    0.001,
    0.06,
  );
}
