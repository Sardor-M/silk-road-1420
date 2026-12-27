import { LAYOUT } from '../../layout.js';
import { inBerth, intoRiver, isNorth } from '../plan.js';
import { createGaze } from './gaze.js';
import { aboard, hull } from './hold.js';
import { createReach } from './reach.js';
import { createWalls } from './walls.js';

const { ferry: F, playable: P } = LAYOUT,
  HALF = F.length / 2;
/** Seconds: with somebody aboard, empty, and to get up to speed. */
const CROSSING = 36,
  EMPTY = 26,
  EASE = 5;
/** Seconds in which the ramps go up and down, and after which a call from the ferryman is answered. */
const CAST_OFF = 1.7,
  MAKE_FAST = 1.5,
  CALL = 0.6;
const STILL = { throttle: 0, steer: 0, hurry: false };
const JUMP = 12,
  DROWNED = -0.64;
const clamp01 = (v) => Math.min(1, Math.max(0, v)),
  smooth = (v) => v * v * (3 - 2 * v);
const berth = (side) => (side > 0 ? F.north : F.south),
  rampAt = (side) => (side > 0 ? 'north' : 'south');

/** Share of the way after `t` of `total` seconds: speeds up, runs steadily, slows down. */
function wayAt(t, total) {
  const top = 1 / (total - EASE),
    end = total - t;
  if (t < EASE) return (top * t * t) / (2 * EASE);
  return end < EASE ? 1 - (top * end * end) / (2 * EASE) : top * (t - EASE / 2);
}

/**
 * The ferry's timetable, and everybody's place on it.
 *
 * docked -> casting off -> crossing -> making fast -> docked on the other side.
 * It leaves when a rider stands on the deck or a visitor on foot has asked the ferryman, and comes back empty when
 * the visitor is on the other bank. Under way a ridden camel is held to its place; people on foot walk about.
 */
