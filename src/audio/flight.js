import { h } from '../ui/dom.js';
import { onLanguage, text } from '../ui/text.js';
import { onFirstTouch, soundEngine } from './engine.js';
import { FLIGHT } from './recipes/index.js';
import { pitch } from './recipes/instruments.js';
import { volume } from './volume.js';

const TICK = 0.2; // seconds between looks at the clock
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const range = (a, b) => a + Math.random() * (b - a);

/** The years at which each note of the chord has faded, from the low drone to the top. The present goes first. */
const FADES = [
  [1300, 1400],
  [1425, 1520],
  [1600, 1760],
  [1740, 1880],
  [1860, 1980],
];
const PAD_LEVELS = [0.06, 0.055, 0.04, 0.034, 0.026];
/** The line that sinks while the years run back: glass for the present, then a lute. Steps of the scale. */
const SINKING = [11, 9, 10, 7, 8, 6, 4, 5, 3, 4, 2, 1, 0];
/** Notes over the map, in no order: speeds of the glass samples, all from one chord. */
const FLOATING = [
  [0, 1],
  [1, 1],
  [2, 1],
  [1, 1.125],
  [0, 1.5],
];
const HOMECOMING = [
  [11, 1.3],
  [10, 0.5, 'slide'],
  [9, 0.6],
  [7, 2.0, 'slide'],
  [8, 0.5],
  [6, 0.6, 'slide'],
  [7, 2.6, 'slide'],
];

function ticking(tick) {
  const timer = setInterval(tick, TICK * 1000);
  return () => clearInterval(timer);
}

/**
 * What is heard over the map and on the way down into 1420: thin air, a hum of today's cities, and a slow line of music that
 * loses the present as the years run back. It waits for the visitor's first click or key and follows what the map tells it.
 * The place below brings its own sound once the clouds open. On the guided flight the music belongs to the places.
 *   foot   where the button that turns the sound off goes
 *   engine and clock   only a tool that renders to numbers brings its own
 */
export function createFlightSound({ foot, engine = soundEngine(), clock = ticking }) {
  const air = { kind: 'free', year: 2026, high: 1000, veil: 0, tour: false };
  let mixer = null,
    layers = null,
    stopClock = null,
    next = 0,
    step = 0,
    homecoming = null,
    rushed = false,
    ended = false;
  engine.prepare(FLIGHT);
  const forget = onFirstTouch(engine.begin);
  // in this tab sound has played before, so the browser lets it go on without another click
  if (engine.playedBefore()) engine.begin();

  const button = h('button.link', { type: 'button', onclick: () => volume.set(volume.level, !volume.muted) });
  const label = () => {
    button.textContent = text(volume.muted ? 'soundOn' : 'soundOff');
  };
  const quiet = [onLanguage(label), volume.onChange(label)];
  const byKey = (e) => e.code === 'KeyM' && !e.repeat && button.click();
  label();
  foot.lastElementChild.before(button);
  addEventListener('keydown', byKey);

  engine.begun.then((ready) => {
    if (ended) return;
    mixer = ready;
    mixer.bus.flight.gain.value = 1;
    const steady = (name, options) => mixer.steady(name, { ...options, to: 'flight' });
    layers = {
      wind: [0, 1].map((index) => steady('highWind', { index, pan: index ? 0.8 : -0.8 })),
      city: steady('city', { offset: 4 }),
      pad: PAD_LEVELS.map((_, index) => steady('pad', { index, pan: [0, -0.3, 0.35, -0.5, 0.5][index], offset: index * 2.3 })),
    };
    engine
      .ask(
        'ney',
        HOMECOMING.map(([n, seconds, how]) => [pitch(n), seconds, how]),
        14,
      )
      .then((buffer) => {
        homecoming = buffer;
      });
    stopClock = clock(tick);
  });

  const now = () => mixer.now();

  function paint(t) {
    const { kind, year, high, veil } = air;
    if (kind === 'away') {
      [...layers.wind, layers.city, ...layers.pad].forEach((layer) => layer.level(0, t, 1.2));
      return;
    }
    const moving = kind === 'free' ? 0 : 1,
      below = 1 - clamp01(Math.log(high / 8) / Math.log(120));
    const wind = kind === 'opening' ? 0.09 : 0.075 + 0.1 * moving * (0.4 + 0.6 * below) + 0.1 * veil;
    layers.wind.forEach((w) => w.level(wind, t, 0.7));
    layers.city.level((0.05 + 0.16 * below) * smooth(1640, 1985, year) * (1 - veil), t, 0.5);
    layers.pad.forEach((note, i) => note.level(PAD_LEVELS[i] * smooth(...FADES[i], year) * (kind === 'opening' ? 0 : 1), t, 0.9));
  }

  function sing(t) {
    if (t < next || air.tour) return;
    if (air.kind === 'free') {
      next = t + range(3.4, 7);
      const [index, rate] = FLOATING[Math.floor(Math.random() * FLOATING.length)];
      mixer.play('glass', t, { index, rate, level: range(0.05, 0.08), pan: range(-0.5, 0.5), echo: 0.8, to: 'flight' });
    } else if (air.kind === 'flight') {
      const f = pitch(SINKING[Math.min(step++, SINKING.length - 1)]),
        present = smooth(1620, 1850, air.year);
      next = t + range(0.62, 0.86);
      if (present > 0.02) mixer.play('glass', t, { index: 1, rate: f / 440, level: 0.075 * present, pan: 0.12, echo: 0.8, to: 'flight' });
      const older = { index: 4, rate: f / pitch(7), level: 0.13 * (1 - present), pan: -0.12, echo: 0.6, to: 'flight' };
      if (present < 0.98) mixer.play('lute', t, older);
    }
  }

  function tick() {
    const t = now();
    if (t === 0) return;
    paint(t);
    sing(t);
    if (!rushed && air.kind === 'flight' && air.veil > 0.15) {
      rushed = true;
      mixer.play('clouds', t, { index: 0, level: 0.2, rate: 0.8, to: 'flight' });
    }
  }

  function end() {
    if (ended) return;
    ended = true;
    forget();
    stopClock?.();
    quiet.forEach((stop) => stop());
    removeEventListener('keydown', byKey);
    button.remove();
    if (!layers) return;
    const t = now();
    // the last flute note and the bells ring out over the place
    [...layers.wind, layers.city, ...layers.pad].forEach((layer) => layer.stop(t));
  }

  return {
    /** What the map tells ten times a second: { kind, year, high: kilometres above the ground, veil: 0..1 of cloud, tour }. */
    air(news) {
      if (news.kind === 'flight' && air.kind !== 'flight') {
        step = 0;
        next = 0;
        rushed = false;
      }
      Object.assign(air, news);
    },
    /** The clouds part above the place. */
    opened() {
      air.kind = 'opening';
      if (!mixer || now() === 0) return;
      const t = now();
      mixer.play('clouds', t, { index: 1, level: 0.22, to: 'flight' });
      if (air.tour) return;
      if (homecoming) mixer.play(homecoming, t + 0.9, { level: 0.085, pan: 0.15, echo: 0.9, to: 'flight' });
      for (const [late, pan] of [
        [1.7, -0.5],
        [2.5, -0.42],
        [4.4, 0.4],
      ]) {
        mixer.play('bell', t + late, { level: 0.028, pan, echo: 0.8, rate: range(0.94, 1.06), to: 'flight' });
      }
    },
    /** Silent until the map flies again: on the tour the place below is heard. */
    rest() {
      air.kind = 'away';
    },
    end,
  };
}
