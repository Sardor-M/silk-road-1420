import { createCarpetSound } from './carpet.js';
import { createMusic } from './music.js';
import { createNearby } from './nearby.js';
import { createTouches } from './touches.js';
import { createVoices } from './voices.js';
import { createWalking } from './walking.js';

const range = (a, b) => a + Math.random() * (b - a);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** How lively each time of day is. */
const HOURS = {
  dawn: { crowd: 0.45, work: 0.5, birds: 1.0, swallows: 1.0, crickets: 0.1, dog: 0.4, wind: 0.8 },
  day: { crowd: 1.0, work: 1.0, birds: 0.8, swallows: 0.5, crickets: 0, dog: 0, wind: 0.9 },
  dusk: { crowd: 0.9, work: 0.8, birds: 0.3, swallows: 0.7, crickets: 0.35, dog: 0.3, wind: 1.0 },
  night: { crowd: 0.28, work: 0, birds: 0, swallows: 0, crickets: 1.0, dog: 1.0, wind: 1.0 },
};
/** Metres above the ground at which the place below is out of hearing. */
const OUT_OF_HEARING = 130;
/** On foot the ear is among things, so the far and the general step back behind what is near. */
const AMONG_THINGS = 0.66;
const ASIDE = 0.6; // what remains of air and crowd while the music of the arrival plays

/**
 * Decides what is heard, and when. `t` is always the audio clock. `place.sound` describes the ground and the walls, `sources` are
 * the sounds that belong to the scene, `ask` has speech and flute lines made. See docs/SOUND.md.
 */
