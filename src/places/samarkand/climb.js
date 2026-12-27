import { smooth } from '../../actors/camel/math.js';
import { ARCH, FLOOR, LOOKOUT, PORTAL, SIDE_ROOM, STAIR } from '../../world/madrasa/plan.js';
import { onStair } from '../../world/madrasa/parts/stair.js';

/** The door of the stair, in the small room north of the gate, and the roof before the stair head. */
export const STAIR_DOOR = { x: SIDE_ROOM.x, y: FLOOR, z: -ARCH.depth - SIDE_ROOM.deep + 0.7 };
export const STAIR_HEAD = { x: STAIR.x - 2.5, y: PORTAL.top, z: STAIR.z };
const HEAD = STAIR.radius + 0.35;
const ROOF = {
  minX: -PORTAL.half + 0.7,
  maxX: PORTAL.half - 0.7,
  minZ: -PORTAL.depth + 0.6,
  maxZ: -0.7,
  y: PORTAL.top,
  solid: [
    { type: 'box', x: STAIR.x, z: STAIR.z, w: HEAD * 2, d: HEAD * 2 },
    { type: 'circle', x: LOOKOUT.x + 0.75, z: LOOKOUT.z + 0.1, r: 0.5 },
    { type: 'circle', x: LOOKOUT.x + 3, z: LOOKOUT.z + 0.2, r: 0.7 },
  ],
};
const STEPS_A_SECOND = 2.9,
  SHOWN = 15;

/** Walks from the present spot to another one. */
async function walk({ x, y, z, heading }, seconds, tools) {
  const { state } = tools.foot,
    from = state.position.clone(),
    to = tools.vector({ x, y, z }),
    start = state.yaw,
    turn = tools.wrapAngle(heading - start);
  await tools.during(seconds, (k) => {
    state.position.lerpVectors(from, to, smooth(0, 1, k));
    state.yaw = start + turn * smooth(0, 0.8, k);
    state.pitch *= 0.97;
  });
}

/** Steps `from` to `to` of the winding stair. */
async function wind(from, to, tools) {
  const { state } = tools.foot,
    way = Math.sign(to - from);
  let last = Math.floor(from);
  await tools.during(Math.abs(to - from) / STEPS_A_SECOND, (k) => {
    const step = from + (to - from) * k,
      at = onStair(step, way);
    state.position.set(at.x, at.y, at.z);
    state.yaw = tools.wrapAngle(at.heading);
    state.pitch = way > 0 ? 0.1 : -0.38;
    if (Math.floor(step) === last) return;
    last = Math.floor(step);
    tools.ctx.events.emit('step', { x: at.x, y: at.y, z: at.z, speed: 1, foot: true, raised: true });
  });
}

/**
 * Up to the roof of the portal, or down. Every turn of the stair looks like the last one, so only the first and
 * the last are walked: between them the climber is moved by whole turns, which cannot be seen.
 */
export async function takeStair(up, tools) {
  const { steps, around } = STAIR,
    skipped = Math.floor((steps - 2 * SHOWN) / around) * around;
  const near = up ? { ...STAIR_DOOR, heading: Math.PI } : { x: STAIR.x - 1.1, y: PORTAL.top, z: STAIR.z, heading: Math.PI / 2 };
  await walk(near, 1.2, tools);
  tools.sound('door', { at: near });
  if (up) {
    await wind(1, SHOWN, tools);
    await wind(SHOWN + skipped, steps, tools);
    await walk({ ...STAIR_HEAD, heading: -Math.PI / 2 + 0.5 }, 1.8, tools);
    tools.stand(STAIR_HEAD, ROOF);
  } else {
    await wind(steps, steps - SHOWN, tools);
    await wind(steps - SHOWN - skipped, 1, tools);
    tools.sound('door', { at: STAIR_DOOR });
    tools.stand(STAIR_DOOR, null);
    tools.foot.state.yaw = 0;
  }
}
