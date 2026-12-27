import { clamp, damp, wrapAngle } from '../actors/camel/math.js';
import { slide } from '../ride/collision.js';
import { gaitAt } from './gait.js';

const WALK = 1.45,
  STROLL = 1.68,
  HURRY = 3.1,
  RUN = 4.3,
  BACK = 0.75,
  ASIDE = 0.85;
const RADIUS = 0.27;
const EYES = 1.66,
  SEATED = 0.7;
const STEP_UP = 0.4;
const FALL = 9.8,
  LEAP = 3.9; // metres a second, squared and not
const PITCH = [-1.36, 1.25];

/** A person on foot: where they stand, which way they look, how they move. */
export function createFoot(ctx, floors) {
  const place = ctx.place.foot || {},
    { Vector3 } = ctx.THREE;
  const state = {
    onFoot: true,
    shown: false,
    position: new Vector3(),
    yaw: 0,
    pitch: 0,
    sit: 0,
    sink: 0,
    vx: 0,
    vz: 0,
    speed: 0,
    turn: 0,
    phase: 0,
    distance: 0,
    blocked: false,
    /** Seen from behind you run faster and may turn on the spot. */
    behind: false,
    aloft: false,
    get heading() {
      return state.yaw;
    },
  };
  const eyes = new Vector3();
  let fall = 0,
    bump = 0,
    breath = 0,
    strength = 1;
  const solid = [];
  /** A roof or deck with bounds of its own, where the walls below do not matter: { minX, maxX, minZ, maxZ, y, solid }. */
  let level = null;

  const keepOut = (p) =>
    level
      ? slide(p, RADIUS, [level.solid ?? []], level)
      : ctx.collision.resolveOnFoot(p, RADIUS, { bounds: place.playable, groups: solid });
  function floorAt(x, z, limit) {
    if (level) return level.y;
    const y = floors.at(x, z, limit);
    // while the stairs here are still being read, nobody falls through them
    return floors.ready ? y : Math.max(y, state.position.y);
  }

  function stand(x, z, yaw, y = null) {
    state.position.set(x, 0, z);
    keepOut(state.position);
    const { x: px, z: pz } = state.position;
    state.position.y = y === null ? ctx.heightAt(px, pz) : Math.max(y, floorAt(px, pz, y + STEP_UP));
    Object.assign(state, { yaw, pitch: 0, vx: 0, vz: 0, speed: 0, sit: 0, sink: 0 });
    fall = 0;
    bump = 0;
    state.aloft = false;
  }

  function look({ x, y }) {
    state.yaw = wrapAngle(state.yaw + x);
    state.pitch = clamp(state.pitch + y, ...PITCH);
    state.turn = x;
  }

  /** walk: { x, z } to the right and ahead, -1..1 */
  function move(dt, walk, hurry) {
    const { behind } = state,
      run = behind ? RUN : HURRY;
    const pace = hurry && (behind || walk.z > 0.3) ? run : behind ? STROLL : WALK,
      sin = Math.sin(state.yaw),
      cos = Math.cos(state.yaw);
    const ahead = walk.z * (walk.z < 0 && !behind ? BACK : 1) * pace,
      right = walk.x * (behind ? 1 : ASIDE) * pace;
    const rate = behind ? (walk.x || walk.z ? 5 : 7) : walk.x || walk.z ? 7 : 10;
    state.vx = damp(state.vx, sin * ahead - cos * right, rate, dt);
    state.vz = damp(state.vz, cos * ahead + sin * right, rate, dt);

    const { position: p } = state,
      ox = p.x,
      oz = p.z;
    p.x += state.vx * dt;
    p.z += state.vz * dt;
    state.blocked = keepOut(p);
    let floor = floorAt(p.x, p.z, p.y + STEP_UP);
    const drop = p.y - floor;
    if (drop > 0.9 && fall === 0 && !state.aloft) {
      // nobody steps off a roof by mistake
      p.x = ox;
      p.z = oz;
      state.vx = state.vz = 0;
      state.blocked = true;
      floor = floorAt(p.x, p.z, p.y + STEP_UP);
    }
    land(dt, floor);
    const moved = Math.hypot(p.x - ox, p.z - oz);
    state.speed = dt > 0 ? damp(state.speed, moved / dt, 12, dt) : state.speed;
    if (state.speed < 0.02) state.speed = 0;
    state.distance += moved;
    step(moved);
  }

  function land(dt, floor) {
    const { position: p } = state;
    if (state.aloft && (fall < 0 || p.y > floor)) {
      fall += FALL * dt;
      p.y -= fall * dt;
      if (p.y > floor) return;
      p.y = floor;
      bump = -Math.min(0.12, fall * 0.03);
      fall = 0;
      state.aloft = false;
      ctx.events.emit('step', { x: p.x, z: p.z, speed: 3, foot: true });
    } else if (floor >= p.y - 0.3) {
      // the body follows a step at once, the eyes glide up behind it
      bump += p.y - floor;
      p.y = floor;
      fall = 0;
    } else {
      fall += FALL * dt;
      p.y = Math.max(floor, p.y - fall * dt);
      if (p.y === floor) {
        bump += Math.min(0.12, fall * 0.03);
        fall = 0;
      }
    }
    bump = clamp(damp(bump, 0, 11, dt), -0.45, 0.45);
  }

  function step(moved) {
    if (state.aloft) return;
    const pair = state.behind ? gaitAt(state.speed).stride : 1.3 + 0.26 * Math.max(0, state.speed - 1),
      before = Math.floor(state.phase * 2);
    state.phase += moved / pair;
    if (Math.floor(state.phase * 2) === before) return;
    const { x, y, z } = state.position;
    ctx.events.emit('step', { x, z, speed: state.speed, foot: true, raised: y - ctx.heightAt(x, z) > 0.06 });
  }

  /** Where the eyes are. steady: no motion of the steps or the breath. */
  function eyesAt(dt, steady) {
    strength = damp(strength, steady ? 0 : 1, 4, dt);
    breath += dt;
    const going = Math.min(1, state.speed / WALK),
      beat = state.phase * Math.PI * 4;
    const up = strength * (going * -0.011 * Math.cos(beat) + 0.0028 * Math.sin(breath * 1.5) * (1 - going));
    const aside = strength * going * 0.007 * Math.sin(beat / 2);
    const { position: p } = state;
    const height = EYES - state.sit * SEATED - state.sink + bump + up;
    eyes.set(p.x - Math.cos(state.yaw) * aside, p.y + height, p.z + Math.sin(state.yaw) * aside);
    return eyes;
  }

  return {
    state,
    solid,
    stand,
    look,
    move,
    eyesAt,
    setLevel(next) {
      level = next;
    },
    jump() {
      if (state.aloft || fall || state.sit) return;
      state.aloft = true;
      fall = -LEAP;
    },
    /** Whether something solid is at a point, seen from above. Up on a roof the walls below do not count. */
    blocked: (p, r) =>
      !level && state.position.y - ctx.heightAt(p.x, p.z) < 2.5 && ctx.collision.resolveOnFoot(p, r, { bounds: place.playable }),
  };
}
