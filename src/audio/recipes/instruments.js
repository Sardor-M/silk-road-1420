import { RATE, TAU, add, buffer, fade, hump, normal, puff, random, ring, svf } from '../dsp.js';

export const TONIC = 146.8; // D3

/**
 * Three scales in the intervals Safi al-Din al-Urmawi wrote down in the 13th century, in cents. Several steps sit a comma beside
 * the ones of a piano.
 */
export const SCALES = {
  nawruz: [0, 180, 294, 498, 702, 882, 996],
  rast: [0, 204, 384, 498, 702, 882, 996],
  ushshaq: [0, 204, 408, 498, 702, 906, 996],
};
/** Frequency of a step of a scale. 0 is the tonic, 7 the octave above, -1 the note below. */
export function pitch(step, scale = SCALES.nawruz) {
  const octave = Math.floor(step / 7);
  return TONIC * 2 ** (octave + scale[step - octave * 7] / 1200);
}

/** Long-necked lute with two gut strings: a plucked string model, both strings a hair apart, in a small wooden body. */
export function pluck(f, seed) {
  const r = random(seed),
    out = buffer(3.2);
  for (const [detune, late, level] of [
    [1, 0, 1],
    [1.0022, 0.004, 0.6],
  ]) {
    const period = RATE / (f * detune),
      n = Math.floor(period - 0.5),
      part = period - 0.5 - n;
    const line = new Float32Array(n + 1),
      raw = new Float32Array(n + 1);
    // a soft fingertip: smoothed noise, plucked a fifth of the way along the string
    const spot = Math.max(1, Math.round(n * 0.21));
    let y = 0;
    for (let i = 0; i <= n; i++) {
      y += (r.noise() - y) * 0.42;
      raw[i] = y;
    }
    for (let i = 0; i <= n; i++) line[i] = raw[i] - raw[(i - spot + n + 1) % (n + 1)] * 0.8;
    const loss = 10 ** (-3 / (f * 2.6)),
      tune = (1 - part) / (1 + part); // falls 60 dB in 2.6 s
    let p = 0,
      old = 0,
      passed = 0,
      before = 0;
    for (let i = Math.round(late * RATE); i < out.length; i++) {
      const x = line[p],
        damped = loss * (0.5 * x + 0.5 * old);
      old = x;
      passed = tune * (damped - passed) + before;
      before = damped;
      line[p] = passed;
      p = (p + 1) % n;
      out[i] += x * level;
    }
  }
  const low = svf(),
    mid = svf(),
    top = svf(),
    still = svf();
  for (let i = 0; i < out.length; i++) {
    const x = out[i];
    const body = x * 0.62 + low.run(x, 210, 2.5).band * 0.4 + mid.run(x, 520, 2).band * 0.45;
    out[i] = still.run(top.run(body, 3400, 0.6).low, 60, 0.7).high;
  }
  ring(
    out,
    0,
    [
      [205, 0.1, 0.09],
      [118, 0.08, 0.07],
    ],
    0.003,
  );
  return fade(normal(out, 0.6), 0.002, 0.05);
}
/** The pitches that are made; those between are played by changing the speed a little. */
export const LUTE_NOTES = [-3, 0, 2, 4, 7, 9, 11].map((step) => pitch(step));

/**
 * End-blown reed flute: a warm, nearly pure tone inside a lot of breath.
 * notes: [frequency, seconds, how it arrives]; 'slide' glides from the note before, 'turn' touches a higher note first.
 */
export function ney(notes, seed) {
  const total = notes.reduce((sum, note) => sum + note[1], 0),
    out = buffer(total + 0.9),
    r = random(seed);
  const air = svf(),
    edge = svf(),
    low = svf();
  let phase = 0,
    i = 0,
    before = notes[0][0] * 0.97,
    drift = 0;
  notes.forEach(([f, length, how], index) => {
    const count = Math.round(length * RATE),
      first = index === 0,
      last = index === notes.length - 1,
      glide = how === 'slide' ? 0.2 : 0.07;
    for (let j = 0; j < count; j++, i++) {
      const t = j / RATE,
        k = j / count;
      drift += (r.noise() * 0.004 - drift) * 0.0006;
      const vibrato = Math.max(0, Math.min(1, (t - 0.55) / 0.8)),
        wave = TAU * 4.7 * t;
      const aim = how === 'turn' && t < 0.13 ? f * 1.12 : before + (f - before) * (1 - Math.exp((-3 * t) / glide));
      const now = aim * (1 + drift + 0.0085 * vibrato * Math.sin(wave));
      phase = (phase + now / RATE) % 1;
      const rise = first ? Math.min(1, t / 0.28) : 0.72 + 0.28 * Math.min(1, t / 0.18);
      const swell = rise * (last ? 1 - k ** 3 : 1 - 0.18 * hump(k, 0.9)),
        loud = swell * (0.86 + 0.14 * vibrato * Math.sin(wave + 1));
      const a = TAU * phase,
        tone = Math.sin(a) + 0.3 * Math.sin(2 * a + 0.4) + 0.13 * Math.sin(3 * a) + 0.035 * Math.sin(4 * a);
      const hiss = r.noise(),
        breath = air.run(hiss, now * 2, 2.2).band * 0.16 + edge.run(hiss, 2600, 0.8).band * 0.045;
      out[i] = low.run(tone * loud * 0.8 + breath * (0.35 + 0.65 * swell), 3800, 0.6).low;
    }
    before = f;
  });
  return fade(normal(out, 0.5), 0.05);
}

/** A frame drum of goatskin. Struck near the middle it sings low, at the rim it is dry and high, and the hand can brush it. */
export function drumLow(seed) {
  const r = random(seed),
    out = buffer(1.1),
    f = r.range(82, 87);
  add(out, 0, 1.0, (t) => Math.sin(TAU * f * (t + 0.0045 * (1 - Math.exp(-t * 35)))) * Math.exp(-t / 0.16) * Math.min(1, t / 0.003) * 0.9);
  ring(
    out,
    0,
    [
      [f * 1.59, 0.22, 0.4],
      [f * 2.14, 0.13, 0.28],
      [f * 2.65, 0.07, 0.18],
    ],
    0.003,
  );
  puff(out, r, 0, { freq: 520, level: 0.35, fall: 0.012, kind: 'low', attack: 0.002 });
  return fade(normal(out, 0.6), 0.001, 0.05);
}
export function drumRim(seed) {
  const r = random(seed),
    out = buffer(0.5),
    f = r.range(330, 355);
  ring(
    out,
    0,
    [
      [f, 0.5, 0.18],
      [f * 1.51, 0.34, 0.13],
      [f * 2.24, 0.2, 0.08],
      [f * 3.3, 0.08, 0.05],
    ],
    0.001,
  );
  puff(out, r, 0, { freq: 1900, level: 0.35, fall: 0.006 });
  return fade(normal(out, 0.5), 0.0008, 0.05);
}
export function drumBrush(seed) {
  const r = random(seed),
    out = buffer(0.4),
    skin = svf();
  add(out, 0, 0.3, (_, k) => skin.run(r.noise(), 850, 0.8).band * hump(k, 0.2) * 0.5);
  ring(
    out,
    0.01,
    [
      [172, 0.2, 0.12],
      [340, 0.1, 0.08],
    ],
    0.006,
  );
  return fade(normal(out, 0.35), 0.005, 0.05);
}
