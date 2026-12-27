import { isOver } from '../../audio/spoken.js';
import { say } from '../words.js';

const WALKED_AWAY = 3.6;

/** Somebody turns to you and says a few short lines. E or a tap goes on, walking away ends it. */
export default async function talk(thing, tools) {
  const { state } = tools.foot,
    person = tools.meet(thing);
  const away = () => Math.hypot(state.position.x - thing.point.x, state.position.z - thing.point.z) > WALKED_AWAY;
  tools.let({ look: true, walk: true });
  person.listen();
  tools.turnTo(person.face, 0.7);
  await tools.wait(0.75);
  tools.keepSketch(0.32);
  tools.hint('talk');
  for (const line of thing.lines ?? [thing.note]) {
    const words = say(line);
    tools.caption({ title: say(thing.name), text: words });
    person.speak();
    tools.pressed();
    await tools.until((t) => isOver(tools.ctx, t, words, 1.9 + words.length / 15, 0.7) || tools.pressed() || away());
    if (away()) break;
  }
  await thing.run?.(tools.ctx, tools);
  person.leave();
  tools.caption(null);
}
