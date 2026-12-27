import { store } from '../ui/dom.js';
import { TIME_ORDER } from '../sky/times.js';

const HOURS = 210,
  SLOW = 45; // seconds between two changes of the light, and how long one takes

/** Time that passes by itself while you play: dawn, day, dusk, night, and round again. */
export function createDay(ctx, { onHour }) {
  let on = store.get('day', true),
    left = HOURS,
    mine = false;
  ctx.events.on('time', () => {
    if (!mine) left = HOURS;
  });

  return {
    get on() {
      return on;
    },
    set on(value) {
      on = value;
      left = HOURS;
      store.set('day', value);
    },
    update(dt) {
      if (!on || (left -= dt) > 0) return;
      const next = TIME_ORDER[(TIME_ORDER.indexOf(ctx.sky.time) + 1) % TIME_ORDER.length];
      left = HOURS + SLOW;
      mine = true;
      ctx.sky.setTime(next, { seconds: SLOW });
      mine = false;
      onHour(next);
    },
    /** For tests. */
    soon() {
      left = 0;
    },
  };
}
