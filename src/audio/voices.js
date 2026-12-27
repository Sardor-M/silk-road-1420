import { say as inLanguage } from '../explore/words.js';
import { SMALL_TALK } from './smalltalk.js';
import { recording } from './spoken.js';

const GUARDED = 0.6; // how much quieter the rest of the world gets while somebody talks to you
const OVERHEARD = 11; // metres within which talk between others is worth making out
const MOST = 2; // voices at the same time; more are only noise
const RECORDED = 1.3; // how loud a recording is beside the murmur of speech.js
const NEAR = { street: 1.3, you: 4 }; // metres of full strength; what is meant for you also reaches the camera behind you

/** Whoever talks to you in earnest, one person at a time. */
const YOURS = Symbol('talks to you');

/** Which kind of voice suits somebody's face and clothes. */
export function voiceOf({ parts = [], outfit = '', child = false } = {}) {
  const face = parts.find((part) => part.startsWith('head.'))?.slice(5) ?? '';
  if (child || face === 'child' || face === 'girl') return 'child';
  if (face === 'woman_old') return 'grandmother';
  if (face.startsWith('woman') || outfit === 'woman') return 'woman';
  if (face.startsWith('elder')) return 'elder';
  return outfit === 'scholar' ? 'young' : 'man';
}

/** Whoever talks to you, and those who talk to each other nearby. */
export function createVoices(mixer, ask) {
  const sounding = new Map(),
    asked = new Map();
  let line = 0,
    guarded = false,
    nextTalk = 0;

  function guard(t, on) {
    if (on === guarded) return;
    guarded = on;
    for (const name of ['bed', 'music']) mixer.bus[name].gain.setTargetAtTime(on ? GUARDED : 1, t, on ? 0.35 : 1.1);
  }

  function hush(t, who) {
    asked.delete(who);
    sounding.get(who)?.played.hush(t);
    sounding.delete(who);
  }
  /** Talk between others gives way to what is meant for you. */
  function hushStreet(t) {
    for (const [who, it] of [...sounding]) if (!it.toYou) hush(t, who);
  }
  /** Those who are still talking, the one who began first in front. */
  function talking(t) {
    for (const [who, { until }] of sounding) if (until <= t) sounding.delete(who);
    return [...sounding.keys()];
  }

  /**
   * at: a point, or none for a voice right in front of you. who: whoever speaks, because nobody says two things at once.
   * speaker: place and id of somebody with recordings of their own. A line that nobody has recorded is murmured without words.
   * toYou: the line is meant for you. While somebody talks to you in earnest, the street keeps quiet.
   */
  async function say({
    at,
    person,
    speaker,
    voice = person ? voiceOf(person) : 'man',
    text,
    heat = 0,
    level = 0.2,
    seed = 11 + (person?.id ?? 0),
    who = person ?? {},
    toYou = false,
  }) {
    if (who !== YOURS && sounding.has(YOURS) && talking(mixer.now()).includes(YOURS)) return;
    hush(mixer.now(), who);
    if (toYou) hushStreet(mixer.now());
    const mine = ++line;
    asked.set(who, mine);
    const spoken = await recording(mixer.ac, text, { speaker, voice, seed }),
      buffer = spoken?.buffer ?? (await ask('speak', { text, voice, heat, seed })),
      rate = spoken?.rate ?? 1;
    if (asked.get(who) !== mine) return;
    asked.delete(who);
    if (!buffer) return;
    const t = mixer.now(),
      others = talking(t);
    if (others.length >= MOST)
      hush(
        t,
        others.find((it) => it !== YOURS),
      );
    const where = at ? { at, near: toYou ? NEAR.you : NEAR.street, rolloff: 1.3, exact: true } : {};
    sounding.set(who, {
      toYou,
      played: mixer.play(buffer, t, { ...where, level: level * (spoken ? RECORDED : 1), rate, echo: 0.05, to: 'voices' }),
      until: t + buffer.duration / rate,
    });
  }
  function hushAll(t) {
    for (const who of new Set([...sounding.keys(), ...asked.keys()])) hush(t, who);
  }

  return {
    say,
    hush,
    hushAll,
    /** Whether a line meant for you is still being said, or on its way. */
    toYou: () => asked.has(YOURS) || talking(mixer.now()).includes(YOURS),
    /** Fetches a line that somebody is about to say. */
    expect({ text, person, speaker, voice = person ? voiceOf(person) : 'man' }) {
      void recording(mixer.ac, text, { speaker, voice });
    },
    /** The line somebody says to you. A new line cuts the old one short, and everybody else falls silent. */
    speak(t, { text, person, speaker, voice, at }) {
      hushAll(t);
      guard(t, true);
      return say({ text, at, person, speaker, voice, who: YOURS, toYou: true });
    },
    quiet(t) {
      hush(t, YOURS);
      guard(t, false);
    },
    /** People in conversation: one of the nearest two at a time, and only while nobody else is heard. */
    overhear(t, people, ear, foot) {
      if (guarded || asked.size || t < nextTalk || talking(t).length) return;
      const near = people
        .filter((p) => p.speaking && !p.company && !p.puppet)
        .map((p) => ({ p, d: Math.hypot(p.x - ear.x, p.z - ear.z) }))
        .filter(({ d }) => d < OVERHEARD)
        .sort((a, b) => a.d - b.d)
        .slice(0, 2);
      if (!near.length) return;
      const { p } = near[Math.floor(Math.random() * near.length)],
        text = inLanguage(SMALL_TALK[Math.floor(Math.random() * SMALL_TALK.length)]);
      nextTalk = t + 1.5 + text.length / 11 + Math.random() * 3;
      void say({ text, at: { x: p.eyes.x, y: p.eyes.y, z: p.eyes.z }, person: p, level: foot ? 0.1 : 0.07 });
    },
  };
}
