/** World heading of the sunrise with the caravan under it. */
const SUNRISE = -0.62;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** While the ferry moves, the rider's view turns gently toward the sunrise, unless the rider looks around. */
export function createGaze(ctx) {
  let turned = null;
  return {
    begin() {
      turned = null;
    },
    /** ahead: time to look where the ferry lands. */
    update(dt, heading, ahead) {
      const input = ctx.input.state;
      if (input.steer) {
        // nothing to steer, so the keys turn the head
        input.lookX += input.steer * dt * 1.3;
        turned = NaN;
      }
      if (turned === null) turned = input.lookX;
      // with the walking key held, the shared input pulls the view back to straight ahead: that is not the rider looking around
      const pulled = input.throttle > 0 && Math.abs(input.lookX - turned * Math.exp(-dt * 1.6)) < 1e-4;
      if (Number.isNaN(turned) || (!pulled && Math.abs(input.lookX - turned) > 1e-6)) {
        turned = NaN;
        return;
      }
      const home = ahead ? 0 : wrap(SUNRISE - heading);
      input.lookX = turned += (home - turned) * (1 - Math.exp(-dt * 0.8));
    },
  };
}
