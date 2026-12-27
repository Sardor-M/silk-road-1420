import { RATE, TAU, add, buffer, each, fade, hump, loop, normal, pink, random, svf, wander } from '../dsp.js';

/** Evening air: low, uneven, with a soft hiss when it picks up. */
export function wind(seed) {
  const s = 17,
    r = random(seed),
    noise = pink(r),
    lowGust = wander(r, s - 1),
    hiss = wander(r, s - 1, 7),
    a = svf(),
    b = svf(),
    c = svf();
  return normal(
    loop(
      each(buffer(s), (t) => {
        const g = lowGust(t),
          h = hiss(t),
          v = noise();
        const body = c.run(a.run(v, 260 + 620 * g, 0.7).low, 130, 0.6).high * (0.25 + g * g);
        return body + b.run(v, 900 + 900 * h, 0.9).band * 0.22 * h * h * g;
      }),
    ),
    0.6,
  );
}

/** Inside a dust storm: a deep roar, a howl that slides up and down, and sand driven over the ground. */
export function storm(seed) {
  const s = 17,
    r = random(seed),
    noise = pink(r),
    gust = wander(r, s - 1, 7),
    slide = wander(r, s - 1, 6);
  const a = svf(),
    b = svf(),
    c = svf(),
    hp = svf();
  return normal(
    loop(
      each(buffer(s), (t) => {
        const g = gust(t),
          v = noise();
        const roar = hp.run(a.run(v, 180 + 420 * g, 0.7).low, 55, 0.7).high * (0.5 + 0.7 * g);
        const howl = b.run(v, 330 + 380 * slide(t), 7).band * 0.22 * g;
        return roar + howl + c.run(r.noise(), 3600 + 1500 * g, 0.6).band * 0.75 * g ** 2.5;
      }),
    ),
    0.6,
  );
}

/** Thin air kilometres above the ground: steady, wide and smooth, with a faint moving whistle. */
export function highWind(seed) {
  const s = 19,
    r = random(seed),
    noise = pink(r),
    swell = wander(r, s - 1, 4),
    slide = wander(r, s - 1, 5);
  const a = svf(),
    b = svf(),
    hp = svf();
  return normal(
    loop(
      each(buffer(s), (t) => {
        const g = swell(t),
          v = noise();
        return hp.run(a.run(v, 420 + 520 * g, 0.6).low, 90, 0.7).high * (0.6 + 0.4 * g) + b.run(v, 700 + 500 * slide(t), 5).band * 0.07 * g;
      }),
    ),
    0.6,
  );
}

/** Clouds that rush past and open: a long soft breath which rises, thins out and is gone. */
export function clouds(seed) {
  const s = 4.6,
    r = random(seed),
    a = svf(),
    b = svf(),
    noise = pink(r);
  return fade(
    normal(
      each(buffer(s), (t) => {
        const k = t / s,
          v = noise();
        return a.run(v, 300 + 2300 * hump(k, 0.42), 0.6).band * hump(k, 0.36) + b.run(v, 240, 0.6).low * hump(k, 0.25) * 0.5;
      }),
      0.55,
    ),
    0.05,
    0.3,
  );
}

/** Heavy cotton in a light wind: it fills, lies still, and slaps now and then. */
export function flap(seed) {
  const s = 14,
    r = random(seed),
    swell = wander(r, s - 1, 8),
    a = svf(),
    out = buffer(s);
  each(out, (t) => a.run(r.noise(), 260 + 380 * swell(t), 0.7).low * 0.13 * swell(t) ** 3);
  for (let t = 0.4; t < s - 0.6; t += r.range(0.35, 1.9)) {
    const body = svf(),
      edge = svf(),
      level = r.range(0.2, 0.8) * (0.4 + swell(t)),
      length = r.range(0.1, 0.22),
      pitch = r.range(150, 280);
    add(out, t, length, (_, k) => {
      const v = r.noise();
      return (body.run(v, pitch, 1.1).band + edge.run(v, 1100, 0.7).band * 0.12) * hump(k, 0.18) * level;
    });
  }
  return normal(loop(out), 0.5);
}

