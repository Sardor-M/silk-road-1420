import { isOver } from '../../audio/spoken.js';
import { say } from '../../explore/words.js';
import { STORIES } from './story.js';
import { HALT } from './world/camps.js';

/** Both palms toward the fire for a while. */
export async function warmHands(ctx, { hands, reach, wait }) {
  const { x, z } = HALT.hearth,
    eye = ctx.camera.position,
    away = Math.hypot(eye.x - x, eye.z - z) || 1;
  const toEye = { x: (eye.x - x) / away, z: (eye.z - z) / away };
  for (const [hand, side] of [
    ['left', 0.12],
    ['right', -0.12],
  ]) {
    const at = { x: x + toEye.x * 0.55 + toEye.z * side, y: 0.88, z: z + toEye.z * 0.55 - toEye.x * side };
    reach(hand, at, { fingers: 'flat', time: 0.9 });
  }
  await wait(3.4);
  hands.rest();
}

export async function drink(cup, { during, hands, reach, sound, wait }) {
  const rest = cup.position.clone();
  reach('right', rest, { fingers: 'rim', time: 0.7 });
  await wait(0.75);
  sound('drink', { at: rest });
  await during(2.2, (k) => {
    cup.position.y = rest.y + 0.3 * Math.sin(k * Math.PI);
    reach('right', cup.position, { fingers: 'rim', time: 0.1 });
  });
  cup.position.copy(rest);
  sound('pottery', { at: rest });
  hands.rest();
}

export async function writeInSoot(at, { hands, reach, wait }) {
  reach('right', at, { fingers: 'point' });
  await wait(1.5);
  hands.rest();
}

/** One tale after another, a few sentences at a time, for as long as you stay. */
let told = 0;
export async function listen({ caption, ctx, until, wait }) {
  const { title, lines } = STORIES[told++ % STORIES.length];
  await wait(0.6);
  for (const line of lines) {
    const text = say(line);
    caption({ title: say(title), text });
    ctx.events.emit('voice', { text, earnest: true });
    await until((t) => isOver(ctx, t, text, 2.4 + text.length / 15, 0.9));
  }
  ctx.events.emit('voice end');
  caption(null);
}
