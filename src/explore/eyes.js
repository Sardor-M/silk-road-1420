import { damp, smooth } from '../actors/camel/math.js';
import { calm, store } from '../ui/dom.js';
import { ZOOM } from '../ride/camera.js';
import { createBehind } from './behind.js';

const ARC = 0.1; // how far a change of place swings upward, in metres

/** The camera of somebody on foot, and the glide between the saddle and the ground. */
export function createEyes(ctx, foot) {
  const { camera } = ctx,
    { Vector3, Quaternion } = ctx.THREE;
  const from = { position: new Vector3(), turn: new Quaternion() };
  const behind = createBehind(ctx, foot);
  let was = false;
  let glide = null,
    steady = store.get('steady', false);

  const api = {
    head: behind.head,
    get gliding() {
      return !!glide;
    },
    get steady() {
      return steady;
    },
    set steady(on) {
      steady = on;
      store.set('steady', on);
    },

    /** The next `seconds` lead from where the camera is to wherever it belongs then. */
    glide(seconds) {
      from.position.copy(camera.position);
      from.turn.copy(camera.quaternion);
      glide = { t: 0, seconds };
    },
    /** Without onFoot the camera already stands in its place and only the glide is added. */
    update(dt, onFoot) {
      const now = !!onFoot && foot.state.behind;
      if (now !== was) {
        was = now;
        behind.fresh();
        if (onFoot && !glide) api.glide(0.5);
      }
      if (now) behind.place(dt, camera);
      if (onFoot) {
        const { yaw, pitch } = foot.state;
        if (!now) {
          camera.position.copy(foot.eyesAt(dt, steady || calm.matches));
          camera.rotation.set(pitch, yaw + Math.PI, 0, 'YXZ');
        }
        const fov = ctx.params.fov - (ctx.input.state.aim ?? 0) * ZOOM;
        if (Math.abs(camera.fov - fov) > 0.01) {
          camera.fov = damp(camera.fov, fov, 6, dt);
          camera.updateProjectionMatrix();
        }
      }
      if (!glide) return;
      glide.t += dt;
      const k = smooth(0, 1, glide.t / glide.seconds);
      camera.position.lerpVectors(from.position, camera.position, k);
      camera.position.y += Math.sin(Math.PI * k) * ARC;
      camera.quaternion.slerpQuaternions(from.turn, camera.quaternion, k);
      if (glide.t >= glide.seconds) glide = null;
    },
  };
  return api;
}
