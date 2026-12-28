import { SPOTS } from './areas.js';
import { flightAcross, flightAlong, flightDown, flightUp, smooth } from './flights.js';
import { HOUR_OF } from './hours.js';

const NOW = 2026,
  THEN = 1420;
/** Seconds in which the clouds part above the place for those who asked for less motion. */
const OPENING_CALM = 1;
/** The first look: seconds over the whole country, and seconds of the glide down to the road. */
const COUNTRY_SHOWN = 2.6,
  GLIDE = 3.2;
/** How near the eye comes to a place that is settled on, as a share of the view of the road, and the seconds it takes. */
const SETTLED = 0.66,
  SETTLING = 0.8;
/** How much faster a flight goes once Skip has been pressed. */
const HURRY = 3.5;
/** The same once a place that was waited for is ready. */
const RELEASED = 1.7;
/** Milliseconds of a flight along the road after which the sharp pictures move from the last place to the next. */
const LAY_AFTER = 2500;
/** How far the eye moves in a second while it waits over the road, as a share of its distance. */
const GLIDING = 0.045;
/** How fast the clouds rush past in each state, in layers a second. */
const RUSH = { free: 0.03, flight: 0.45, inside: 0.45, opening: 0.55 };

const mix = (a, b, k) => a + (b - a) * k,
  soften = (rate, dt) => 1 - Math.exp(-rate * dt);

/**
 * What happens on the map, from the first look until the place below is all that is seen. `state.kind` is free (the visitor
 * looks around) or flight. With less motion the clouds close instead (inside) and part above the place (opening).
 */
