import { clamp, damp, smooth, wrapAngle } from '../actors/camel/math.js';
import { createAhead } from './ahead.js';
import { createAir } from './air.js';
import { createCloseCalls } from './close.js';
import { createCloth } from './cloth.js';
import { createFlight } from './flight.js';
import { rangeOf } from './ranges.js';
import { createSeat } from './seat.js';
import { createSpace } from './space.js';
import { createSpots } from './spots.js';
import { createTour } from './tour.js';
import { carpetWord } from './words.js';

const SWOOP = 1.5,
  STEP_ON = 1.25,
  STEP_DOWN = 1.3; // seconds
const FROM_SKY = 24; // metres above the ground to which the carpet comes down after the flight from the map
const TAP_RUSH = 3; // seconds a tap on the button lasts
const READING = { usual: 6, tour: 2 },
  REST = 12; // milliseconds of work on the map of what is solid, and of peace between
const CALM = 0.72; // how fast everything goes for those who asked for less motion
const NOTE = 3.5;

/**
 * The flying carpet. state is one of
 *   none      it lies somewhere or has not come yet
 *   flying    the visitor steers
 *   touring   it follows the guided flight of the place
 *   landing   it comes down to let the visitor off
 */
export async function create(ctx) {
  const { Vector3 } = ctx.THREE,
    { events } = ctx,
    range = rangeOf(ctx.place),
    space = createSpace(ctx, range);
  const flight = createFlight(ctx, space, range),
    { state } = flight;
  const [cloth, air, tour] = await Promise.all([createCloth(ctx), createAir(ctx), createTour(ctx, space, state)]);
  const seat = createSeat(ctx, cloth, state),
    spots = createSpots(ctx, space),
    object = new ctx.THREE.Group();
  const passBy = createCloseCalls(ctx, space),
    before = new Vector3(),
    ahead = createAhead(ctx);
  const nothing = { steer: 0, climb: 0, lift: 0, faster: false, slower: false, rush: false };
  let mode = 'none',
    script = null,
    soft = 0,
    held = 0,
    rushing = 0,
    bob = 0,
    onEnd = null,
    note = 0,
    ready = false;
  object.name = 'flying-carpet';
  object.add(cloth.object, air.object);

  const wait = (seconds) => ctx.explore.clock.wait(seconds),
    sound = (name, at) => ctx.explore.tools.sound(name, { at });
  const airborne = () => mode === 'flying' || mode === 'touring';

  /** A guided flight needs no map, so nothing may disturb it. */
  function read() {
    if (!space.read(mode === 'touring' ? READING.tour : READING.usual)) setTimeout(read, REST);
  }

  /** Under the ground the carpet is drawn unseen until the place is ready, so that its shaders exist when it is called. */
  function prepare() {
    const { x, z } = ctx.layout.start;
    cloth.object.position.set(x, ctx.heightAt(x, z) - 6, z);
    cloth.object.traverse((o) => {
      o.frustumCulled = false;
    });
  }
  function prepared() {
    cloth.object.traverse((o) => {
      o.frustumCulled = true;
    });
    if (mode === 'none' && !script) cloth.object.visible = false;
  }

  function say(key) {
    events.emit('caption', { title: '', text: carpetWord(key) });
    note = NOTE;
  }

  function setMode(next) {
    if (mode === 'touring' && next !== 'touring') tour.quiet();
    mode = next;
  }

  /** From the road, the saddle or the ground to the carpet, without any of the steps between. */
  function takeOver(next) {
    setMode(next);
    script = null;
    held = 0;
    soft = 1;
    cloth.object.visible = true;
    ctx.explore.fly(state, next === 'touring' ? 'tour' : 'carpet');
  }

  /** The carpet goes a scripted way while nobody steers it. */
  function follow(plan) {
    script = { ...plan, t: 0, turn: state.heading };
    return ctx.explore.clock.until(() => !script);
  }

  /** It comes from where it lies, or out of the sky behind you. */
  function swoop({ at, heading }) {
    const { position: p } = state;
    if (!cloth.object.visible || p.distanceTo(at) > 60) {
      p.set(at.x - Math.sin(heading + 0.6) * 17, at.y + 9, at.z - Math.cos(heading + 0.6) * 17);
      state.heading = heading;
    }
    cloth.object.visible = true;
    p.y = space.above(p.x, p.y, p.z);
    const from = p.clone(),
      out = new Vector3(),
      arc = Math.min(2.2, from.distanceTo(at) * 0.2);
    const way = (t) => {
      const k = 1 - (1 - t) ** 3;
      out.lerpVectors(from, at, k).y += arc * 4 * k * (1 - k);
      return out;
    };
    return follow({ seconds: SWOOP, way, heading });
  }

  async function stepOn() {
    const { player, rider } = ctx,
      stand = player.onFoot ? player.position : rider.state.position;
    await ctx.explore.clock.until(() => space.ready && Math.abs(rider.state.speed) < 0.1);
    const spot = spots.beside({ x: stand.x, y: stand.y + (player.onFoot ? 0 : 1), z: stand.z }, player.heading);
    if (!spot) {
      say('noRoom');
      return false;
    }
    sound('cloth', spot.at);
    await swoop(spot);
    flight.launch(spot.at, spot.heading, 0);
    takeOver('flying');
    held = STEP_ON * 0.75;
    flight.rise(2.2);
    ctx.explore.glide(STEP_ON);
    await wait(STEP_ON);
    return true;
  }

  async function stepOff() {
    const found = spots.landing(state);
    if (!found) {
      say('noGround');
      return false;
    }
    setMode('landing');
    await follow(found);
    sound('cloth', found.at);
    await wait(0.45);
    const { x, z } = found.at,
      ahead = spots.STEP_OFF;
    ctx.explore.alight({ x: x + Math.sin(found.heading) * ahead, z: z + Math.cos(found.heading) * ahead }, found.heading, STEP_DOWN);
    seat.clear();
    setMode('none');
    await wait(STEP_DOWN * 0.8);
    return true;
  }

  const api = {
    object,
    get state() {
      return mode;
    },
    get progress() {
      return tour.progress;
    },
    /** Density of the thin air at the ends of a guided flight, for places that set the air themselves. */
    get mist() {
      return seat.mist;
    },
    get seat() {
      return cloth.object.visible && ctx.player === state ? seat.seat : null;
    },
    seconds: tour.seconds,
    space,
    range,

    /**
     * Without from the carpet comes to where you are and you step on. With from it is under you at once, in the air.
     * During the guided flight it gives you the steering.
     */
    board({ from = null, toward = null } = {}) {
      if (mode === 'touring') return steerFromHere();
      if (mode !== 'none') return undefined;
      if (!from) return ctx.explore.perform(stepOn, 'carpet');
      const heading = toward ? Math.atan2(toward.x - from.x, toward.z - from.z) : ctx.player.heading;
      flight.launch(from, heading);
      flight.settle(ctx.heightAt(from.x, from.z) + FROM_SKY);
      return takeOver('flying');
    },
    leave() {
      return airborne() && space.ready ? ctx.explore.perform(stepOff, 'foot') : undefined;
    },
    /** The guided flight. It goes on from where the visitor left it. onEnd is called once, at its real end. */
    tour(_id, { onEnd: ended = null, onward = false } = {}) {
      if (mode === 'landing' || mode === 'touring' || ctx.explore.mode === 'busy') return;
      const flying = mode === 'flying';
      onEnd = ended;
      tour.begin(flying ? state.position : null, onward);
      if (!flying) seat.cut();
      takeOver('touring');
    },
    hold: tour.hold,
    /** Puts it away at once, for those who start the ride again. */
    putAway() {
      setMode('none');
      script = null;
      cloth.object.visible = false;
      seat.clear();
    },
  };
  ctx.carpet = api;
  prepare();

  events.on('ready', () => {
    prepared();
    // both only now, because they must not slow down the loading of the place
    ready = true;
    read();
  });
  events.on('action', (action) => {
    if (ctx.paused || !ctx.explore) return;
    if (action === 'fly') {
      if (mode === 'none') api.board();
      else api.leave();
    }
    if (action === 'rush') rushing = TAP_RUSH;
  });

  function runScript(dt) {
    const { position: p } = state;
    script.t = Math.min(1, script.t + dt / script.seconds);
    before.copy(p);
    p.copy(script.way(script.t));
    const dx = p.x - before.x,
      dz = p.z - before.z,
      run = Math.hypot(dx, dz),
      course = run / dt > 1.5 ? Math.atan2(dx, dz) : script.heading;
    const goal = script.t > 0.45 ? script.heading : course,
      old = state.heading;
    state.heading += wrapAngle(goal - state.heading) * (1 - Math.exp(-(script.t > 0.45 ? 4.5 : 2.5) * dt));
    state.turn = damp(state.turn, (state.heading - old) / dt, 6, dt);
    state.speed = damp(state.speed, run / dt, 7, dt);
    state.rise = damp(state.rise, (p.y - before.y) / dt, 5, dt);
    state.bank = damp(state.bank, clamp(-state.turn * 0.14, -0.2, 0.2), 4, dt);
    state.low = 1 - smooth(1.2, 9, p.y - ctx.heightAt(p.x, p.z));
    if (script.t >= 1) {
      script = null;
      state.speed = 0;
      state.turn = 0;
      state.rise = 0;
    }
  }

  function glide(dt) {
    const { fly } = ctx.input.state,
      calm = ctx.explore.steady ? CALM : 1;
    if ((held -= dt) > 0) return;
    rushing = Math.max(0, rushing - dt);
    flight.update(dt, ctx.explore.mode === 'busy' ? nothing : rushing > 0 ? { ...fly, rush: true } : fly, calm);
  }

  function steerFromHere() {
    flight.adopt();
    takeOver('flying');
  }

  function follows(dt) {
    if ((tour.left || rushing > 0) && ctx.explore.mode === 'tour') {
      steerFromHere();
      return;
    }
    tour.update(dt);
    if (!tour.done) return;
    if (!tour.onward) steerFromHere();
    const ended = onEnd;
    onEnd = null;
    ended?.();
  }

  function move(dt) {
    if (ready) ahead.send(ctx.player.position, airborne());
    if (ctx.paused || dt <= 0) return;
    if (note > 0 && (note -= dt) <= 0) events.emit('caption', null);
    if (script) runScript(dt);
    else if (mode === 'flying') glide(dt);
    else if (mode === 'touring') follows(dt);
    if (airborne()) passBy(dt, state);
    if (cloth.object.visible) pose(dt);
  }

  function pose(dt) {
    const { object: body } = cloth,
      up = airborne() || !!script;
    const settled = mode === 'landing' && script && script.t > 0.86;
    const lies = !up && !script;
    soft = damp(soft, lies || settled ? 0 : 1, 6, dt);
    if (lies && soft < 0.004) return;
    bob += dt;
    const slow = 1 - Math.min(1, state.speed / 8),
      tilt = clamp(-Math.atan2(state.rise, Math.max(6, state.speed)) * 0.4, -0.28, 0.28);
    body.position.copy(state.position);
    body.position.y += Math.sin(bob * 1.7) * 0.035 * slow * soft;
    body.rotation.set(tilt * soft, state.heading, (state.bank + Math.sin(bob * 1.1) * 0.012 * slow) * soft, 'YXZ');
    const shake = Math.min(1, Math.abs(state.turn) * 0.5 + state.rush * 0.6);
    cloth.update(dt, { speed: state.speed, turn: state.turn, air: soft, shake });
    seat.settle();
  }

  return Object.assign(api, {
    move,
    /** The camera of whoever sits on it. */
    see(dt) {
      seat.see(dt, mode === 'touring' ? tour : null);
    },
    update(dt) {
      air.update(ctx.paused ? 0 : dt, ctx.player === state && mode !== 'none' ? state : null);
    },
  });
}
