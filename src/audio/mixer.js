import { RATE } from './dsp.js';

const LATE = 0.5; // seconds after which a sound that had to be made first is no longer worth playing
const AIR = 14,
  CLEAR = 15000; // metres from which air and dust begin to dull a sound, and the brightest it can be
const ROOM = 0.5; // how much of the near echo a fully enclosed place gives back

/**
 * Buses, two echoes and a gentle limiter. Works on a live or an offline audio context, so that tools can render the same mix to
 * numbers. All times are seconds on the context's own clock.
 *   need(name)   called when a sample is asked for that nobody has made yet
 *   now          the clock, which a tool may run ahead of the sound
 *   binaural     places near sounds with the shape of a head instead of plain left and right
 */
export function createMixer(ac, { need = () => {}, binaural = true, now = () => ac.currentTime } = {}) {
  const gain = (value, to) => {
    const g = ac.createGain();
    g.gain.value = value;
    g.connect(to);
    return g;
  };
  const limiter = ac.createDynamicsCompressor();
  const gentle = { threshold: -14, knee: 12, ratio: 5, attack: 0.008, release: 0.3 };
  for (const [name, value] of Object.entries(gentle)) limiter[name].value = value;
  limiter.connect(ac.destination);
  const floor = ac.createBiquadFilter();
  floor.type = 'highpass';
  floor.frequency.value = 38;
  floor.connect(limiter);
  const master = gain(0, floor);
  const bus = { bed: gain(1, master), effects: gain(1, master), voices: gain(1, master), music: gain(1, master), flight: gain(1, master) };

  const buffers = new Map(),
    late = [];
  /** `square` is a wide place that everything far away sounds in; `lane` are the walls around you, heard only between them. */
  const echoes = { square: { back: gain(1, master) }, lane: { back: gain(0, master) } };
  for (const echo of Object.values(echoes)) {
    echo.room = ac.createConvolver();
    echo.room.normalize = false;
    echo.room.connect(echo.back);
    echo.send = gain(1, echo.room);
  }
  // steps, hands and voices always reach the walls; how much comes back depends on the place
  bus.effects.connect(gain(0.3, echoes.lane.send));
  bus.voices.connect(gain(0.3, echoes.lane.send));

  function addSample(name, index, channel) {
    if (!buffers.has(name)) buffers.set(name, []);
    const made = ac.createBuffer(1, channel.length, RATE);
    made.copyToChannel(channel, 0);
    buffers.get(name)[index] = made;
    if (echoes[name]) void furnish(echoes[name].room, buffers.get(name));
    for (let i = late.length - 1; i >= 0; i--) {
      if (late[i].name !== name) continue;
      const [{ when, options }] = late.splice(i, 1);
      if (now() - when < LATE) play(name, Math.max(now(), when), { ...options, index: undefined });
    }
  }

  /** Two different echoes, one for each ear. The convolver insists on the context's own rate. */
  async function furnish(room, [left, right]) {
    if (!left || !right) return;
    const pair = ac.createBuffer(2, left.length, RATE);
    pair.copyToChannel(left.getChannelData(0), 0);
    pair.copyToChannel(right.getChannelData(0), 1);
    if (ac.sampleRate === RATE) {
      room.buffer = pair;
      return;
    }
    const off = new OfflineAudioContext(2, Math.ceil(pair.duration * ac.sampleRate), ac.sampleRate),
      source = off.createBufferSource();
    source.buffer = pair;
    source.connect(off.destination);
    source.start();
    room.buffer = await off.startRendering();
  }

  /** A variation that is ready; without an index any of them, but not the same one twice in a row. */
  const last = new Map();
  function pick(name, index) {
    const ready = buffers.get(name)?.filter(Boolean);
    if (!ready?.length) return null;
    if (index !== undefined) return buffers.get(name)[index] ?? ready[index % ready.length];
    let i = Math.floor(Math.random() * ready.length);
    if (ready.length > 1 && i === last.get(name)) i = (i + 1) % ready.length;
    last.set(name, i);
    return ready[i];
  }

  /** A point in the world. */
  function place({ x, y, z }, { near = 3, rolloff = 1.2, exact = false } = {}) {
    const p = ac.createPanner();
    p.panningModel = exact && binaural ? 'HRTF' : 'equalpower';
    p.distanceModel = 'inverse';
    p.refDistance = near;
    p.rolloffFactor = rolloff;
    p.positionX.value = x;
    p.positionY.value = y;
    p.positionZ.value = z;
    return p;
  }
  function side(pan) {
    const p = ac.createStereoPanner();
    p.pan.value = pan;
    return p;
  }

  const ear = { x: 0, y: 0, z: 0 };
  /** What a way of so many metres through the air leaves of the high notes. */
  function dulled(at) {
    const way = Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z);
    if (way < AIR) return null;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = Math.max(700, CLEAR * Math.exp(-(way - AIR) / 28));
    filter.Q.value = 0.4;
    return filter;
  }

  /**
   * Plays a sample, or a buffer, once.
   *   at     a point in the world, with `near` metres of full strength and `rolloff`; exact: with the shape of a head
   *   pan    -1..1, for sounds without a place
   *   echo   0..1 of the wide echo;  to: which bus
   */
  function play(sound, when, options = {}) {
    const { level = 1, rate = 1, index, at, near, rolloff, exact, pan = 0, echo = 0, to = 'effects' } = options;
    const buffer = typeof sound === 'string' ? pick(sound, index) : sound;
    if (!buffer) {
      need(sound);
      late.push({ name: sound, when, options });
      if (late.length > 40) late.shift();
      return null;
    }
    const source = ac.createBufferSource(),
      out = at ? place(at, { near, rolloff, exact }) : side(pan),
      far = at && dulled(at);
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const loud = gain(level, out),
      chain = [loud, out];
    if (far) {
      source.connect(far).connect(loud);
      chain.push(far);
    } else source.connect(loud);
    out.connect(bus[to]);
    if (echo) {
      const send = gain(echo, echoes.square.send);
      out.connect(send);
      chain.push(send);
    }
    source.start(when);
    source.onended = () => chain.forEach((node) => node.disconnect());
    return {
      buffer,
      /** Fades out within so many seconds. */
      hush(when, seconds = 0.15) {
        loud.gain.cancelScheduledValues(when);
        loud.gain.setTargetAtTime(0, when, seconds / 3);
        source.stop(when + seconds * 1.6);
      },
    };
  }

  /** A sound that goes on and on. It starts with its first level above nothing. */
  function steady(name, { index = 0, at, near, rolloff, exact, pan = 0, offset = 0, rate = 1, to = 'bed' } = {}) {
    let loud = null,
      node = null,
      source = null,
      wanted = 0;
    function begin() {
      if (source) return true;
      const buffer = pick(name, index);
      if (!buffer) {
        need(name);
        return false;
      }
      source = ac.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.playbackRate.value = rate;
      node = at ? place(at, { near, rolloff, exact }) : side(pan);
      node.connect(bus[to]);
      loud = gain(0, node);
      source.connect(loud);
      source.start(0, offset % buffer.duration);
      return true;
    }
    return {
      level(value, when, ease = 0.5) {
        if (Math.abs(value - wanted) < 0.002 && value > 0 === wanted > 0) return;
        if ((!source && value === 0) || !begin()) return;
        wanted = value;
        loud.gain.setTargetAtTime(value, when, ease);
      },
      /** Plays faster or slower. */
      pace(value, when, ease = 0.4) {
        source?.playbackRate.setTargetAtTime(value, when, ease);
      },
      /** Glides to a point, so that a source which moves does not crackle. */
      move(p, when) {
        if (!node?.positionX) return;
        node.positionX.setTargetAtTime(p.x, when, 0.05);
        node.positionY.setTargetAtTime(p.y, when, 0.05);
        node.positionZ.setTargetAtTime(p.z, when, 0.05);
      },
      stop(when) {
        if (!source) return;
        const ending = [loud, node];
        loud.gain.setTargetAtTime(0, when, 0.3);
        source.stop(when + 2);
        source.onended = () => ending.forEach((n) => n.disconnect());
        source = node = loud = null;
        wanted = 0;
      },
    };
  }

  /** Puts the ears where the camera is. The turn is spread over the time until the next call, so the picture and the sound agree. */
  function listen(p, f, when, ease = 0.03) {
    Object.assign(ear, { x: p.x, y: p.y, z: p.z });
    const l = ac.listener;
    if (!l.positionX) {
      l.setPosition(p.x, p.y, p.z);
      l.setOrientation(f.x, f.y, f.z, 0, 1, 0);
      return;
    }
    const values = { positionX: p.x, positionY: p.y, positionZ: p.z, forwardX: f.x, forwardY: f.y, forwardZ: f.z };
    for (const [name, value] of Object.entries(values)) l[name].setTargetAtTime(value, when, ease);
  }

  return {
    ac,
    now,
    addSample,
    play,
    steady,
    listen,
    bus,
    has: (name) => !!buffers.get(name)?.some(Boolean),
    /** How closely walls stand around the listener, 0..1. */
    enclose: (depth, when) => echoes.lane.back.gain.setTargetAtTime(depth * ROOM, when, 0.4),
    volume: (value, when, ease = 0.12) => master.gain.setTargetAtTime(value, when, ease),
  };
}
