import { SCALES, pitch } from './recipes/instruments.js';

/** The tune of the whole road, in [step, beats]. Every place takes it up where the one before let it go. */
const ASKING = [
  [4, 2],
  [5, 1],
  [4, 1],
  [3, 2],
  [2, 1],
  [3, 1],
  [4, 4],
];
const RESTING = [
  [2, 1],
  [3, 1],
  [2, 1],
  [1, 1],
  [0, 4],
];
const HIGH = [
  [7, 2],
  [6, 1],
  [7, 1],
  [8, 2],
  [7, 1],
  [5, 1],
  [4, 4],
];
/** Broken chords under a long line, in half beats. */
const RIPPLES = [
  [0, 2, 4, 2],
  [-1, 1, 3, 1],
  [0, 3, 5, 3],
  [0, 2, 4, 2],
];

/** The close of the road, for lute and flute: down to the tonic that everything before has been waiting for. */
const CLOSE = {
  lute: RESTING,
  ney: [
    [2, 2],
    [1, 2],
    [0, 9],
  ],
};

const EIGHT = { beats: 8, low: [0, 3, 4], rim: [2, 6], brush: [5, 7] };
const TEN = { beats: 10, low: [0, 4, 5], rim: [2, 7, 9], brush: [3, 8] };

/**
 * One arc of about three minutes in six parts of 22 to 27 seconds. `beat` is in seconds, everything else in beats.
 *   lute, ney   lines: { at, notes, loud, slow }   slow stretches the beats
 *   ripples     { to, loud }   from the beginning to this beat
 *   drum        [{ round, from, to, loud: [first, last] }]
 *   drone       how strongly the low reeds hold the tonic and the note below it
 */
const PARTS = {
  // morning: the lute alone tells the tune, and the flute answers from the road
  tashkent: {
    scale: 'nawruz',
    beat: 0.52,
    drone: [0.02, 0],
    lute: [
      { at: 1, notes: ASKING },
      { at: 14, notes: RESTING },
      { at: 23, notes: ASKING, loud: 1.1 },
    ],
    ney: [
      {
        at: 35,
        notes: [
          [4, 2],
          [5, 1],
          [6, 1],
          [4, 8],
        ],
      },
    ],
  },
  // water: broken chords that never stand still
  river: {
    scale: 'rast',
    beat: 0.5,
    drone: [0.03, 0],
    ripples: { to: 44, loud: 0.42 },
    ney: [
      { at: 5, notes: ASKING, slow: 1.6 },
      {
        at: 27,
        notes: [
          [5, 2],
          [4, 2],
          [3, 2],
          [2, 9],
        ],
        slow: 1.3,
      },
    ],
  },
  // emptiness: one flute, and long rests
  steppe: {
    scale: 'nawruz',
    beat: 0.9,
    drone: [0.05, 0],
    lute: [
      { at: 0, notes: [[0, 1]], loud: 0.6 },
      { at: 12, notes: [[0, 1]], loud: 0.6 },
      { at: 23, notes: [[-3, 1]], loud: 0.5 },
    ],
    ney: [
      {
        at: 1,
        notes: [
          [2, 3],
          [3, 1],
          [4, 5],
        ],
      },
      {
        at: 13,
        notes: [
          [7, 3],
          [6, 1],
          [5, 1],
          [4, 6],
        ],
      },
    ],
  },
  // night: the tune low and close, a hand brushing the drum
  inn: {
    scale: 'ushshaq',
    beat: 0.67,
    drone: [0.025, 0],
    lute: [
      { at: 0, notes: ASKING, loud: 0.7 },
      { at: 14, notes: RESTING, loud: 0.65 },
      {
        at: 25,
        notes: [
          [3, 2],
          [2, 2],
          [1, 2],
          [0, 6],
        ],
        loud: 0.6,
      },
    ],
    drum: [{ round: { beats: 8, low: [0], rim: [], brush: [5, 7] }, from: 8, to: 32, loud: [0.35, 0.35] }],
  },
  // the gorge: the drum comes nearer and the tune climbs
  pass: {
    scale: 'ushshaq',
    beat: 0.42,
    drone: [0.055, 0.03],
    lute: [
      {
        at: 0,
        notes: [
          [0, 1],
          [0, 1],
          [1, 1],
          [0, 1],
          [2, 1],
          [1, 1],
          [0, 4],
        ],
        loud: 0.8,
      },
      {
        at: 10,
        notes: [
          [2, 1],
          [2, 1],
          [3, 1],
          [2, 1],
          [4, 1],
          [3, 1],
          [2, 4],
        ],
        loud: 0.9,
      },
      {
        at: 20,
        notes: [
          [4, 1],
          [4, 1],
          [5, 1],
          [4, 1],
          [6, 1],
          [5, 1],
          [4, 4],
        ],
      },
      {
        at: 30,
        notes: [
          [4, 1],
          [5, 1],
          [6, 1],
          [5, 1],
          [6, 1],
          [7, 1],
          [6, 2],
          [7, 1],
          [8, 1],
        ],
      },
      {
        at: 40,
        notes: [
          [7, 1],
          [7, 1],
          [8, 1],
          [7, 1],
          [6, 1],
          [7, 1],
          [7, 6],
        ],
        loud: 1.2,
      },
    ],
    drum: [{ round: TEN, from: 0, to: 50, loud: [0.35, 0.85] }],
  },
  // arrival: only here are lute, flute and drum heard together
  samarkand: {
    scale: 'rast',
    beat: 0.48,
    drone: [0.06, 0],
    ripples: { to: 38, loud: 0.3 },
    lute: [
      { at: 0, notes: HIGH, loud: 1.2 },
      { at: 13, notes: ASKING, loud: 1.1 },
      { at: 26, notes: HIGH, loud: 1.2 },
      { at: 38, notes: CLOSE.lute },
    ],
    ney: [
      { at: 0, notes: HIGH },
      {
        at: 20,
        notes: [
          [4, 2],
          [5, 1],
          [6, 1],
          [7, 6],
        ],
      },
      { at: 38, notes: CLOSE.ney },
    ],
    drum: [{ round: EIGHT, from: 0, to: 40, loud: [0.8, 0.95] }],
  },
  // the great arch, for those who came by the road: the lute asks once more, and the others come in to answer
  arch: {
    scale: 'rast',
    beat: 0.48,
    drone: [0.05, 0],
    lute: [
      { at: 2, notes: ASKING, loud: 0.9 },
      { at: 16, notes: HIGH, loud: 0.9 },
      { at: 28, notes: ASKING },
      { at: 40, notes: CLOSE.lute },
    ],
    ney: [
      { at: 15, notes: HIGH },
      {
        at: 28,
        notes: [
          [4, 2],
          [5, 1],
          [6, 1],
          [7, 7],
        ],
      },
      { at: 40, notes: CLOSE.ney },
    ],
    drum: [
      { round: { beats: 4, low: [0], rim: [], brush: [] }, from: 0, to: 16, loud: [0.55, 0.6] },
      { round: EIGHT, from: 16, to: 40, loud: [0.45, 0.9] },
    ],
  },
};

