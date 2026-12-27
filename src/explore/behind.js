import { clamp, damp, wrapAngle } from '../actors/camel/math.js';

const FAR = 3.5,
  NEAR = 0.3,
  SIDE = 0.42,
  HEAD = 1.56;
const STEP = 0.2,
  SKIN = 0.2; // metres between two looks at the way back, and what the camera keeps from walls
const INSIDE = 0.1; // nearer to a wall than this, the camera gives way at once
const SOON = [0, 0.08, 0.16]; // seconds
const THIN = 3; // looks in a row that may be blocked: a post passes by without pulling the camera in
const OVER = { from: 1.7, rise: 0.55 }; // closer than this the camera also rises, to look over the shoulder
const PITCH = [-1.05, 0.62];

/** The camera behind somebody on foot. It comes closer where a wall stands at your back. */
export function createBehind(ctx, foot) {
  const { state } = foot,
    eye = new ctx.THREE.Vector3(),
    target = new ctx.THREE.Vector3(),
    probe = { x: 0, z: 0 };
  let far = FAR,
    beside = SIDE,
    height = null,
    swing = 0,
    before = 0;

  const blockedAt = (x, z, skin = SKIN) => {
    probe.x = x;
    probe.z = z;
    return foot.blocked(probe, skin);
  };
  /** How far the camera may go back from the shoulder. */
  function roomBehind(yaw, flat, most) {
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    let last = NEAR,
      wall = 0;
    for (let d = NEAR + STEP; d <= most + 0.01; d += STEP) {
      if (!blockedAt(target.x - sin * flat * d, target.z - cos * flat * d)) {
        last = d;
        wall = 0;
      } else if (++wall > THIN) break;
    }
    return last;
  }
  /** How far the view may stand beside the head before the shoulder is in a wall. */
  function roomBeside(p, sin, cos, most) {
    let side = 0;
    while (side < most && !blockedAt(p.x - cos * (side + 0.1), p.z + sin * (side + 0.1))) side += 0.1;
    return Math.min(side, most);
  }

  return {
    /** Where the view turns about: the head of the one who walks. */
    head: target,
    fresh() {
      height = null;
      swing = 0;
      before = state.yaw;
      far = FAR;
      beside = SIDE;
    },
    place(dt, camera) {
      const { position: p, yaw } = state,
        pitch = clamp(state.pitch, ...PITCH);
      height = height === null ? p.y : damp(height, p.y, 14, dt);
      const sin = Math.sin(yaw),
        cos = Math.cos(yaw),
        flat = Math.cos(pitch),
        up = -Math.sin(pitch) + 0.1;
      const aim = ctx.input.state.aim ?? 0,
        most = FAR - aim * 1.5;
      beside = damp(beside, roomBeside(p, sin, cos, SIDE + aim * 0.2), 9, dt);
      target.set(p.x - cos * beside, height + HEAD, p.z + sin * beside);
      swing = damp(swing, dt > 0 ? wrapAngle(yaw - before) / dt : 0, 12, dt);
      before = yaw;
      // in a turn, also the wall the camera is about to meet
      const room = Math.min(...(Math.abs(swing) > 0.4 ? SOON : [0]).map((t) => roomBehind(yaw + swing * t, flat, most)));
      far = damp(far, room, room < far ? 18 : 2.5, dt);
      // a quick turn towards a wall: never look out of the wall itself
      while (far > NEAR && blockedAt(target.x - sin * flat * far, target.z - cos * flat * far, INSIDE)) far = Math.max(NEAR, far - 0.1);
      const over = Math.max(0, OVER.from - far) * OVER.rise;
      eye.set(target.x - sin * flat * far, target.y + up * far + over, target.z - cos * flat * far);
      eye.y = Math.max(eye.y, ctx.heightAt(eye.x, eye.z) + 0.35, state.position.y + 0.3);
      camera.position.copy(eye);
      camera.rotation.set(pitch * 0.96 - 0.04 - over * 0.35, yaw + Math.PI, 0, 'YXZ');
    },
  };
}
