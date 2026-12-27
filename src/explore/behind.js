import { clamp, damp } from '../actors/camel/math.js';

const FAR = 3.5,
  NEAR = 0.9,
  SIDE = 0.42,
  HEAD = 1.56;
const STEP = 0.22,
  SKIN = 0.2; // metres between two looks at the way back, and what the camera keeps from walls
const PITCH = [-1.05, 0.62];

/** The camera behind somebody on foot. It comes closer where a wall stands at your back. */
export function createBehind(ctx, foot) {
  const { state } = foot,
    eye = new ctx.THREE.Vector3(),
    target = new ctx.THREE.Vector3(),
    probe = { x: 0, z: 0 };
  let far = FAR,
    height = null;

  return {
    /** Where the view turns about: the head of the one who walks. */
    head: target,
    fresh() {
      height = null;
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
        side = SIDE + aim * 0.2,
        most = FAR - aim * 1.5;
      target.set(p.x - cos * side, height + HEAD, p.z + sin * side);
      let room = most;
      for (let d = NEAR; d <= most; d += STEP) {
        probe.x = target.x - sin * flat * d;
        probe.z = target.z - cos * flat * d;
        if (!foot.blocked(probe, SKIN)) continue;
        room = Math.max(NEAR, d - STEP);
        break;
      }
      far = room < far ? room : damp(far, room, 3, dt);
      eye.set(target.x - sin * flat * far, target.y + up * far, target.z - cos * flat * far);
      eye.y = Math.max(eye.y, ctx.heightAt(eye.x, eye.z) + 0.35, state.position.y + 0.3);
      camera.position.copy(eye);
      camera.rotation.set(pitch * 0.96 - 0.04, yaw + Math.PI, 0, 'YXZ');
    },
  };
}
