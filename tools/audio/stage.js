import { RATE } from '/src/audio/dsp.js';
import { createDirector } from '/src/audio/director.js';
import { createMixer } from '/src/audio/mixer.js';
import { compose, createMusic } from '/src/audio/music.js';
import { RECIPES } from '/src/audio/recipes/index.js';
import { ney } from '/src/audio/recipes/instruments.js';
import { speak } from '/src/audio/speech.js';
import { volume } from '/src/audio/volume.js';

const STEP = 0.1,
  OUT_RATE = 48000;
const point = ([x, y, z]) => ({ x, y, z });

/** Runs in the page of a check: an offline copy of the mixer, driven by the same director as the real scene. */
export async function render(scene) {
  if (scene.flight) return finish(await flight(scene));
  if (scene.music) return finish(await pieces(scene));
  const room = studio(scene.seconds),
    { mixer, ask } = room,
    director = createDirector(mixer, placeOf(scene), {
      ask,
      sources: (scene.sources ?? []).map((source) => ({ ...source, at: point(source.at) })),
    });
  const events = [...(scene.events ?? [])];
  let walked = 0,
    before = null;
  return finish(
    await run(room, (t) => {
      const { x, z, heading, up } = along(scene.path, t),
        forward = { x: Math.sin(heading), y: 0, z: Math.cos(heading) };
      const speed = scene.camel ?? scene.foot,
        ear = { x, y: up || (scene.camel ? 2.6 : 1.66), z };
      if (before) walked += Math.hypot(x - before.x, z - before.z);
      before = { x, z };
      mixer.listen(ear, forward, t);
      director.update(t, {
        ...ear,
        height: ear.y,
        foot: scene.foot !== undefined,
        flying: !!scene.fly,
        touring: !!scene.touring,
        speed: speed ?? 0,
        paused: false,
        time: scene.time,
        lampLevel: 0,
        people: scene.people,
        crowd: [],
        weather: { dust: scene.dust ?? 0, wind: scene.dust ? 1 : 0.3 },
        smith: scene.smith && point(scene.smith),
      });
      const stride = scene.camel ? 0.55 : 0.68;
      while (walked > stride && !scene.fly) {
        walked -= stride;
        director.step(t, { x, y: 0, z, speed, foot: scene.foot !== undefined });
      }
      while (events.length && events[0].at <= t) happen(director, events.shift(), t, ear);
    }),
  );
}

function happen(director, event, t, ear) {
  const at = { x: ear.x + 0.3, y: 1.3, z: ear.z + 0.5 };
  if (event.sound) director.touch(t, { name: event.sound, at }, { material: event.material });
  else if (event.arrive) director.arrive(t);
  else if (event.talk) director.voices.speak(t, { text: event.talk, voice: event.voice, at: { ...at, y: 1.55, z: ear.z + 1.2 } });
  else director.voices.quiet(t);
}

function placeOf({ place, ground, id = 'samarkand' }) {
  const always = (value) => () => value,
    sound = {};
  if (place.enclosed) sound.enclosed = always(place.enclosed);
  if (place.crowd) sound.crowd = always(place.crowd);
  if (ground) sound.ground = always(ground);
  return { id, sound };
}

function along(path, t) {
  const i = Math.max(
      1,
      path.findIndex(([when]) => when >= t),
    ),
    [a, b] = [path[i - 1], path[i]],
    k = (t - a[0]) / (b[0] - a[0]);
  const [x, z, heading, up] = [1, 2, 3, 4].map((n) => (a[n] ?? 0) + ((b[n] ?? 0) - (a[n] ?? 0)) * k);
  return { x, z, heading, up };
}

const made = new Map();
function sample(name) {
  if (!made.has(name))
    made.set(
      name,
      RECIPES[name].map((make) => make()),
    );
  return made.get(name);
}

/** A mixer whose samples are there the moment they are asked for, so that no scene depends on the speed of a worker. */
function studio(seconds) {
  const ac = new OfflineAudioContext(2, Math.round(seconds * OUT_RATE), OUT_RATE),
    clock = { now: 0 };
  const mixer = createMixer(ac, { now: () => clock.now });
  for (const name of Object.keys(RECIPES)) sample(name).forEach((data, index) => mixer.addSample(name, index, data));
  mixer.volume(volume.gain, 0, 0.05);
  const ask = async (what, ...given) => {
    const data = what === 'speak' ? speak(given[0]) : ney(...given),
      buffer = ac.createBuffer(1, data.length, RATE);
    buffer.copyToChannel(data, 0);
    return buffer;
  };
  return { ac, clock, mixer, ask };
}

/** Lets `step` decide ten times a second what happens next, all before the first sample is rendered. */
async function run({ ac, clock }, step) {
  for (let t = 0; t < ac.length / OUT_RATE - STEP; t += STEP) {
    clock.now = t;
    step(t);
    // lines that were asked for arrive before the clock goes on
    for (let turn = 0; turn < 8; turn++) await null;
  }
  const began = performance.now(),
    result = await ac.startRendering();
  return { result, cost: (performance.now() - began) / 1000 / result.duration };
}

async function pieces({ music }) {
  const long = music.map((kind) => compose(kind).seconds).reduce((a, b) => a + b, 0);
  const room = studio(Math.min(230, long * 1.5 + 12)),
    { mixer, ask } = room,
    band = createMusic(mixer, ask),
    left = [...music];
  return run(room, (t) => {
    band.update(t, { willing: 0, kinds: ['reed'] });
    if (left.length && !band.playing) band.answer(t, left.shift());
  });
}

/** Seven seconds over the map, a flight, the clouds, the opening. The years run as src/atlas/flights.js lets them. */
async function flight({ seconds }) {
  const { createFlightSound } = await import('/src/audio/flight.js'),
    room = studio(seconds),
    { mixer, ask } = room;
  const foot = document.createElement('div');
  foot.append(document.createElement('i'));
  let opened = false,
    landed = false;
  const ticks = [],
    sound = createFlightSound({
      foot,
      clock: (tick) => {
        ticks.push(tick);
        return () => ticks.splice(0);
      },
      engine: { mixer, ask, prepare() {}, begin() {}, playedBefore: () => true, begun: Promise.resolve(mixer) },
    });
  await new Promise((resolve) => setTimeout(resolve, 50));
  return run(room, (t) => {
    const u = Math.min(1, Math.max(0, (t - 9) / 7)),
      veil = t > 9 ? Math.min(1, Math.max(0, (u - 0.82) / 0.18)) : 0;
    const kind = t < 9 ? 'free' : u < 1 ? 'flight' : t < 18 ? 'inside' : 'opening';
    sound.air({ kind, year: 2026 - 606 * 0.93 * u ** 0.9, high: u ? 700 * (7.5 / 700) ** (u * u * (1.75 - 0.75 * u)) : 700, veil });
    if (kind === 'opening' && !opened) {
      opened = true;
      sound.opened();
    }
    if (t > 26 && !landed) {
      landed = true;
      sound.end();
    }
    ticks.forEach((tick) => tick());
  });
}

function finish({ result, cost }) {
  const text = (x) => {
    const bytes = new Uint8Array(x.buffer),
      parts = [];
    for (let i = 0; i < bytes.length; i += 32768) parts.push(String.fromCharCode(...bytes.subarray(i, i + 32768)));
    return btoa(parts.join(''));
  };
  return { rate: result.sampleRate, cost, channels: [0, 1].map((c) => text(result.getChannelData(c))) };
}
