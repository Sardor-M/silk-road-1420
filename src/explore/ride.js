import { wrapAngle } from '../actors/camel/math.js';
import { word } from './words.js';

const NO_NOTE = 2.5;

/** Getting off the camel, and back on. */
export function createRide(ctx, { foot, eyes, clock, hands, companion, tools }) {
  const { camel } = ctx.modules,
    { state } = foot;

  function onFoot(spot, yaw) {
    foot.setLevel(null);
    foot.stand(spot.x, spot.z, yaw, spot.y ?? null);
    ctx.player = state;
    ctx.input.setMode('foot');
    camel?.setRider(false);
    state.shown = true;
  }

  return {
    async dismount() {
      const { state: ridden } = ctx.rider;
      await clock.until(() => Math.abs(ridden.speed) < 0.06);
      const looked = ctx.input.state.lookX,
        spot = companion.beside(looked);
      if (!spot) {
        tools.caption({ title: '', text: word('noRoom') });
        tools.leaveCaption(NO_NOTE);
        return false;
      }
      tools.hint(null);
      companion.lieDown();
      await clock.until(() => companion.lying);
      eyes.glide(1.7);
      onFoot(spot, wrapAngle(ridden.heading + looked + spot.side * 0.5));
      state.pitch = -0.12;
      // one hand stays on the saddle while the feet look for the ground
      const { position: p } = ridden;
      hands.rest();
      tools.reach(spot.side > 0 ? 'right' : 'left', { x: p.x, y: p.y + 1.15, z: p.z }, { time: 0.01 });
      await clock.wait(1.2);
      hands.rest();
      await clock.wait(0.5);
      return true;
    },

    async mount() {
      if (!companion.lying) {
        companion.lieDown();
        await clock.until(() => companion.lying);
      }
      const { position: p } = companion.state;
      tools.reach('right', { x: p.x, y: p.y + 1.2, z: p.z }, { time: 0.4 });
      await clock.wait(0.45);
      eyes.glide(1.6);
      this.takeSeat();
      await clock.wait(1.5);
      companion.getUp();
      await clock.until(() => companion.standing);
    },

    takeSeat() {
      state.shown = false;
      ctx.player = ctx.rider.state;
      ctx.input.setMode('ride');
      camel?.setRider(true);
    },
    onFoot,
    /** kind: 'carpet' when you steer it, 'tour' when it shows you around. */
    onCarpet(player, kind) {
      state.shown = false;
      ctx.player = player;
      ctx.input.unlock();
      ctx.input.setMode(kind === 'tour' ? 'tour' : 'air');
      camel?.setRider(false);
    },
  };
}