export function createJourney({ view, ground, light, clouds, veil, birds, dissolve, start, calm, tell }) {
  const { uniforms: land, heightAt } = ground;
  const state = {
    kind: 'free',
    id: null,
    settled: null,
    flight: null,
    rising: false,
    along: false,
    /** How the flight and the place meet: 'under' the map, 'opened' to it. */
    place: 'under',
    time: 0,
    from: 'today',
    to: 'today',
    year: NOW,
    covering: 1,
    placeReady: false,
    revealed: start.kind !== 'map',
    introduced: start.kind !== 'map' || calm,
    done: false,
  };
  /** The flight that is under way: how far it is (0..1), its speed, and how much it circles while the place is not ready. */
  const STILL = { u: 0, speed: 1, hurry: 1, circling: 0, swing: 0, lon: 0, lat: 0 },
    way = { ...STILL };
  let rush = 0.05,
    leading = false,
    before = null;

  function enter(kind, more) {
    Object.assign(state, { kind, time: 0, ...more });
  }
  function fly(flight, more) {
    Object.assign(way, STILL); // or it would begin where the last one ended, and be over at once
    enter('flight', { flight, ...more });
  }
  /** Without the finest pictures the flight still works, only less sharp. */
  const lay = (id) => ground.layPatch(id).catch(() => {});

  const BEGIN = {
    map() {
      const country = view.country();
      if (calm) Object.assign(view.now, view.overview());
      else Object.assign(view.now, country, { distance: country.distance * 1.1, tilt: 80 });
      Object.assign(view.wanted, view.now);
    },
    back() {
      Object.assign(view.wanted, view.overview());
      lay(start.from);
      ground.centreOn(start.from);
      if (calm) Object.assign(view.now, view.overview());
      else fly(flightUp(start.from, view), { rising: true, to: HOUR_OF[start.from], year: THEN });
    },
    road() {
      lay(start.to);
      const hours = { from: HOUR_OF[start.from], to: HOUR_OF[start.to] };
      fly(flightAlong(start.from, start.to, start.days), { id: start.to, along: true, year: THEN, ...hours });
    },
  };

  function enterClouds() {
    enter('inside', { covering: 1 });
    veil.u.amount.value = 1;
    birds.u.strength.value = 0;
    dissolve.u.shown.value = 0;
    tell('covered');
  }
  function arriveAbove() {
    enter('free', { rising: false, flight: null });
    Object.assign(view.wanted, view.overview());
    view.reset();
  }

  /** How far the flight has come. It never stands still: before the clouds it slows down and circles until the place is ready. */
  function advance(dt) {
    const { flight } = state,
      hold = flight.hold ?? 1,
      waits = flight.hold && !state.placeReady;
    const speed = waits
      ? Math.min(way.hurry, Math.max(0, hold - way.u) * 6)
      : Math.max(way.hurry, 1 + (RELEASED - 1) * Math.min(1, way.swing * 2) * smooth(hold + 0.08, hold, way.u));
    way.speed = mix(way.speed, speed, soften(waits ? 8 : 5, dt));
    way.u = Math.min(1, way.u + (dt / flight.seconds) * way.speed);
    way.circling = mix(way.circling, waits && way.u > hold - 0.1 ? 1 : 0, soften(1.1, dt));
    way.swing += dt * way.circling;
    return way.u;
  }

  const STEPS = {
    free(dt) {
      if (!state.introduced && state.revealed && state.time > COUNTRY_SHOWN) glideToRoad();
      view.follow(dt, calm);
    },
    flight(dt) {
      const u = advance(dt),
        now = state.flight.at(u),
        { circling, swing } = way,
        closing = 1 - now.veil;
      for (const key of ['lon', 'lat', 'distance', 'tilt', 'bearing']) view.now[key] = now[key];
      if (state.along) {
        // over the road it glides on instead of turning round
        const course = (now.bearing * Math.PI) / 180,
          far = (now.distance * GLIDING * circling * dt) / 111;
        way.lon += (Math.sin(course) * far) / Math.cos((now.lat * Math.PI) / 180);
        way.lat += Math.cos(course) * far;
        view.now.lon += way.lon;
        view.now.lat += way.lat;
      }
      view.now.bearing += Math.sin(swing * 0.3) * (state.along ? 12 : 32) * closing;
      view.now.tilt += Math.sin(swing * 0.41) * 5 * closing;
      view.now.distance *= 1 - 0.16 * Math.sin(swing * 0.23) * closing;
      land.front.value = now.front;
      land.rim.value = state.rising || state.along ? 0 : smooth(0.24, 0.36, u) * smooth(0.8, 0.6, u);
      veil.u.amount.value = Math.max(now.veil, circling * 0.3);
      dissolve.u.shown.value = now.shown;
      birds.u.strength.value = circling * closing;
      light.set(state.from, state.to, now.hour, now.days);
      light.u.power.value *= 1 + 0.22 * circling * closing;
      // while it circles the years go on running, ever slower, and are never quite used up
      const flown = mix(NOW, THEN, now.year);
      state.year = state.rising || state.along ? flown : Math.min(state.year, flown);
      if (state.place === 'opened') state.year += (THEN - state.year) * soften(6, dt);
      else if (circling > 0.01) state.year += (THEN + 12 - state.year) * soften(0.24 * circling, dt);
      clouds.u.wind.value.x -= dt * 26 * smooth(0, 0.2, u) * smooth(1, 0.8, u) * (state.rising ? -1 : 1);
      view.place(view.now, (heightAt(now.lon, now.lat) / 1000) * land.relief.value);
      if (state.rising) {
        if (u === 1) arriveAbove();
        return;
      }
      if (state.place === 'hiding' && now.shown === 1) {
        state.place = 'under';
        tell('over');
      }
      if (state.place === 'under' && state.placeReady && u >= state.flight.hold) {
        state.place = 'opened';
        tell('opened');
      }
      state.done = u === 1;
    },
    inside(dt) {
      if (state.covering < 1) {
        state.covering = Math.min(1, state.covering + dt / 0.8);
        veil.u.amount.value = state.covering;
        light.set('today', state.to, state.covering);
        if (state.covering === 1) enterClouds();
        return;
      }
      state.year += (THEN - state.year) * soften(3, dt);
      if (!state.placeReady || state.time < 0.2) return;
      enter('opening');
      tell('opened');
    },
    opening(dt) {
      state.year = Math.max(THEN, state.year - dt * Math.max(6, (state.year - THEN) * 5));
      veil.u.amount.value = 1 - smooth(0, 1, state.time / OPENING_CALM);
      state.done = state.time >= OPENING_CALM;
    },
  };

  function glideToRoad() {
    state.introduced = true;
    leading = true;
    view.glideTo(view.overview(), GLIDE);
  }

  const begin = Object.hasOwn(BEGIN, start.kind) ? BEGIN[start.kind] : BEGIN.map;
  if (typeof begin === 'function') begin();
  return {
    state,
    step(dt) {
      state.time += dt;
      rush = mix(rush, calm ? RUSH.free : RUSH[state.kind], soften(1.6, dt));
      veil.u.phase.value += dt * rush;
      STEPS[state.kind](dt);
    },
    /** True while the first look goes on by itself. */
    get introducing() {
      return state.kind === 'free' && state.revealed && (!state.introduced || (leading && view.gliding));
    },
    /** How clearly the year is written. */
    get yearSeen() {
      if (state.kind === 'free' || state.along || calm) return 0;
      if (state.rising) return smooth(5.2, 4.2, state.time) * smooth(0.2, 1, state.time);
      return smooth(0.2, 1.1, state.time) * smooth(0.99, 0.9, way.u);
    },
    lay,
    /** The eye glides nearer to a place, so that it lies in the middle, or with null back to where it was. */
    settle(id) {
      if (state.kind !== 'free' || !(id || before)) return;
      state.introduced = true;
      leading = false;
      state.settled = id;
      if (id) {
        before ??= { ...view.wanted };
        const { lon, lat } = SPOTS[id],
          distance = Math.min(view.wanted.distance, view.overview().distance * SETTLED);
        view.glideTo({ lon, lat, distance, bearing: before.bearing }, calm ? 0.01 : SETTLING);
      } else {
        view.glideTo(before, calm ? 0.01 : SETTLING);
        before = null;
      }
    },
    choose(id) {
      if (state.kind !== 'free') return;
      lay(id);
      ground.centreOn(id);
      if (calm) enter('inside', { id, to: HOUR_OF[id], covering: 0 });
      else fly(flightDown({ ...view.now }, id), { id, from: 'today', to: HOUR_OF[id] });
    },
    /** On the tour: from one place to the next, or from wherever the eye is over the map by now. See flightAcross. */
    travel(plan) {
      const aloft = state.kind === 'flight' && !state.done && state.place !== 'opened' && dissolve.u.shown.value === 1;
      const between = { id: plan.to, along: true, place: aloft ? 'under' : 'hiding', placeReady: false, done: false };
      const hours = { from: HOUR_OF[plan.from], to: HOUR_OF[plan.to], year: THEN };
      fly(flightAcross(plan, aloft ? { ...view.now } : null), { ...between, ...hours });
      if (aloft) tell('over');
      setTimeout(() => state.id === plan.to && lay(plan.to), LAY_AFTER);
    },
    /** The first look: the whole country, then down to the road. */
    reveal() {
      if (state.revealed) return;
      Object.assign(state, { revealed: true, time: 0 });
      if (!calm) view.glideTo(view.country(), COUNTRY_SHOWN);
    },
    /** what: 'road' or 'country' */
    look(what) {
      const to = what === 'country' ? view.country() : view.overview();
      state.introduced = true;
      leading = false;
      view.reset();
      view.glideTo(to, calm ? 0.01 : 1.8);
    },
    hand(kind, data) {
      if (state.kind !== 'free' || !state.revealed) return;
      state.introduced = true;
      leading = false;
      view.hand[kind](data);
    },
    /** Makes what is under way end soon. */
    skip() {
      if (state.kind === 'flight') way.hurry = HURRY;
      else if (state.kind === 'free') {
        state.introduced = true;
        leading = true;
        view.glideTo(view.overview(), 0.7);
      }
    },
    /** The place below can be seen. */
    open() {
      state.placeReady = true;
    },
  };
}
