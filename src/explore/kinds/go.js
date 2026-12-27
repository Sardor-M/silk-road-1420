import { smooth } from '../../actors/camel/math.js';
import { say } from '../words.js';

const CLIMB = 0.75,
  STRIDE = 1.2; // metres a second
const RUNG = 0.31;
const LEAN = 0.4; // share of the way across that the slant of the ladder covers

/**
 * Takes you somewhere you cannot walk to: up a ladder, over a stair, into a boat.
 * to: { x, y, z, heading }, level: the floor up there, aside: where to step from the last rung.
 * ladder: true for hands on the rungs, from `foot`, looking toward `facing`.
 */
export default async function go(thing, tools) {
  const { state } = tools.foot,
    { to, ladder, aside } = thing;
  const from = state.position.clone(),
    foot = ladder ? (thing.foot ?? from) : from;
  const start = state.yaw,
    turn = tools.wrapAngle((ladder ? (thing.facing ?? to.heading) : to.heading) - start);
  if (ladder) {
    await tools.during(0.7, (k) => {
      state.position.lerpVectors(from, foot, smooth(0, 1, k));
      state.yaw = start + turn * smooth(0, 1, k);
      state.pitch *= 1 - k * 0.2;
    });
    await climb(state, foot, to, tools);
    const end = aside ?? to,
      along = state.yaw,
      round = tools.wrapAngle(end.heading - along),
      last = state.position.clone();
    await tools.during(aside ? 1.3 : 0.9, (k) => {
      state.position.lerpVectors(last, tools.vector(end), smooth(0, 1, k));
      state.yaw = along + round * smooth(0, 1, k);
    });
  } else {
    const way = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    await tools.during(Math.max(1, way / STRIDE), (k) => {
      state.position.lerpVectors(from, tools.vector(to), smooth(0, 1, k));
      state.position.y += Math.sin(Math.PI * k) * 0.12;
      state.yaw = start + turn * smooth(0, 0.7, k);
      state.phase = (k * way) / 1.4;
    });
  }
  tools.stand(aside ?? to, thing.level ?? null);
  await thing.run?.(tools.ctx, tools);
  if (!thing.note) return;
  tools.keepSketch(0.8);
  tools.caption({ title: say(thing.name), text: say(thing.note) });
  tools.leaveCaption(2.5 + say(thing.note).length / 16);
}

/** Up or down a ladder, hand over hand. The last step leads onto the floor, the first one down leads off it. */
async function climb(state, foot, to, tools) {
  const start = state.position.clone(),
    rise = to.y - start.y,
    seconds = Math.abs(rise) / CLIMB + 0.8;
  const up = rise > 0,
    step = 0.8 / seconds;
  let rung = -1;
  await tools.during(seconds, (k) => {
    const high = up ? smooth(0, 1 - step, k) : smooth(step, 1, k),
      leave = up ? smooth(1 - step * 1.3, 1, k) : smooth(0, step * 1.3, k);
    const over = leave + (high - leave) * LEAN;
    const pulled = high + (0.1 * Math.sin((high * rise * Math.PI) / RUNG)) / Math.max(1, Math.abs(rise));
    state.position.set(start.x + (to.x - start.x) * over, start.y + rise * pulled, start.z + (to.z - start.z) * over);
    const at = Math.floor((high * Math.abs(rise)) / RUNG);
    if (at === rung) return;
    rung = at;
    const [holds, moves] = at % 2 ? ['left', 'right'] : ['right', 'left'];
    tools.hands.to(moves, 'climb', 0.32);
    tools.hands.to(holds, 'rung', 0.36);
    tools.sound('wood', { at: state.position });
  });
  tools.hands.rest();
}
