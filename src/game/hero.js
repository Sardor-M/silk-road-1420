import { turnTo } from '../actors/people/motion.js';

const STRIDE_KEPT = 0.74; // share of a runner's way that the legs show, or they would patter

/** The visitor as seen from behind: one of the townspeople, in robes of your own choice. */
export function createHero(ctx, cast, save) {
  let now = null;

  /** A little slower than it began before a movement ends, or it would flicker between two of them. */
  function clipFor(speed, was) {
    const over = (limit, on) => speed > limit * (on ? 0.82 : 1);
    if (!over(0.18, was !== 'stand')) return 'stand';
    if (!over(2.2, was === 'hurry' || was === 'run')) return 'walk';
    return over(3.0, was === 'run') ? 'run' : 'hurry';
  }

  return {
    get person() {
      return now;
    },
    /** Hands the figure over to a game, which moves it from then on. */
    lend() {
      const p = cast.heroes.find(({ robe }) => robe === save.state.robe) ?? cast.heroes[0];
      if (now && now !== p) cast.hide(now);
      now = null;
      return p;
    },
    update(dt) {
      const wanted = ctx.explore?.seenBehind ? (cast.heroes.find((p) => p.robe === save.state.robe) ?? cast.heroes[0]) : null;
      if (wanted !== now) {
        if (now) cast.hide(now);
        now = wanted;
        if (now) Object.assign(now, { hidden: false, heading: ctx.player.heading });
      }
      if (!now || dt <= 0) return;
      const { position: p, vx, vz, speed, aloft } = ctx.player;
      const moved = Math.min(dt * 6, Math.hypot(p.x - now.x, p.z - now.z));
      now.x = p.x;
      now.y = p.y;
      now.z = p.z;
      if (speed > 0.2 && Math.hypot(vx, vz) > 0.1) turnTo(now, Math.atan2(vx, vz), 11, dt);
      now.travelled += (aloft ? 0.25 : 1) * moved * (speed > 2.9 ? STRIDE_KEPT : 1);
      cast.play(now, clipFor(speed, now.clipName));
    },
  };
}