export function createCrossing(ctx, ground) {
  const s = {
    x: F.north,
    side: 1,
    to: 1,
    phase: 'docked',
    clock: 0,
    total: CROSSING,
    speed: 0,
    bob: 0,
    ramps: { north: 1, south: 0 },
    asked: false,
    held: false,
  };
  const reachable = createReach(ctx.collision),
    walls = createWalls(),
    gaze = createGaze(ctx),
    last = { x: NaN, z: NaN };
  let drive = null,
    spot = 0,
    still = 0,
    wait = 0;
  /** Whether the deck was empty since the last landing: nobody is taken straight back. */
  let cleared = true;

  /** On the carpet nobody is a passenger, and nobody needs to be saved from the river. */
  const flying = () => (ctx.carpet?.state ?? 'none') !== 'none';
  const open = (side) => s.phase === 'docked' && s.side === side;

  /** Height of the deck or a lowered ramp at a point, or null beside the ferry. */
  function deckAt(x, z) {
    if (Math.abs(z - F.z) > F.width / 2) return null;
    const dx = x - s.x,
      over = Math.abs(dx) - HALF,
      deck = F.deck + s.bob;
    if (over <= 0) return deck;
    if (over > F.ramp || s.ramps[rampAt(dx)] < 0.98) return null;
    const foot = Math.max(ground(s.x + Math.sign(dx) * (HALF + F.ramp), z), -0.05) + 0.03;
    return Math.max(deck + (foot - deck) * (over / F.ramp), ground(x, z));
  }

  function release() {
    if (ctx.drive === STILL) ctx.drive = drive;
    s.held = false;
  }
  function depart(total) {
    Object.assign(s, { phase: 'casting', clock: 0, to: -s.side, total, asked: false });
    cleared = false;
  }
  /** A camel cannot step off while it is ridden across. */
  function hold() {
    if (s.held) return;
    if (ctx.drive !== STILL) drive = ctx.drive;
    ctx.drive = STILL;
    s.held = true;
    gaze.begin();
  }
  function dockAt(side) {
    release();
    Object.assign(s, { side, to: side, x: berth(side), phase: 'docked', clock: 0, speed: 0, asked: false });
    Object.assign(s.ramps, { north: side > 0 ? 1 : 0, south: side > 0 ? 0 : 1 });
    cleared = true;
  }

  const roomy = (x, z) =>
    [
      [0, 0],
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
    ].every(([a, b]) => reachable(x + a, z + b));
  const inside = (x, z) => x > P.minX + 2 && x < P.maxX - 2 && z > P.minZ + 2 && z < P.maxZ - 2;
  /** Nobody stays in deep water or inside the reeds, for example after opening a link. */
  function rescue(p, onFoot) {
    const drowned = deckAt(p.x, p.z) === null && ground(p.x, p.z) < DROWNED;
    if (onFoot || inBerth(p.x, p.z) ? !drowned : reachable(p.x, p.z)) return;
    for (let r = 1; r < 60; r++) {
      for (let k = 0, n = Math.ceil(r * 3); k < n; k++) {
        const a = (k / n) * Math.PI * 2,
          x = p.x + Math.sin(a) * r,
          z = p.z + Math.cos(a) * r;
        if (!inside(x, z) || inBerth(x, z) || !roomy(x, z)) continue;
        Object.assign(p, { x, z, y: ground(x, z) });
        return;
      }
    }
    ctx.rider.reset();
  }

  /** Takes the camel along by dx, its planted feet too, so that they stay on their planks. */
  function carryCamel(dx) {
    const { position } = ctx.rider.state,
      walker = ctx.modules.camel?.walker;
    position.x += dx;
    if (!walker) return;
    if (walker.prev) walker.prev.x += dx;
    for (const f of walker.feet.list) {
      f.x += dx;
      f.fromX += dx;
    }
  }

  function waitForPassengers(dt, visitor, onDeck) {
    const p = visitor.position,
      ashore = (s.x - p.x) * s.side;
    if (!onDeck && !aboard(ctx.rider.state.position.x, ctx.rider.state.position.z)) cleared = true;
    still = onDeck && Math.abs(visitor.speed) < 0.15 ? still + dt : 0;
    if (onDeck && visitor.onFoot && s.asked && s.clock > CALL && still > 0.4) depart(CROSSING);
    else if (onDeck && !visitor.onFoot && cleared && (ashore > -0.6 || (ashore > -3.4 && still > 1.2))) {
      depart(CROSSING);
      hold();
    } else if (!onDeck && isNorth(p.x, p.z) !== s.side > 0 && intoRiver(p.x, p.z) < -1) {
      if ((wait += dt) > 1.5) depart(EMPTY);
    } else wait = 0;
  }

  const phases = {
    docked: waitForPassengers,
    casting() {
      s.ramps[rampAt(s.side)] = smooth(1 - clamp01(s.clock / CAST_OFF));
      if (s.clock < CAST_OFF) return;
      Object.assign(s, { phase: 'crossing', clock: 0 });
      spot = ctx.rider.state.position.x - s.x;
    },
    crossing() {
      s.x = berth(s.side) + (berth(-s.side) - berth(s.side)) * wayAt(Math.min(s.clock, s.total), s.total);
      if (s.clock >= s.total) Object.assign(s, { phase: 'landing', clock: 0, x: berth(-s.side), side: -s.side });
    },
    landing() {
      s.ramps[rampAt(s.side)] = smooth(clamp01(s.clock / MAKE_FAST));
      if (s.clock < MAKE_FAST) return;
      Object.assign(s, { phase: 'docked', clock: 0 });
      release();
    },
  };

  function update(dt, t) {
    const visitor = ctx.player,
      camel = ctx.rider?.state;
    if (!visitor || ctx.paused) return;
    const p = visitor.position,
      aloft = flying();
    // a link, the reset key, or the first frame
    if (!aloft && !(Math.hypot(p.x - last.x, p.z - last.z) < JUMP)) {
      rescue(p, visitor.onFoot);
      dockAt(isNorth(p.x, p.z) ? 1 : -1);
    }
    s.bob = 0.012 * Math.sin(t * 0.9) + 0.006 * Math.sin(t * 1.7 + 1);
    const before = s.x,
      onDeck = !aloft && aboard(p.x, p.z, F.ramp);
    const withCamel = aboard(camel.position.x, camel.position.z);
    s.clock += dt;
    phases[s.phase](dt, visitor, onDeck);

    const dx = s.x - before;
    s.speed = dt > 0 ? dx / dt : 0;
    if (withCamel && s.phase !== 'docked') carryCamel(dx);
    if (visitor.onFoot && onDeck) p.x += dx;
    if (s.held && !visitor.onFoot) {
      if (!aloft) gaze.update(dt, camel.heading, s.phase === 'landing' || s.total - s.clock < 5);
      if (s.phase !== 'casting') {
        camel.speed = camel.turn = 0;
        camel.position.x = s.x + spot;
      }
    }
    Object.assign(last, { x: p.x, z: p.z });
    Object.assign(hull, { x: s.x, bob: s.bob });
    walls.place(s.x, open);
  }

  walls.place(s.x, open);
  return {
    state: s,
    colliders: walls.colliders,
    deckAt,
    update,
    /** A visitor on foot wants to cross. */
    ask() {
      if (s.phase === 'docked') Object.assign(s, { asked: true, clock: 0 });
    },
  };
}
