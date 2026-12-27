import { SCALES, LUTE_NOTES, pitch } from './recipes/instruments.js';
import { tourPart } from './tour.js';

const range = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const AHEAD = 1.2; // seconds that are handed to the audio clock at a time
const PAUSED = 0.6; // seconds without a look that mean a menu was open
const REST = [95, 230]; // seconds of nothing between two pieces
const RHYTHMS = [
  [2, 1, 1],
  [1, 1, 2],
  [3, 1],
  [1, 1, 1, 1],
  [2, 2],
  [1, 2, 1],
];
/** Beats of a round on the frame drum: low in the middle, dry at the rim, a brush of the hand. */
const ROUNDS = [
  { beats: 6, low: [0, 3.5], rim: [2, 5], brush: [1, 4] },
  { beats: 8, low: [0, 3, 4], rim: [2, 6], brush: [5, 7] },
  { beats: 10, low: [0, 4, 5], rim: [2, 7, 9], brush: [3, 8] },
];

/** Walks up and down the scale from `from` and comes to rest on `to`, one step at a time with a small leap now and then. */
function walk(count, from, to, [low, high]) {
  const steps = [from];
  for (let i = 1; i < count; i++) {
    const left = count - i,
      now = steps.at(-1),
      pull = Math.sign(to - now) * (Math.abs(to - now) >= left ? 1 : 0);
    const move = pull || pick([-1, -1, 1, 1, 1, 2, -2, 0]);
    steps.push(Math.min(high, Math.max(low, now + move)));
  }
  steps[count - 1] = to;
  return steps;
}

/** Notes with their beats: [step, beats]. */
function motif(from, to, span, bars = 2) {
  const beats = Array.from({ length: bars }, () => pick(RHYTHMS)).flat(),
    steps = walk(beats.length, from, to, span);
  return steps.map((step, i) => [step, beats[i] + (i === steps.length - 1 ? 2 : 0)]);
}
/** The same thing told again, with another end and one note changed on the way. */
function vary(notes, to) {
  const at = 1 + Math.floor(Math.random() * Math.max(1, notes.length - 2));
  return notes.map(([step, beats], i) => {
    if (i === notes.length - 1) return [to, beats];
    return i === at ? [step + pick([-1, 1]), beats] : [step, beats];
  });
}
const beatsOf = (notes) => notes.reduce((sum, [, beats]) => sum + beats, 0);

/**
 * One short piece as a list of { at, play, … }, in seconds from its beginning. kind is
 *   'reed'   the flute alone, two or three long lines
 *   'pair'   lute and flute, without a beat
 *   'round'  lute and drum
 * All three together are kept for the end of the road.
 */
export function compose(kind) {
  const scale = pick(Object.values(SCALES)),
    beat = kind === 'round' ? range(0.36, 0.46) : range(0.42, 0.56),
    score = [];
  let now = 0;

  function lute(notes, { loose = 0.05, strength = 1 } = {}) {
    let at = now;
    notes.forEach(([step, beats], i) => {
      const loud = strength * (i === 0 ? 0.85 : range(0.45, 0.7));
      score.push({ at, play: 'lute', f: pitch(step, scale), loud });
      // the lower string sounds along where a phrase begins and where it rests
      if (i === 0 || i === notes.length - 1) {
        score.push({ at: at + 0.02, play: 'lute', f: pitch(step >= 4 ? 0 : -3, scale), loud: loud * 0.5 });
      }
      at += beat * beats * (1 + range(-loose, loose));
    });
    return at - now;
  }
  function reed(notes, slow = 2.3) {
    const line = notes.map(([step, beats], i) => [
      pitch(step + 7, scale),
      beat * beats * slow,
      i ? pick(['slide', 'slide', 'turn', '']) : '',
    ]);
    score.push({ at: now, play: 'ney', notes: line });
    return line.reduce((sum, [, seconds]) => sum + seconds, 0);
  }
  function drum(seconds, round, loud) {
    const count = Math.round(seconds / beat / round.beats);
    for (let bar = 0; bar < count; bar++) {
      for (const [play, level] of [
        ['low', 1],
        ['rim', 0.55],
        ['brush', 0.4],
      ]) {
        for (const at of round[play]) {
          if (play !== 'low' && Math.random() < 0.22) continue;
          score.push({ at: now + (bar * round.beats + at) * beat + range(0, 0.012), play, loud: loud * level * range(0.8, 1.05) });
        }
      }
    }
  }

  if (kind === 'reed') {
    const homes = [pick([4, 3]), pick([2, 4]), 0];
    homes.slice(Math.random() < 0.4 ? 1 : 0).forEach((home, i) => {
      now += reed(motif(pick([4, 7, 2]) - i, home, [0, 8], 1), range(2.6, 3.4)) + range(1.6, 3.4);
    });
    return { score, seconds: now };
  }

  now += lute([[0, 3], ...motif(2, pick([4, 3]), [-1, 5], 1)], { loose: 0.14 }) + range(0.6, 1.4);
  now += lute(motif(4, 0, [-2, 6], 2), { loose: 0.12 }) + range(0.8, 1.6);
  if (kind === 'pair') {
    now += reed(motif(4, 3, [2, 8], 1)) + range(0.2, 0.8);
    now += lute(motif(5, 4, [1, 8], 2), { loose: 0.1 }) + range(0.5, 1.2);
    now += reed(motif(3, 0, [0, 5], 1), 2.6) + 0.4;
  } else {
    const round = pick(ROUNDS),
      first = motif(pick([0, 2, 4]), pick([4, 3]), [-1, 6], 2),
      high = motif(4, 7, [3, 9], 2);
    const tunes = [first, vary(first, 0), high, vary(high, 4), vary(first, 0)];
    tunes.forEach((tune, i) => {
      // every tune fills whole rounds of the drum
      const seconds = Math.ceil(beatsOf(tune) / round.beats) * round.beats * beat;
      lute(tune, { loose: 0.015, strength: 0.9 });
      drum(seconds, round, i === 0 ? 0.45 : i === tunes.length - 1 ? 0.55 : 0.8);
      now += seconds;
    });
  }
  now += lute(
    [
      [2, 2],
      [1, 1],
      [0, 4],
    ],
    { loose: 0.12, strength: 0.8 },
  );
  return { score: score.sort((a, b) => a.at - b.at), seconds: now };
}