/** `dry` leaves are reeds: thinner, higher and more like straw. */
function foliage(seed, dry) {
  const s = 15,
    r = random(seed),
    swell = wander(r, s - 1, 7),
    a = svf(),
    hp = svf(),
    out = buffer(s);
  const bright = dry ? 3100 : 1900;
  each(out, (t) => a.run(r.noise(), bright * (0.75 + 0.5 * swell(t)), 0.6).band * (0.05 + swell(t) ** 2) * (dry ? 0.12 : 0.16));
  for (let t = 0.02; t < s - 0.05; t += r.range(0.002, dry ? 0.016 : 0.022)) {
    const f = bright * r.range(0.5, 1.5),
      level = r() ** 3 * swell(t) ** 2,
      one = svf();
    add(out, t, dry ? 0.011 : 0.016, (_, k) => one.run(r.noise(), f, 1.6).band * hump(k, 0.2) * level);
  }
  return normal(loop(each(out, (_, i) => hp.run(out[i], 450, 0.6).high)), 0.4);
}
export const leaves = (seed) => foliage(seed, false);
export const reeds = (seed) => foliage(seed, true);

/** Brings an echo to the same strength, whatever its length. */
function evenOut(out) {
  const k = 1 / Math.sqrt(out.reduce((sum, v) => sum + v * v, 0));
  for (let i = 0; i < out.length; i++) out[i] *= k;
  return fade(out, 0.0005);
}
function echo(seed, { seconds, dull, fall, first }) {
  const r = random(seed),
    lp = svf();
  const out = each(
    buffer(seconds),
    (t) => lp.run(r.noise(), dull * Math.exp(-t * 1.5) + 350, 0.6).low * Math.exp(-t * fall) * Math.min(1, t / 0.03) * 0.5,
  );
  for (const [t, level] of first) out[Math.round(t * RATE * r.range(0.95, 1.05))] += level;
  return evenOut(out);
}
/** A wide stone-walled square, for music and far-off sounds: early echoes, then a soft tail. */
export const square = (seed) =>
  echo(seed, {
    seconds: 2.3,
    dull: 3600,
    fall: 3.1,
    first: [
      [0.023, 0.5],
      [0.041, 0.38],
      [0.067, 0.3],
      [0.098, 0.22],
    ],
  });
/** A lane, a vault or a rock wall close by: dense, short and dull. */
export const lane = (seed) =>
  echo(seed, {
    seconds: 0.9,
    dull: 2400,
    fall: 8.5,
    first: [
      [0.007, 0.6],
      [0.012, 0.45],
      [0.019, 0.42],
      [0.031, 0.28],
    ],
  });

/** A lamp flame: only the soft flutter of air, no snaps. */
export function lamp(seed) {
  const r = random(seed),
    out = buffer(9),
    noise = pink(r),
    flutter = wander(r, 8, 7),
    low = svf(),
    high = svf();
  each(out, (t) => high.run(low.run(noise(), 300 + 180 * flutter(t), 0.7).low, 130, 0.7).high * (0.2 + 0.8 * flutter(t) ** 2));
  return normal(loop(out), 0.35);
}

/** Wood burning in a clay bread oven: a low flutter with dry, irregular snaps. */
export function oven(seed) {
  const s = 11,
    r = random(seed),
    out = buffer(s),
    noise = pink(r),
    flutter = wander(r, s - 1, 9),
    a = svf(),
    hp = svf();
  each(out, (t) => hp.run(a.run(noise(), 340 + 260 * flutter(t), 0.8).low, 120, 0.7).high * (0.1 + 0.14 * flutter(t)));
  for (let t = 0.05; t < s - 0.05; t += -Math.log(1 - r()) * 0.11) {
    const size = r() ** 3,
      f = r.range(900, 3600),
      band = svf();
    add(out, t, r.range(0.004, 0.018), (_, k) => band.run(r.noise(), f, 1.6).band * (0.08 + size * 0.7) * Math.exp(-4 * k));
  }
  return normal(loop(out), 0.55);
}

/** Two notes between the teeth: a slide up, a gap, and a longer slide that falls at the end. */
export function whistle(seed) {
  const breath = svf(),
    r = random(seed);
  let phase = 0;
  return fade(
    normal(
      each(buffer(1.0), (t) => {
        const second = t > 0.27,
          q = second ? (t - 0.27) / 0.62 : t / 0.2;
        if (q > 1) return 0;
        phase += (TAU * (second ? 1750 + 750 * hump(q, 0.35) : 1500 + 600 * q)) / RATE;
        return hump(q, second ? 0.3 : 0.4) * (0.75 * Math.sin(phase) + breath.run(r.noise(), 2200, 3).band * 0.12);
      }),
      0.5,
    ),
    0.004,
  );
}
