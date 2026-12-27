import { RATE, buffer, fade, hump, normal, random, svf } from './dsp.js';

/** The first three resonances of each vowel, in Hz, for a grown man. */
const VOWELS = { a: [690, 1180, 2450], e: [500, 1720, 2480], i: [330, 2080, 2700], o: [470, 900, 2400], u: [360, 800, 2300] };
/**
 * pitch in Hz, size of the throat (a smaller one lifts every resonance), seconds for a syllable, breath in the tone, how much
 * the pitch moves, and the trembling of old age.
 */
export const VOICES = {
  man: { pitch: 112, throat: 1, pace: 0.165, air: 0.05, melody: 0.16, shake: 0 },
  young: { pitch: 132, throat: 1.04, pace: 0.15, air: 0.05, melody: 0.18, shake: 0 },
  elder: { pitch: 104, throat: 0.98, pace: 0.195, air: 0.11, melody: 0.13, shake: 0.01 },
  woman: { pitch: 192, throat: 1.15, pace: 0.16, air: 0.08, melody: 0.18, shake: 0 },
  grandmother: { pitch: 172, throat: 1.12, pace: 0.19, air: 0.13, melody: 0.15, shake: 0.012 },
  child: { pitch: 258, throat: 1.3, pace: 0.155, air: 0.08, melody: 0.2, shake: 0 },
};
const LONGEST = 40; // syllables: nobody listens to a murmur for more than about seven seconds

