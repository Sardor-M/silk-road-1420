import { RATE } from './dsp.js';
import { createMixer } from './mixer.js';
import { volume } from './volume.js';

/** Remembers for this tab that the visitor has clicked and heard something. */
const HEARD = 'sound-heard';
const GESTURES = ['pointerup', 'click', 'keydown'];
let engine = null;

/** The one audio context of the page, its mixer and the worker that computes samples. The map and the place share it. */
export function soundEngine({ binaural = true } = {}) {
  engine ??= createEngine(binaural);
  return engine;
}

/** Calls back at the visitor's first click or key, before which browsers keep a page silent. */
export function onFirstTouch(tell) {
  const heard = (e) => {
    if (e.type === 'keydown' && ['Escape', 'Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
    forget();
    tell();
  };
  const forget = () => GESTURES.forEach((type) => removeEventListener(type, heard, true));
  GESTURES.forEach((type) => addEventListener(type, heard, true));
  return forget;
}

function createEngine(binaural) {
  const samples = [],
    answers = new Map(),
    waiting = [];
  let mixer = null,
    questions = 0;

  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onerror = (e) => console.warn('[audio] no samples:', e.message);
  worker.onmessage = ({ data: { name, index, data, ask } }) => {
    if (ask) {
      answers.get(ask)?.(data);
      answers.delete(ask);
    } else if (mixer) mixer.addSample(name, index, data);
    else samples.push([name, index, data]);
  };

  function begin() {
    if (mixer) {
      mixer.ac.resume();
      return mixer;
    }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return null;
    const ac = new Context({ latencyHint: 'balanced' });
    mixer = createMixer(ac, { need: (name) => worker.postMessage({ make: [name], first: true }), binaural });
    samples.splice(0).forEach((sample) => mixer.addSample(...sample));
    const loudness = (ease) => mixer.volume(volume.gain, ac.currentTime, ease);
    loudness(0.8);
    volume.onChange(() => loudness(0.12));
    // some browsers still want a touch of their own, and a tab that nobody looks at should be silent
    const wake = () => !document.hidden && ac.state !== 'running' && ac.resume();
    GESTURES.forEach((type) => addEventListener(type, wake, { passive: true }));
    document.addEventListener('visibilitychange', () => (document.hidden ? ac.suspend() : ac.resume()));
    ac.resume().then(() => remember(HEARD));
    waiting.splice(0).forEach((tell) => tell(mixer));
    return mixer;
  }

  return {
    /** null until something has begun to play. */
    get mixer() {
      return mixer;
    },
    begin,
    playedBefore: () => remembers(HEARD),
    /** Resolves with the mixer once sound is allowed. */
    begun: new Promise((resolve) => waiting.push(resolve)),
    /** Has samples made beforehand. */
    prepare: (names) => worker.postMessage({ make: names }),
    /** One line of speech or of the flute, as an audio buffer. */
    ask: (what, ...given) =>
      new Promise((resolve) => {
        const ask = ++questions;
        answers.set(ask, (data) => resolve(mixer && toBuffer(mixer.ac, data)));
        worker.postMessage({ ask, what, with: given });
      }),
  };
}

function remember(name) {
  try {
    sessionStorage.setItem(name, '1');
  } catch {
    /* private window: the next page waits for a click again */
  }
}
function remembers(name) {
  try {
    return !!sessionStorage.getItem(name);
  } catch {
    return false;
  }
}

function toBuffer(ac, data) {
  const buffer = ac.createBuffer(1, data.length, RATE);
  buffer.copyToChannel(data, 0);
  return buffer;
}