const range = (a, b) => a + Math.random() * (b - a);

function luteLine(score, { beat, scale }, { at, notes, loud = 1 }) {
  let now = at;
  notes.forEach(([step, beats], i) => {
    const strength = loud * (i === 0 ? 0.85 : range(0.5, 0.68)),
      when = now * beat + range(0, 0.02);
    score.push({ at: when, play: 'lute', f: pitch(step, scale), loud: strength });
    // the lower string sounds along where a phrase begins and where it rests
    if (i === 0 || i === notes.length - 1) {
      score.push({ at: when + 0.02, play: 'lute', f: pitch(step >= 4 ? 0 : -3, scale), loud: strength * 0.5 });
    }
    now += beats;
  });
}

function chords(score, { beat, scale }, { to, loud }) {
  for (let half = 0; half < to * 2; half++) {
    const chord = RIPPLES[Math.floor(half / 16) % RIPPLES.length],
      strength = half % 4 === 0 ? 1 : range(0.55, 0.75);
    score.push({ at: (half / 2) * beat + range(0, 0.012), play: 'lute', f: pitch(chord[half % 4], scale), loud: loud * strength });
  }
}

function drumming(score, { beat }, { round, from, to, loud: [first, last] }) {
  for (let bar = from; bar < to; bar += round.beats) {
    const loud = first + (last - first) * ((bar - from) / (to - from));
    for (const [play, level] of [
      ['low', 1],
      ['rim', 0.55],
      ['brush', 0.45],
    ]) {
      for (const at of round[play]) {
        score.push({ at: (bar + at) * beat + range(0, 0.01), play, loud: loud * level * range(0.88, 1.05) });
      }
    }
  }
}

/** The part of a place, or of the 'arch': { score: [{ at, play, … }], seconds, drone }. null for a place that is not on the road. */
export function tourPart(place) {
  const part = PARTS[place],
    score = [];
  if (!part) return null;
  const key = { beat: part.beat, scale: SCALES[part.scale] };
  for (const line of part.lute ?? []) luteLine(score, key, line);
  for (const { at, notes, slow = 1 } of part.ney ?? []) {
    const line = notes.map(([step, beats], i) => [pitch(step + 7, key.scale), beats * key.beat * slow, i ? 'slide' : '']);
    score.push({ at: at * key.beat, play: 'ney', notes: line });
  }
  if (part.ripples) chords(score, key, part.ripples);
  for (const rounds of part.drum ?? []) drumming(score, key, rounds);
  const length = ({ notes }) => (notes ? notes.reduce((sum, [, seconds]) => sum + seconds, 0) : 1.5);
  return {
    score: score.sort((a, b) => a.at - b.at),
    drone: part.drone,
    seconds: Math.max(...score.map((note) => note.at + length(note))),
  };
}
