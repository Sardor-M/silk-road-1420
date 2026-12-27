const LOOK = 0.09; // seconds between two looks to the sides
const NEAR = 2.6; // metres: walls nearer than this are heard rushing by
const FAST = 8; // metres a second below which nothing rushes
const PEACE = 1.8; // seconds between two of these sounds on one side

/** Tells the sound when something solid goes by close to the ears: posts, corners, the edge of an arch. */
export function createCloseCalls(ctx, space) {
  const { Vector3 } = ctx.THREE,
    sides = [1, -1].map((side) => ({ side, near: false, quiet: 0 }));
  let clock = 0;

  return (dt, { position: p, heading, speed }) => {
    for (const s of sides) s.quiet -= dt;
    if ((clock -= dt) > 0 || speed < FAST || !space.ready) return;
    clock = LOOK;
    for (const s of sides) {
      const x = p.x + Math.cos(heading) * s.side * NEAR,
        z = p.z - Math.sin(heading) * s.side * NEAR,
        near = !space.free(x, p.y, z);
      if (near && !s.near && s.quiet <= 0) {
        s.quiet = PEACE;
        ctx.events.emit('sound at', { name: 'rush', at: new Vector3(x, p.y + 0.8, z), level: Math.min(2, speed / 14) });
      }
      s.near = near;
    }
  };
}
