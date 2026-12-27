import { getLanguage } from '../ui/text.js';
import table from './spoken.json' with { type: 'json' };

/** Voices that stand in for others, and how much higher or lower they sound then. */
const LIKE = { young: ['man', 1.05], grandmother: ['woman', 0.92] };
const OWN = 0.035; // how far the voices of two strangers lie apart
const KEPT = 40; // recordings that stay in memory
const buffers = new Map();

/** The name of a line in public/voices. */
export function keyOf(text) {
  let n = 2166136261;
  for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 16777619);
  return (n >>> 0).toString(36);
}

/**
 * speaker: place and id of somebody with words of their own; voice: which kind it is otherwise; seed: tells strangers apart.
 * Returns { path, seconds, rate }, or null for a line that nobody has recorded.
 */
function find(text, { speaker, voice = 'man', seed = 0 } = {}) {
  const lang = getLanguage(),
    key = keyOf(text),
    takes = table[lang]?.[key];
  if (!takes) return null;
  const [like, bend] = LIKE[voice] ?? [voice, 1],
    own = takes[speaker] ? speaker : null,
    who = own ?? (takes[like] ? like : Object.keys(takes)[0]);
  const rate = own || who !== like ? 1 : bend * (1 + OWN * (((seed * 7) % 11) / 5 - 1));
  return { path: `voices/${lang}/${key}-${who}.mp3`, seconds: takes[who] / rate, rate };
}

/** How long somebody takes to say a line; 0 if it has not been recorded. */
export const secondsOf = (text, who) => find(text, who)?.seconds ?? 0;

const LATE = 4; // seconds a line may take to arrive; without sound the tale goes on all the same

/** Whether a line that somebody began t seconds ago has been read and heard. ctx.spokenTo knows when a voice really ends. */
export const isOver = (ctx, t, text, least, pause) =>
  t > Math.max(least, secondsOf(text) + pause) && (!ctx.spokenTo?.() || t > secondsOf(text) + LATE);

/** The recording of a line as { buffer, rate }, or null. Asking early makes sure that it is there in time. */
export async function recording(ac, text, who) {
  const found = find(text, who);
  if (!found) return null;
  const { path, rate } = found;
  if (!buffers.has(path)) {
    buffers.set(
      path,
      fetch(path)
        .then((answer) => (answer.ok ? answer.arrayBuffer() : Promise.reject(new Error(answer.statusText))))
        .then((data) => ac.decodeAudioData(data)),
    );
    if (buffers.size > KEPT) buffers.delete(buffers.keys().next().value);
  }
  try {
    return { buffer: await buffers.get(path), rate };
  } catch {
    buffers.delete(path); // without a connection the wordless voice of speech.js takes over
    return null;
  }
}