/** Uzbek o' is a letter of its own, close to u; y counts as a vowel only where nothing else does. */
const vowelOf = (letters) => {
  if (/^o[ʻ']/.test(letters)) return 'u';
  return letters[0] === 'y' ? 'i' : letters[0];
};

/** The melody of a line of text: syllables with their vowels, the pauses of its commas and stops, and its questions. */
function melodyOf(text) {
  const phrases = [];
  for (const [, words, mark] of text.toLowerCase().matchAll(/([^.,;:!?…]+)([.,;:!?…]*)/g)) {
    const syllables = words
      .trim()
      .split(/\s+/)
      .flatMap((word) => {
        const groups = word.match(/o[ʻ']|[aeiou]+|(?<![aeiou])y(?![aeiou])/g) ?? (/[a-z]/.test(word) ? ['e'] : []);
        return groups.map((letters, i) => ({ vowel: vowelOf(letters), first: i === 0 }));
      });
    if (syllables.length) phrases.push({ syllables, asks: mark.includes('?'), calls: mark.includes('!'), stops: /[.!?…]/.test(mark) });
  }
  let left = LONGEST;
  return phrases.filter(({ syllables }) => {
    const fits = left > 0;
    left -= syllables.length;
    return fits;
  });
}

const mix = (a, b, k) => a + (b - a) * k;

/**
 * A soft voice without words, as one hears people talk through a curtain. heat 0 is calm; 1 speaks faster, higher and louder.
 * The syllables run into each other: only a dip marks where a consonant would be.
 */
export function speak({ text, voice = 'man', seed = 1, heat = 0 }) {
  const { pitch, throat, pace, air, melody, shake } = VOICES[voice] ?? VOICES.man,
    r = random(seed);
  const own = pitch * r.range(0.93, 1.08) * (1 + 0.14 * heat),
    size = throat * r.range(0.97, 1.03);
  const plan = [];
  let at = 0.03;
  for (const { syllables, asks, calls, stops } of melodyOf(text)) {
    const count = syllables.length,
      lively = melody * (1 + 0.5 * heat + (calls ? 0.3 : 0));
    syllables.forEach(({ vowel, first }, i) => {
      const last = i === count - 1,
        k = count > 1 ? i / (count - 1) : 1,
        accent = first ? r.range(0.3, 1) : r.range(0, 0.35);
      const line = 1 + lively * (0.45 - 0.9 * k) + lively * 0.55 * accent;
      const seconds = pace * r.range(0.78, 1.2) * (last ? 1.45 : 1) * (1 - 0.18 * heat);
      const end = asks && last ? 1 + lively * 1.1 : line - (last ? lively * 0.35 : 0);
      plan.push({ at, seconds, from: own * line, to: own * end, vowel: VOWELS[vowel], loud: 0.6 + 0.4 * accent, last, first: i === 0 });
      at += seconds;
    });
    at += (stops ? 0.42 : 0.17) * r.range(0.8, 1.25) * (1 - 0.4 * heat);
  }
  const out = buffer(at + 0.1),
    throats = VOWELS.a.map(() => svf()),
    dull = svf(),
    hush = svf(),
    low = svf();
  let phase = 0,
    noise = 0;
  plan.forEach((now, n) => {
    const next = now.last ? now : plan[n + 1],
      begin = Math.round(now.at * RATE),
      count = Math.round(now.seconds * RATE);
    let shape = now.vowel,
      f = now.from;
    for (let i = 0; i < count && begin + i < out.length; i++) {
      const k = i / count,
        t = (begin + i) / RATE;
      if (i % 32 === 0) {
        shape = now.vowel.map((v, j) => mix(v, next.vowel[j], hump(Math.max(0, k - 0.55) / 0.9, 0.5)) * size);
        f = mix(now.from, now.last ? now.to : next.from, k * k) * (1 + shake * Math.sin(t * 34) + 0.006 * Math.sin(t * 27));
      }
      phase = (phase + f / RATE) % 1;
      noise = noise * 0.55 + r.noise() * 0.45;
      const rise = Math.min(1, k / (now.first ? 0.3 : 0.22) + (now.first ? 0 : 0.35));
      const swell = rise * (now.last ? 1 - k * k : 1 - (0.55 * Math.max(0, k - 0.72)) / 0.28);
      const cords = (1 - phase) ** 2 - 0.333 + noise * (air + 0.05 * (1 - swell));
      const v =
        throats[0].run(cords, shape[0], 4.5).band +
        throats[1].run(cords, shape[1], 7).band * 0.42 +
        throats[2].run(cords, shape[2], 8).band * 0.12;
      out[begin + i] += v * swell * now.loud;
    }
  });
  for (let i = 0; i < out.length; i++) out[i] = low.run(hush.run(dull.run(out[i], 1750, 0.6).low, 3000, 0.6).low, 95, 0.7).high;
  return fade(normal(out, 0.5), 0.02, 0.06);
}

/** Many people talking a little way off: each voice hums phrases with its own pitch and pace. Returned before its loop is closed. */
export function murmur(seconds, seed, voices) {
  const out = buffer(seconds),
    r = random(seed),
    list = Object.values(VOWELS);
  for (let v = 0; v < voices; v++) {
    const base = r.range(92, 215),
      level = r.range(0.35, 1),
      f1 = svf(),
      f2 = svf();
    let phase = r(),
      noise = 0;
    for (let t = r() * 2; t < seconds; t += r.range(0.25, 2.2)) {
      const syllables = Math.round(r.range(3, 11)),
        pace = r.range(0.13, 0.21),
        rise = r.range(-0.12, 0.1);
      for (let n = 0; n < syllables && t < seconds; n++) {
        const [low, high] = r.pick(list),
          length = pace * r.range(0.7, 1.5),
          stress = r.range(0.45, 1),
          bend = r.range(-0.08, 0.08);
        const first = Math.round(t * RATE),
          count = Math.min(out.length - first, Math.round(length * RATE)),
          airy = r.range(0.02, 0.12);
        for (let i = 0; i < count; i++) {
          const k = i / count;
          phase = (phase + (base * (1 + (rise * (n + k)) / syllables + bend * k)) / RATE) % 1;
          noise = noise * 0.6 + r.noise() * 0.4;
          const cords = (1 - phase) ** 2 - 0.33 + noise * airy;
          out[first + i] += (f1.run(cords, low, 5).band + f2.run(cords, high, 8).band * 0.45) * hump(k, 0.3) * stress * level;
        }
        t += length;
      }
    }
  }
  return out;
}
