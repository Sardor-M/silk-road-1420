import { TAU, add, buffer, each, fade, hump, loop, normal, puff, random, ring, svf, wander } from '../dsp.js';

/** A small hammer on a copper bowl standing on a stake: bright for a moment, then gone. */
export function hammer(seed) {
  const r = random(seed),
    out = buffer(0.55),
    f = r.range(1180, 1420),
    lp = svf();
  ring(
    out,
    0,
    [
      [f, 0.5, 0.3],
      [f * 1.52, 0.3, 0.22],
      [f * 2.31, 0.2, 0.13],
      [f * 3.18, 0.1, 0.07],
      [f * 0.47, 0.35, 0.1],
      [245, 0.55, 0.06],
    ],
    0.0008,
  );
  add(out, 0, 0.012, (t) => r.noise() * 0.25 * Math.exp(-t / 0.0028));
  return fade(
    normal(
      each(out, (_, i) => lp.run(out[i], 4200, 0.6).low),
      0.6,
    ),
    0.0005,
  );
}

/** The bell under the camel's neck: cast bronze, low, a little cracked in tone. */
export function bell(seed) {
  const r = random(seed),
    out = buffer(1.9),
    f = 418 * r.range(0.985, 1.015);
  ring(
    out,
    0,
    [
      [f, 0.5, 1.7],
      [f * 1.006, 0.28, 1.5],
      [f * 2.03, 0.3 * r.range(0.7, 1.2), 0.95],
      [f * 2.74, 0.2 * r.range(0.6, 1.3), 0.62],
      [f * 3.76, 0.09, 0.34],
      [f * 5.12, 0.04, 0.18],
    ],
    0.002,
  );
  add(out, 0, 0.01, (t) => r.noise() * 0.1 * Math.exp(-t / 0.0019));
  return fade(normal(out, 0.6), 0.002);
}

/** A thin bell of folded iron on a sheep or a goat, struck twice as the animal moves. */
export function smallBell(seed) {
  const r = random(seed),
    out = buffer(0.8),
    f = r.range(840, 1120);
  for (const [at, level] of [
    [0.002, 1],
    [r.range(0.13, 0.24), r.range(0.3, 0.6)],
  ]) {
    const tones = [
      [f, 0.5, 0.42],
      [f * 1.48, 0.35, 0.28],
      [f * 2.09, 0.22, 0.2],
      [f * 2.93, 0.1, 0.11],
    ];
    ring(
      out,
      at,
      tones.map(([hz, loud, fall]) => [hz, loud * level, fall]),
      0.001,
    );
  }
  return fade(normal(out, 0.45), 0.001, 0.05);
}

/** Leather and wood under load: short sticks and slips, each ringing in the frame. */
function slips(seed, { seconds, tones, rate }) {
  const r = random(seed),
    s = r.range(...seconds),
    a = svf(),
    b = svf(),
    low = r.range(...tones[0]),
    high = r.range(...tones[1]);
  let next = 0,
    kick = 0;
  return fade(
    normal(
      each(buffer(s), (t) => {
        const k = t / s;
        if (t >= next) {
          kick = r.range(0.4, 1);
          next = t + r.range(0.8, 1.25) / (rate[0] + rate[1] * hump(k, 0.6));
        } else kick *= 0.86;
        return (a.run(kick, low, 9).band + b.run(kick, high, 7).band * 0.4) * hump(k, 0.4);
      }),
      0.5,
    ),
    0.02,
  );
}
export const creak = (seed) =>
  slips(seed, {
    seconds: [0.38, 0.75],
    tones: [
      [310, 430],
      [800, 1050],
    ],
    rate: [30, 60],
  });
/** A thick rope that takes up a load. */
export const rope = (seed) =>
  slips(seed, {
    seconds: [0.6, 1.1],
    tones: [
      [190, 260],
      [560, 760],
    ],
    rate: [22, 34],
  });

/** A heavy door turns in its stone socket and comes to rest. */
export function door(seed) {
  const r = random(seed),
    out = buffer(1.5);
  const turn = slips(seed + 1, {
    seconds: [0.95, 1.05],
    tones: [
      [150, 190],
      [420, 520],
    ],
    rate: [18, 40],
  });
  out.set(turn);
  ring(
    out,
    1.06,
    [
      [88, 0.7, 0.22],
      [171, 0.4, 0.14],
      [402, 0.12, 0.07],
    ],
    0.003,
  );
  puff(out, r, 1.06, { freq: 700, level: 0.4, fall: 0.012, kind: 'low' });
  return fade(normal(out, 0.5), 0.02, 0.05);
}

