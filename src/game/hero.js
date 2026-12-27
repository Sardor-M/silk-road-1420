import { clamp, damp, wrap } from '../actors/people/motion.js';
import { gaitAt } from '../explore/gait.js';

const LEAN = 0.022,
  BANK = 0.03; // radians for every metre a second squared
const TURN = 9,
  QUICKEST = 8.5; // how eagerly the body turns, and radians a second at most
const NECK = { yaw: 0.75, pitch: 0.4 };

/** The visitor as seen from behind: one of the townspeople, in robes of your own choice, who moves as you do. */
export function createHero(ctx, cast, save) {
  let now = null;
  const body = { speed: 0, turning: 0, lean: 0, bank: 0, yaw: 0, pitch: 0, air: 0, dip: 0 };
  const gait = { parts: { own_stand: 1, own_walk: 0, own_run: 0 }, phase: 0, clock: 0, stride: 1 };

  /** What the steps alone do not show: leaning into a start and a bend, a look ahead, a jump. */
  function carry(limbs) {
    const { lean, bank, yaw, pitch, air, dip } = body;
    if (dip > 0.002) limbs.sink(dip);
    if (air > 0.01) {
      for (const [side, high, ahead] of [
        ['L', 0.2, 0.1],
        ['R', 0.1, -0.12],
      ]) {
        const { x, y, z } = limbs.foot(side);
        limbs.leg(side, x, y + high * air, z + ahead * air);
      }
    }
    limbs.bend(lean, bank, yaw * 0.16);
    limbs.look(yaw * 0.7, pitch);
  }

  /** Lets go of the figure, so that others may move it. */
  function drop(p) {
    p.act = null;
    ctx.modules.people?.play?.(p, 'stand');
  }
  const chosen = () => cast.heroes.find(({ robe }) => robe === save.state.robe) ?? cast.heroes[0];

  function move(p, dt) {
    const me = ctx.player,
      { vx, vz, speed, aloft } = me,
      was = p.heading;
    p.x = me.position.x;
    p.z = me.position.z;
    p.y = aloft || Math.abs(me.position.y - p.y) > 0.6 ? me.position.y : damp(p.y, me.position.y, 20, dt);
    if (speed > 0.15 && Math.hypot(vx, vz) > 0.1) {
      const off = wrap(Math.atan2(vx, vz) - p.heading);
      p.heading += clamp(off * (1 - Math.exp(-TURN * dt)), -QUICKEST * dt, QUICKEST * dt);
    }

    const faster = clamp((speed - body.speed) / dt, -9, 9),
      turning = clamp(wrap(p.heading - was) / dt, -4, 4);
    body.speed = damp(body.speed, speed, 10, dt);
    body.turning = damp(body.turning, turning, 8, dt);
    body.lean = damp(body.lean, clamp(faster * LEAN, -0.1, 0.13), 6, dt);
    body.bank = damp(body.bank, clamp(body.turning * body.speed * BANK, -0.16, 0.16), 7, dt);
    const looking = wrap(me.yaw - p.heading),
      ahead = Math.abs(looking) < 2.1; // nobody turns the head right round
    body.yaw = damp(body.yaw, ahead ? clamp(looking, -NECK.yaw, NECK.yaw) : 0, 5, dt);
    body.pitch = damp(body.pitch, ahead ? clamp(me.pitch * 0.5, -NECK.pitch, NECK.pitch) : 0, 5, dt);
    if (body.air > 0.3 && !aloft) body.dip = 0.07; // the knees take the landing
    body.air = damp(body.air, aloft ? 1 : 0, aloft ? 9 : 16, dt);
    body.dip = damp(body.dip, 0, 7, dt);

    const { stand, walk, run, stride } = gaitAt(body.speed);
    Object.assign(gait.parts, { own_stand: stand, own_walk: walk, own_run: run });
    gait.stride = stride;
    gait.phase = me.phase;
    gait.clock += dt;
  }

  return {
    get person() {
      return now;
    },
    /** Hands the figure over to a game, which moves it from then on. */
    lend() {
      const p = chosen();
      if (now && now !== p) cast.hide(now);
      if (now === p) drop(p);
      now = null;
      return p;
    },
    update(dt) {
      const wanted = ctx.explore?.seenBehind ? chosen() : null;
      if (wanted !== now) {
        if (now) cast.hide(now);
        now = wanted;
        if (now) {
          Object.assign(now, { hidden: false, heading: ctx.player.heading, y: ctx.player.position.y, gait, act: carry });
          Object.assign(body, { speed: 0, turning: 0, lean: 0, bank: 0, yaw: 0, pitch: 0, air: 0, dip: 0 });
        }
      }
      if (!now || dt <= 0) return;
      move(now, dt);
      cast.play(now, 'gait');
    },
  };
}
