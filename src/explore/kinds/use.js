import { say } from '../words.js';

/** The hand goes to the thing and something happens, told by the thing's own run(ctx, tools). */
export default async function use(thing, tools) {
  tools.let({ look: true });
  if (thing.run) await thing.run(tools.ctx, tools);
  else {
    tools.reach('right', tools.point(thing));
    await tools.wait(0.9);
  }
  tools.keepSketch();
  tools.hands.rest();
  if (!thing.note) return;
  const note = say(thing.note);
  tools.caption({ title: say(thing.name), text: note });
  tools.leaveCaption(2.4 + note.length / 16);
}