/** A weaver's beat: the shed changes, the shuttle runs through, the reed packs the thread. */
export function loom(seed) {
  const r = random(seed),
    out = buffer(0.95),
    run = svf();
  ring(
    out,
    0.01,
    [
      [310, 0.25, 0.07],
      [720, 0.12, 0.04],
    ],
    0.002,
  );
  add(out, 0.1, 0.3, (_, k) => run.run(r.noise(), 1500 + 500 * k, 1.2).band * hump(k, 0.5) * 0.1);
  for (const [at, level] of [
    [0.5, 1],
    [0.72, 0.6],
  ]) {
    ring(
      out,
      at + r.range(0, 0.02),
      [
        [182, 0.6 * level, 0.1],
        [395, 0.4 * level, 0.07],
        [910, 0.14 * level, 0.03],
      ],
      0.002,
    );
    puff(out, r, at, { freq: 1300, level: 0.25 * level, fall: 0.006 });
  }
  return fade(normal(out, 0.5), 0.004, 0.05);
}

/** A few pulls of a frame saw through poplar. */
export function saw(seed) {
  const r = random(seed),
    out = buffer(2.6),
    a = svf(),
    b = svf(),
    teeth = r.range(68, 82);
  for (let i = 0; i < 4; i++) {
    const push = i % 2 === 0;
    add(out, 0.04 + i * 0.62, 0.5, (t, k) => {
      const bite = 0.55 + 0.45 * Math.sin(TAU * teeth * (push ? 1 : 0.86) * t),
        v = r.noise() * bite;
      return (a.run(v, push ? 1250 : 1050, 1.6).band + b.run(v, 520, 2).band * 0.5) * hump(k, 0.35) * (push ? 1 : 0.6);
    });
  }
  return fade(normal(out, 0.45), 0.02, 0.05);
}

export function chop(seed) {
  const r = random(seed),
    out = buffer(0.5),
    f = r.range(150, 185);
  ring(
    out,
    0.002,
    [
      [f, 0.7, 0.13],
      [f * 2.4, 0.35, 0.07],
      [f * 5.1, 0.12, 0.03],
    ],
    0.001,
  );
  puff(out, r, 0.002, { freq: 1500, level: 0.7, fall: 0.007 });
  return fade(normal(out, 0.55), 0.001, 0.05);
}

/** A twig broom on earth. */
export function sweep(seed) {
  const r = random(seed),
    s = r.range(0.6, 0.8),
    a = svf(),
    out = buffer(s);
  add(out, 0, s, (_, k) => a.run(r.noise() * (r() < 0.4 ? 1 : 0.3), 1700 + 1100 * k, 0.6).band * hump(k, 0.45));
  return fade(normal(out, 0.4), 0.02, 0.05);
}

/** Dough folded and pressed on a board. */
export function knead(seed) {
  const r = random(seed),
    out = buffer(0.7),
    a = svf();
  ring(
    out,
    0.03,
    [
      [74, 0.8, 0.14],
      [138, 0.35, 0.09],
    ],
    0.012,
  );
  add(out, 0.03, 0.4, (_, k) => a.run(r.noise(), 360 - 120 * k, 1.1).band * hump(k, 0.25) * 0.5);
  return fade(normal(out, 0.45), 0.01, 0.06);
}

/** A millstone that turns: a rumble with one slightly rough place in every round. */
export function mill(seed) {
  const s = 13,
    round = 12 / 5,
    r = random(seed),
    a = svf(),
    b = svf(),
    uneven = wander(r, s - 1, 6);
  return normal(
    loop(
      each(buffer(s), (t) => {
        const turn = 0.6 + 0.4 * hump((t / round) % 1, 0.3),
          v = r.noise();
        return a.run(v, 210, 1.1).band * turn + b.run(v * (r() < 0.3 ? 1 : 0.2), 1150, 0.8).band * 0.16 * turn * (0.5 + uneven(t));
      }),
    ),
    0.45,
  );
}
