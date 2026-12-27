import { smooth } from '../../actors/camel/math.js';
import { say } from '../words.js';

const LYING = 0.68; // how much lower the eyes are than when sitting

/** Sits down, or lies down on your back with lie: true, until you want to get up again. */
export default async function sit(thing, tools) {
  const { state } = tools.foot,
    seat = tools.point(thing),
    back = state.position.clone(),
    looked = { yaw: state.yaw, pitch: state.pitch };
  const yaw = thing.heading ?? state.yaw,
    turn = tools.wrapAngle(yaw - looked.yaw),
    pitch = thing.lie ? 0.95 : -0.04;
  const settle = (k) => {
    state.position.lerpVectors(back, seat, smooth(0, 0.75, k));
    state.sit = smooth(0.25, 1, k);
    if (thing.lie) state.sink = LYING * smooth(0.55, 1, k);
  };
  tools.hands.to('both', 'hang', 0.4);
  await tools.during(thing.lie ? 2.6 : 1.7, (k, t) => {
    settle(k);
    state.yaw = looked.yaw + turn * smooth(0, 0.8, k);
    state.pitch = looked.pitch + (pitch - looked.pitch) * smooth(0.3, 1, k);
    state.shown = !(thing.lie && k > 0.6);
    if (t > 1) tools.hands.to('both', 'lap', 0.7);
  });
  tools.let({ look: true });
  tools.hint('sit');
  tools.keepSketch();
  if (thing.note) {
    tools.caption({ title: say(thing.name), text: say(thing.note) });
    tools.leaveCaption(3 + say(thing.note).length / 14);
  }
  thing.run?.(tools.ctx, tools);
  await tools.until(() => tools.pressed() || tools.walking());
  tools.let({});
  tools.hands.rest(0.8);
  const from = state.pitch;
  await tools.during(thing.lie ? 2 : 1.3, (k) => {
    settle(1 - k);
    state.pitch = from + (Math.min(from, 0.1) - from) * smooth(0, 1, k);
    state.shown = !(thing.lie && k < 0.4);
  });
  state.sit = state.sink = 0;
}