/** Begins a piece now and then and lets it end. Nothing repeats, and most of the time nobody plays. */
export function createMusic(mixer, ask) {
  const reeds = [0, 1].map((index) => mixer.steady('drone', { index, pan: index ? 0.35 : -0.35, to: 'music' }));
  let piece = null,
    begin = null,
    stage = null,
    guided = null,
    closing = false,
    seen = null;

  function lute(f, when, loud, at) {
    const index = LUTE_NOTES.reduce((best, n, i) => (Math.abs(Math.log(f / n)) < Math.abs(Math.log(f / LUTE_NOTES[best])) ? i : best), 0);
    const where = at
      ? { at, near: 2.4, rolloff: 1.2, exact: true, echo: 0.25, level: loud * 0.5 }
      : { pan: -0.12, echo: 0.55, level: loud * 0.24 };
    mixer.play('lute', when, { ...where, index, rate: f / LUTE_NOTES[index], to: 'music' });
  }
  const DRUM = { low: ['drumLow', 0.24], rim: ['drumRim', 0.13], brush: ['drumBrush', 0.12] };

  function start(kind, when, at = null) {
    stage = at;
    perform(compose(kind), when);
  }
  function perform({ score, seconds }, when) {
    piece = { score, begins: when, ends: when + seconds, next: 0 };
    for (const note of score.filter(({ notes }) => notes)) {
      ask('ney', note.notes, Math.floor(Math.random() * 1e6)).then((buffer) => {
        note.buffer = buffer;
      });
    }
  }

  /** One part of the tune of the road, or silence. */
  function road(t, name) {
    const part = name && tourPart(name);
    piece = stage = null;
    seen = t;
    begin = t + range(...REST);
    reeds.forEach((reed, i) => reed.level(part ? part.drone[i] : 0, t, part ? 2 : 1));
    if (part) perform(part, t + 0.6);
  }

  /** Behind a menu nobody plays, and afterwards the piece goes on where it was. */
  function catchUp(t) {
    const gap = t - (seen ?? t);
    seen = t;
    if (!piece || gap < PAUSED) return;
    piece.begins += gap;
    piece.ends += gap;
  }

  function hand(note, when) {
    if (note.play === 'lute') lute(note.f, when, note.loud, stage);
    else if (note.play === 'ney') note.buffer && mixer.play(note.buffer, when, { level: 0.075, pan: 0.2, echo: 0.9, to: 'music' });
    else mixer.play(DRUM[note.play][0], when, { level: DRUM[note.play][1] * note.loud, pan: 0.05, echo: 0.35, to: 'music' });
  }

  return {
    /**
     * t is the audio clock. willing 0..1: how well music suits this moment; kinds: which pieces do; player: the hands of a lute
     * player nearby, who does not wait as long.
     */
    update(t, { willing, kinds, player }) {
      begin ??= t + range(25, 50);
      catchUp(t);
      if (piece) {
        const { score, begins } = piece;
        while (piece.next < score.length && begins + score[piece.next].at < t + AHEAD) {
          const note = score[piece.next++];
          hand(note, Math.max(t, begins + note.at));
        }
        if (t < piece.ends) return;
        piece = null;
        if (closing) {
          closing = false;
          reeds.forEach((reed) => reed.level(0, t, 3));
        }
        begin = t + (player ? range(12, 30) : range(...REST));
        return;
      }
      if (player && begin > t + 30) begin = t + range(2, 8);
      if (t < begin) return;
      if (player) start('pair', t + 0.5, player);
      else if (willing > Math.random()) start(pick(kinds), t + 0.8);
      else begin = t + 20;
    },
    /** A piece for a special moment, unless one is being played. */
    answer(t, kind) {
      if (!piece) start(kind, t + 0.4);
    },
    /** Plays what the guided flight has for this place. null ends it; what sounds may ring out. */
    guide(t, place) {
      if (place === guided) return;
      guided = place;
      closing = false;
      road(t, place);
    },
    /** The end of the road: whatever is being played gives way. The guided flight has the same close of its own. */
    arrive(t) {
      if (guided) return;
      closing = true;
      road(t, 'arch');
    },
    get closing() {
      return closing;
    },
    get playing() {
      return !!piece;
    },
    /** Two notes for something found, one step further up the scale each time. */
    twoNotes(t, step) {
      lute(pitch(step), t, 1.05);
      lute(pitch(step + 2), t + 0.16, 0.6);
    },
  };
}
