import { smoothstep } from '../../../../world/landscape/noise.js';
import { eagleShape } from './shapes.js';
import { troop } from './troop.js';

/** An eagle that circles over the salt until the storm comes. */
export function createEagle(ctx, front, storm) {
  const eagle = troop(eagleShape(), 1, front, { flap: 0.22 });
  let turn = 0;
  function update(dt, t) {
    eagle.mesh.visible = storm.at < 0.9 && ctx.sky.time !== 'night';
    if (!eagle.mesh.visible) return;
    turn += dt * 0.2;
    const x = 24 + Math.cos(turn) * 34,
      z = -132 + Math.sin(turn) * 30,
      beat = smoothstep(0.75, 0.95, Math.sin(t * 0.37));
    eagle.put(
      0,
      x,
      27 + 4 * Math.sin(t * 0.21),
      z,
      Math.atan2(-Math.sin(turn) * 34, Math.cos(turn) * 30),
      1.15,
      t * 9 * (beat > 0 ? 1 : 0),
      beat,
      0.34,
    );
    eagle.done();
  }
  return { meshes: [eagle.mesh], update };
}