export function createDirector(mixer, place, { ask, sources = [] }) {
  const { enclosed = () => 0, water = () => null, crowd = null, birds = 1, music: musical = 1 } = place.sound || {};
  const pair = (name, pan, second = 1, offset = 0) => [
    mixer.steady(name, { pan: -pan }),
    mixer.steady(name, { index: second, pan, offset }),
  ];
  const wind = pair('wind', 0.7),
    storm = pair('storm', 0.75),
    crickets = pair('crickets', 0.8),
    near = pair('murmur', 0.55, 0, 6.3);
  const far = mixer.steady('murmur', { index: 1 }),
    middle = { x: 0, y: 1, z: 0 };
  const lamp = mixer.steady('lamp', { at: middle, near: 0.6, rolloff: 2.6, exact: true });
  const oven = mixer.steady('oven', { at: middle, near: 1.2, rolloff: 1.9, exact: true });
  const stream = mixer.steady('stream', { at: middle, near: 2.2, rolloff: 1.5, exact: true });
  const river = mixer.steady('river', { at: middle, near: 9, rolloff: 1.0 });
  const walking = createWalking(mixer, place),
    touches = createTouches(mixer),
    voices = createVoices(mixer, ask);
  const music = createMusic(mixer, ask),
    nearby = createNearby(mixer, sources),
    carpet = createCarpetSound(mixer);

  let hour = HOURS.dusk,
    next = null,
    revealed = false,
    inStreet = false,
    found = 0,
    lastBell = -1,
    bus = 1;

  /** A steady sound that follows the nearest thing of its kind. */
  function follow(sound, spot, level, t) {
    if (spot) sound.move(spot, t);
    sound.level(spot ? level : 0, t);
  }

  /** A coppersmith's rhythm: a few even blows, a quick double, a pause to turn the bowl. */
  function hammering(when, at, level) {
    const beat = range(0.3, 0.36),
      count = Math.floor(range(5, 12));
    let t = when;
    for (let i = 0; i < count; i++) {
      const loud = level * (i % 4 === 0 ? 1 : range(0.5, 0.75));
      mixer.play('hammer', t, { at, near: 2.5, rolloff: 1.5, level: loud, echo: 0.25, rate: range(0.985, 1.015) });
      t += i % 5 === 3 ? beat / 2 : beat * range(0.97, 1.03);
    }
    return t + range(1.2, 5);
  }
  function around({ x, z }, distance, y) {
    const angle = Math.random() * Math.PI * 2;
    return { x: x + Math.sin(angle) * distance, y, z: z + Math.cos(angle) * distance };
  }

  /** Everything without an end: air, water, crowd, insects. `low` is 1 on the ground and 0 high above it. */
  function beds(t, state, { depth, low, quiet, general }) {
    const openAir = 0.55 + 0.45 * (1 - depth),
      { dust = 0, wind: blow = 0.3 } = state.weather || {};
    // 0.3 is the light breeze of an ordinary evening
    const breeze = 0.16 * hour.wind * openAir * Math.min(2.2, 0.55 + blow * 1.5) * (1 + 0.6 * (1 - low));
    wind.forEach((w) => w.level(breeze * general, t));
    storm.forEach((s) => s.level(0.42 * dust ** 1.4 * openAir * quiet, t, 1.5));

    const shore = water(state.x, state.z),
      flows = 0.25 * (shore?.level ?? 1) * low * quiet,
      at = shore && { y: 0.3, ...shore };
    follow(stream, shore?.kind === 'stream' ? at : null, flows, t);
    follow(river, shore?.kind === 'river' ? at : null, flows, t);

    const people = (crowd ? crowd(state.x, state.z) : state.people) * (1 - dust) * hour.crowd * low * general;
    near.forEach((n) => n.level(0.16 * people * depth * depth, t));
    far.level(0.075 * people * (0.35 + 0.65 * (1 - depth)), t);
    crickets.forEach((c) => c.level(0.04 * hour.crickets * openAir * low * general, t, 2));
    follow(lamp, state.lamp, 0.1 * Math.min(1, state.lampLevel) * low * quiet, t);
    follow(oven, state.oven, 0.3 * hour.work * low * quiet, t);
  }

  /** Single sounds that come from somewhere now and then. */
  function moments(t, state) {
    const { smith } = state,
      clear = birds * (1 - (state.weather?.dust ?? 0));
    if (t >= next.hammer) next.hammer = smith && hour.work ? hammering(t, smith, 0.34 * hour.work) : t + 3;
    if (t >= next.pigeon) {
      next.pigeon = t + range(5, 16) / Math.max(0.2, hour.birds);
      const at = around(state, range(7, 18), range(4, 9));
      if (hour.birds * clear > 0 && clear > Math.random()) {
        mixer.play('pigeon', t, { at, near: 4, level: 0.2 * hour.birds, echo: 0.3, rate: range(0.95, 1.05) });
      }
    }
    if (t >= next.swallow) {
      next.swallow = t + range(3, 11) / Math.max(0.2, hour.swallows);
      const at = around(state, range(10, 30), range(12, 22));
      if (hour.swallows && clear > Math.random()) {
        mixer.play('swallow', t, { at, near: 6, level: 0.11 * hour.swallows, echo: 0.3, rate: range(0.92, 1.05) });
      }
    }
    if (t >= next.sparrow) {
      next.sparrow = t + range(4, 13) / Math.max(0.2, hour.birds);
      const at = around(state, range(3, 9), range(1.5, 4));
      if (state.foot && hour.birds && clear > Math.random()) {
        mixer.play('sparrow', t, { at, near: 2, level: 0.11 * hour.birds, echo: 0.12, rate: range(0.94, 1.06), exact: true });
      }
    }
    if (t >= next.dog) {
      next.dog = t + range(24, 70);
      if (Math.random() < hour.dog) mixer.play('dog', t, { pan: range(-0.8, 0.8), level: 0.035, echo: 1, rate: range(0.94, 1.04) });
    }
    if (!state.foot && !state.flying && state.speed > 0.4 && t >= next.creak) {
      next.creak = t + range(1.4, 3.6) / Math.min(2, state.speed / 1.9);
      mixer.play('creak', t, { pan: range(-0.25, 0.25), level: 0.045 + 0.02 * Math.min(1, state.speed / 5), rate: range(0.9, 1.1) });
    }
    if (state.foot && state.camel && t >= next.breath) {
      next.breath = t + range(3.6, 5.5);
      mixer.play('camelBreath', t, { at: state.camel, near: 0.8, rolloff: 1.8, level: 0.18, exact: true, rate: range(0.92, 1.04) });
    }
  }

  function play(t, state, depth) {
    // the first piece answers when a street opens onto a square, or comes by itself
    if (depth === 1) inStreet = true;
    if (!revealed && inStreet && depth < 0.9) {
      revealed = true;
      music.answer(t, 'pair');
    }
    const lively = hour.crowd * (crowd ? crowd(state.x, state.z) : state.people),
      dust = state.weather?.dust ?? 0;
    const kinds = lively > 0.45 ? ['round', 'pair', 'round'] : lively > 0.12 ? ['pair', 'reed'] : ['reed', 'reed', 'pair'];
    const player = state.player && Math.hypot(state.player.x - state.x, state.player.z - state.z) < 26 ? state.player : null;
    music.update(t, { willing: dust > 0.2 ? 0 : musical, kinds, player });
  }

  return {
    /**
     * state: { x, y, z, height, foot, flying, touring, speed, paused, time, lampLevel, weather, people,
     * crowd, lamp, oven, smith, camel, player };
     * the last five are the nearest points of their kind, if there are any, and crowd is everybody who can be seen.
     */
    update(t, state) {
      hour = HOURS[state.time] || HOURS.dusk;
      next ??= {
        hammer: t + 1,
        pigeon: t + range(2, 6),
        swallow: t + range(1, 5),
        sparrow: t + range(1, 4),
        dog: t + range(9, 20),
        creak: t + 1,
        breath: t + 2,
      };
      const quiet = state.paused ? 0.45 : 1,
        general = quiet * (state.foot ? AMONG_THINGS : 1) * (music.closing ? ASIDE : 1);
      const depth = enclosed(state.x, state.z),
        low = (1 - clamp01((state.height - 4) / OUT_OF_HEARING)) ** 2;
      mixer.enclose(depth * low, t);
      beds(t, state, { depth, low, quiet, general });
      nearby.update(t, { ear: state, hour: state.time, quiet: quiet * low });
      if (bus !== quiet) {
        bus = quiet;
        mixer.bus.effects.gain.setTargetAtTime(quiet, t, 0.2);
        if (state.paused) voices.hushAll(t);
      }
      carpet.update(t, state, quiet);
      music.guide(t, state.touring ? place.id : null);
      walking.update(t, { foot: state.foot && !state.paused, speed: state.speed });
      if (state.paused) return;
      if (state.height < 30) moments(t, state);
      voices.overhear(t, state.crowd ?? [], state, state.foot);
      if (state.height < 8 || state.flying) play(t, state, depth);
    },
    step: walking.step,
    touch: touches.play,
    voices,
    bell(t, { strength = 0.5 } = {}) {
      if (t - lastBell < 0.12) return;
      lastBell = t;
      mixer.play('bell', t, { level: 0.05 + 0.09 * clamp01(strength), rate: range(0.985, 1.015), pan: 0.05, echo: 0.2 });
    },
    arrive(t) {
      music.arrive(t);
    },
    /** Each find answers with the next notes of the scale. */
    find(t) {
      music.twoNotes(t, found++ % 8);
    },
  };
}
