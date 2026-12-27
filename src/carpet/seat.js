import { clamp, damp, lerp, smooth, wrapAngle } from '../actors/camel/math.js';
import { calm } from '../ui/dom.js';
import { ARRIVALS } from '../atlas/arrivals.js';
import { SEAT } from './cloth.js';
import { widerAt } from './film.js';

const EYES = { up: 0.8, ahead: 0.16 }; // metres from the seat
const LOOK_DOWN = -0.07;
const LOWEST = [-1.2, -0.42]; // how far down you can look, ahead and to the side, where your arm would end
const GUIDED = -0.18; // the same to the side for a guided flight, or the sleeve would fill the picture
const ROLL = 0.28,
  CALM_ROLL = 0.06; // the share of the carpet's bank that the horizon gets
const GRIP = { back: 0.082, over: 0.04, lean: -0.34 };

/** What you see from the carpet, and where your hands hold it. */
export function createSeat(ctx, cloth, state) {
  const { camera } = ctx,
    { Vector3, Quaternion, Matrix4 } = ctx.THREE,
    { object } = cloth;
  const hand = () => ({ at: new Vector3(), turn: new Quaternion() }),
    edge = { at: new Vector3(), along: new Vector3(), up: new Vector3() };
  const seat = { body: object, at: new Vector3(), heading: 0, wind: 0, L: hand(), R: hand() },
    basis = new Matrix4();
  const fingers = new Vector3(),
    back = new Vector3(),
    thumb = new Vector3(),
    eye = new Vector3();
  const {
    haze,
    path: [[[, top]]],
  } = ARRIVALS[ctx.place.id];
  let pitch = LOOK_DOWN,
    roll = 0,
    bob = 0,
    cut = false,
    mist = 0;

  /** The hands come over the curled edge from behind, thumbs inward. */
  function hold(which, side, dive) {
    const { at, turn } = which,
      c = Math.cos(GRIP.lean),
      s = Math.sin(GRIP.lean);
    cloth.edge(side, edge);
    fingers.copy(edge.up).multiplyScalar(-c).addScaledVector(edge.along, -s);
    back.copy(edge.along).multiplyScalar(c).addScaledVector(edge.up, -s);
    at.copy(edge.at).addScaledVector(back, GRIP.over).addScaledVector(fingers, -GRIP.back);
    at.y += dive;
    back.multiplyScalar(side);
    thumb.crossVectors(fingers, back);
    turn.setFromRotationMatrix(basis.makeBasis(back, thumb, fingers));
  }

  /** The thicker air that hides the rim of the place from high up. */
  function thicken() {
    const usual = ctx.sky.values.fogDensity,
      { x, y, z } = camera.position,
      high = clamp((y - ctx.heightAt(x, z)) / top, 0, 1);
    ctx.scene.fog.density = Math.max(mist, usual + Math.max(0, haze - usual) * smooth(0.1, 1, high));
  }

  return {
    seat,
    get mist() {
      return mist;
    },
    /** Puts the hands and the body on the cloth, once it is drawn. */
    settle() {
      cloth.seat(seat.at);
      seat.heading = state.heading;
      seat.wind = Math.min(1, state.speed / 26);
      hold(seat.L, 1, 0);
      hold(seat.R, -1, 0);
    },
    /** guided: the flight that turns the head, with gaze { yaw, pitch } and mist, or null. */
    see(dt, guided) {
      const gaze = guided?.gaze;
      mist = guided ? guided.mist : damp(mist, 0, 1.5, dt);
      const { lookX, lookY } = ctx.input.state,
        still = calm.matches || ctx.explore.steady;
      const fall = clamp(state.rise / Math.max(8, state.speed), -0.8, 0.8);
      pitch = damp(pitch, LOOK_DOWN + fall * (fall < 0 ? 0.34 : 0.2) * (still ? 0.4 : 1), 2.2, dt);
      roll = damp(roll, state.bank * (still ? CALM_ROLL : ROLL), 4, dt);
      bob += dt;
      object.updateMatrixWorld(true);
      eye.set(SEAT.x, 0, SEAT.z).applyMatrix4(object.matrixWorld);
      const sin = Math.sin(state.heading),
        cos = Math.cos(state.heading),
        breath = still ? 0 : 0.006 * Math.sin(bob * 1.5);
      camera.position.set(eye.x + sin * EYES.ahead, eye.y + EYES.up + breath, eye.z + cos * EYES.ahead);
      const yaw = state.heading + lookX + (gaze?.yaw ?? 0);
      const turned = Math.abs(wrapAngle(yaw - state.heading)),
        aside = smooth(0.45, 1.05, turned);
      const level = gaze ? Math.max(gaze.pitch, lerp(LOWEST[0], GUIDED, smooth(0.15, 0.6, turned))) : pitch;
      const up = clamp(level + lookY, lerp(...LOWEST, aside), 1.35);
      camera.rotation.set(up, yaw + Math.PI, roll * Math.cos(wrapAngle(yaw - state.heading)), 'YXZ');
      const fov = ctx.params.fov + widerAt(state.speed, still);
      if (Math.abs(camera.fov - fov) > 0.01) {
        camera.fov = cut ? fov : damp(camera.fov, fov, 2.5, dt);
        camera.updateProjectionMatrix();
      }
      cut = false;
      thicken();
    },
    /** The next picture does not follow from the last one. */
    cut() {
      cut = true;
      roll = state.bank * ROLL;
    },
    /** Back to the air that belongs to somebody on the ground. */
    clear() {
      mist = 0;
      ctx.scene.fog.density = ctx.sky.values.fogDensity;
    },
  };
}
