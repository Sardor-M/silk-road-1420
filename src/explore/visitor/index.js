import * as THREE from 'three/webgpu';
import { damp, smooth, wrapAngle } from '../../actors/camel/math.js';
import { loadVisitor } from './model.js';
import { CROSSED_DROP, createBody } from './body.js';
import { createHands } from './hands.js';

const LOOKING_BACK = 1.75; // radians
const EYES_HIGH = 1.66;
const EYES_AHEAD = 0.13; // from the middle of the neck to the eyes
const SHOULDER = new THREE.Vector3(0.19, 1.4, 0);
const TURN_AROUND = new THREE.Matrix4().makeRotationY(Math.PI);
const q = new THREE.Quaternion(),
  v = new THREE.Vector3(),
  way = new THREE.Vector3(),
  scale = new THREE.Vector3();

/** Your own body, put together every frame around the eyes. */
export async function createVisitor(ctx) {
  const { object, bones, lightUp, wind } = await loadVisitor(ctx);
  const body = createBody(bones),
    hands = createHands(bones),
    { camera } = ctx;
  const eyes = new THREE.Matrix4(),
    eyesInverse = new THREE.Matrix4(),
    eyesTurnBack = new THREE.Quaternion();
  const root = object.getObjectByName('root'),
    rootInverse = new THREE.Matrix4(),
    before = { yaw: 0, pitch: 0 };
  const grip = (fingers) => ({ space: 'grip', point: new THREE.Vector3(), turn: new THREE.Quaternion(), fingers });
  const reins = { left: grip('rein'), right: grip('rein') },
    hem = { left: grip('edge'), right: grip('edge') };
  const show = (on, ...names) => {
    for (const name of names) object.getObjectByName(name).visible = on;
  };
  const showBody = (on) => show(on, 'body', 'shade');
  let heading = null,
    drop = 0;
  object.name = 'visitor';
  object.visible = false;

  const frame = {
    eyes,
    rootInverse,
    bodyTurn: new THREE.Quaternion(),
    lookSpeed: new THREE.Vector2(),
    bob: 0,
    swing: 0,
    stretch: 0,
    toEyes(goal) {
      goal.at.applyMatrix4(eyesInverse);
      goal.turn.premultiply(eyesTurnBack);
    },
    bodyToEyes(goal) {
      goal.at.y -= drop;
      goal.at.applyMatrix4(object.matrixWorld);
      goal.turn.premultiply(frame.bodyTurn);
      frame.toEyes(goal);
    },
    shoulder(side) {
      v.copy(SHOULDER);
      v.x *= side;
      v.y -= drop;
      return v.applyMatrix4(object.matrixWorld);
    },
    /** The elbow hangs below and outside the line from shoulder to wrist. */
    elbow(side, wrist, out) {
      const from = frame.shoulder(side).clone();
      way.subVectors(wrist, from);
      const d = Math.min(way.length(), 0.56);
      const bent = Math.sqrt(Math.max(0, 0.29 ** 2 - (d / 2) ** 2)) * (1 - 0.8 * frame.stretch);
      out.copy(from).addScaledVector(way.normalize(), d / 2);
      v.set(0.45 * side, -1, -0.35).applyQuaternion(frame.bodyTurn);
      v.addScaledVector(way, -v.dot(way)).normalize();
      return out.addScaledVector(v, bent);
    },
  };

  /** Puts the body under the eyes. The camera must already stand where they are. */
  function stand(floor, back) {
    lightUp();
    object.visible = true;
    object.position.set(camera.position.x - Math.sin(heading) * back, floor, camera.position.z - Math.cos(heading) * back);
    object.rotation.set(0, heading, 0);
    settle();
  }

  /** What everything else reckons with, once the body and the camera are in their places. */
  function settle() {
    object.updateMatrixWorld(true);
    eyes.multiplyMatrices(camera.matrixWorld, TURN_AROUND);
    eyesInverse.copy(eyes).invert();
    eyes.decompose(v, q, scale);
    eyesTurnBack.copy(q).invert();
    frame.bodyTurn.setFromRotationMatrix(object.matrixWorld);
    rootInverse.copy(root.matrixWorld).invert();
  }

  /** foot: the walker's state (see foot.js). */
  function walk(dt, foot) {
    frame.stretch = wind.value = 0;
    heading = heading === null ? foot.yaw : heading + wrapAngle(foot.yaw - heading) * (1 - Math.exp(-dt * (foot.speed > 0.2 ? 9 : 4)));
    // while the eyes still rise from the carpet the shoulders are below them, not above
    const low = EYES_HIGH - 0.1 - (camera.position.y - foot.position.y);
    drop = Math.max(foot.sit * 0.7 + foot.sink, low);
    show(true, 'hands', 'sleeves');
    showBody(true);
    // leaning over to look at your feet moves the hips back a little
    stand(foot.position.y, EYES_AHEAD + smooth(0.6, 1.25, -foot.pitch) * 0.09);
    if (dt > 0) frame.lookSpeed.set(wrapAngle(before.yaw - foot.yaw) / dt, (foot.pitch - before.pitch) / dt).clampScalar(-3, 3);
    before.yaw = foot.yaw;
    before.pitch = foot.pitch;
    frame.swing = Math.sin(foot.phase * Math.PI * 2) * Math.min(1, foot.speed / 1.6);
    frame.bob = damp(frame.bob, 0, 4, dt) + Math.sin(foot.phase * Math.PI * 4) * 0.0006 * foot.speed;
    const along = { sin: Math.sin(heading), cos: Math.cos(heading) },
      pace = Math.hypot(foot.vx, foot.vz) || 1;
    body.update(dt, {
      phase: foot.phase,
      speed: foot.speed,
      sit: foot.sit,
      sink: foot.sink,
      forward: (foot.vx * along.sin + foot.vz * along.cos) / pace,
      side: (foot.vx * along.cos - foot.vz * along.sin) / pace,
    });
    hands.update(dt, frame);
  }

  /**
   * In the saddle only the hands are yours to see. holds: see src/actors/camel/index.js.
   * facing: the camel's heading, or null while you are still climbing on and the hands are busy with that.
   */
  function ride(dt, holds, facing) {
    frame.stretch = wind.value = 0;
    camera.getWorldDirection(way);
    heading = facing ?? Math.atan2(way.x, way.z);
    drop = 0;
    show(true, 'hands', 'sleeves');
    showBody(false);
    stand(camera.position.y - EYES_HIGH, EYES_AHEAD);
    if (facing !== null) takeHold(reins, holds);
    hands.update(dt, frame);
  }

  /** Cross-legged on the carpet. seat: { body, at, L, R, heading, wind }: the carpet's object, places in its space, wind 0..1. */
  function fly(dt, seat) {
    lightUp();
    frame.stretch = 1;
    wind.value = damp(wind.value, seat.wind, 2, dt);
    showBody(true);
    object.visible = true;
    drop = CROSSED_DROP;
    seat.body.updateWorldMatrix(true, false);
    seat.body.matrixWorld.decompose(v, object.quaternion, scale);
    object.position.copy(seat.at).applyMatrix4(seat.body.matrixWorld);
    heading = seat.heading;
    camera.getWorldDirection(way);
    // the sleeves end above the elbow, which shows to somebody who looks back over the shoulder
    show(Math.abs(wrapAngle(Math.atan2(way.x, way.z) - heading)) < LOOKING_BACK, 'hands', 'sleeves');
    settle();
    body.crossLegs();
    takeHold(hem, seat);
    hands.update(dt, frame);
  }

  function takeHold(grips, holds) {
    holds.body.updateWorldMatrix(true, false);
    holds.body.matrixWorld.decompose(v, q, scale);
    for (const [which, held] of Object.entries(grips)) {
      const { at, turn } = holds[which === 'left' ? 'L' : 'R'];
      held.point.copy(at).applyMatrix4(holds.body.matrixWorld);
      held.turn.copy(q).multiply(turn);
      hands.to(which, held, 0.4);
    }
  }

  function hide() {
    object.visible = false;
    heading = null;
  }

  return { object, hands, walk, ride, fly, hide };
}
