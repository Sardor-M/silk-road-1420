import { Vector3 } from 'three/webgpu';
import { smooth } from '../../actors/camel/math.js';
import { BEAM } from './sites.js';

const KNEEL = 0.78,
  ARM = 0.7;

/** Steps up to the water, goes down on the knees, takes water in both hands, drinks. */
export async function drinkFromHands(water, heightAt, { foot, hands, reach, during, wait, sound, turnTo, vector }) {
  const { state } = foot,
    down = vector(water),
    from = { pitch: state.pitch },
    start = state.position.clone(),
    gap = Math.hypot(water.x - start.x, water.z - start.z),
    step = Math.max(0, 1 - ARM / gap);
  await turnTo(down, 0.5);
  from.pitch = state.pitch;
  await during(1.2, (k) => {
    const x = start.x + (water.x - start.x) * step * k,
      z = start.z + (water.z - start.z) * step * k;
    state.position.set(x, heightAt(x, z), z);
    state.sink = KNEEL * smooth(0.3, 1, k);
    state.pitch = from.pitch + (-0.75 - from.pitch) * smooth(0, 1, k);
  });
  const ahead = new Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw)).multiplyScalar(0.05);
  for (let sip = 0; sip < 2; sip++) {
    reach('left', down.clone().add(ahead), { fingers: 'cradle', turn: [10, -20, -80], time: 0.45 });
    reach('right', down.clone().sub(ahead), { fingers: 'cradle', turn: [10, -20, -80], time: 0.45 });
    await wait(0.45);
    sound('splash', { at: down, level: 0.6, rate: 1.2 });
    await wait(0.4);
    hands.to('both', 'whistle', 0.5);
    await during(0.5, (k) => {
      state.pitch = -0.75 + 0.55 * smooth(0, 1, k);
    });
    sound('drink', { at: down });
    await wait(0.9);
    sound('drip', { at: down });
    await during(0.35, (k) => {
      state.pitch = -0.2 - 0.55 * (sip ? 0 : smooth(0, 1, k));
    });
  }
  hands.rest();
  await during(1.1, (k) => {
    state.sink = KNEEL * (1 - smooth(0, 1, k));
  });
  state.sink = 0;
}

/** Lets the beam down across the road and up again. */
export async function lowerBeam(beam, { reach, during, wait, sound, vector }) {
  const grip = () => beam.localToWorld(vector({ x: 0, y: 0.03, z: 1 }));
  const swing = (from, to, seconds) =>
    during(seconds, (k) => {
      beam.rotation.x = -(from + (to - from) * smooth(0, 1, k));
      beam.updateMatrixWorld();
      reach('right', grip(), { fingers: 'grip', time: 0.08 });
    });
  reach('right', grip(), { fingers: 'grip', time: 0.5 });
  await wait(0.5);
  sound('creak', { at: beam.position });
  await swing(BEAM.open, 0, 1.9);
  sound('wood', { at: beam.localToWorld(vector({ x: 0, y: 0, z: BEAM.length - 1 })), level: 0.6, rate: 0.7 });
  await wait(1.1);
  sound('creak', { at: beam.position, rate: 0.85 });
  await swing(0, BEAM.open, 2.3);
}

/** Runs the fingertips along a line of points. */
export async function follow(points, { reach, during, wait, sound, vector }) {
  const line = points.map(vector),
    at = new Vector3(),
    last = line.length - 1;
  reach('right', line[0], { fingers: 'point', contact: 'finger', time: 0.6 });
  await wait(0.6);
  sound('scratch', { at: line[0], level: 0.5 });
  await during(2.6, (k) => {
    const along = k * last,
      i = Math.min(last - 1, Math.floor(along));
    reach('right', at.lerpVectors(line[i], line[i + 1], along - i), { fingers: 'point', contact: 'finger', time: 0.08 });
  });
}

/** Strokes a back from the shoulders to the tail, twice. */
export async function stroke(from, to, { reach, during, wait, sound, vector }) {
  const a = vector(from),
    b = vector(to),
    at = new Vector3();
  for (let i = 0; i < 2; i++) {
    reach('right', a, { fingers: 'flat', time: 0.5 });
    await wait(0.5);
    sound('cloth', { at: a, level: 0.4 });
    await during(1.1, (k) => reach('right', at.lerpVectors(a, b, smooth(0, 1, k)), { fingers: 'flat', time: 0.08 }));
  }
  sound('bleat', { at: a });
}

/** Lays a stone on the cairn. It stays there. */
export async function addStone(stone, at, { stage, hands, contact, camera, during, sound, reach, wait }) {
  const held = contact('right', { fingers: 'cradle', turn: [-8, -20, -80] }),
    carried = new Vector3(0.1, -0.27, -0.34);
  const goal = new Vector3(),
    place = new Vector3();
  stage.add(stone);
  hands.to('right', held.pose, 0.5);
  sound('take', { at });
  await during(1.7, (k) => {
    camera.updateMatrixWorld();
    camera.worldToLocal(goal.copy(at));
    place.lerpVectors(carried, goal, smooth(0.35, 1, k));
    held.at(-place.x, place.y - 0.02, -place.z);
    camera.localToWorld(stone.position.copy(place));
  });
  stone.position.copy(at);
  sound('put', { at });
  reach('right', at, { fingers: 'flat' });
  await wait(0.5);
}

/** Raises the eyes from the steps to the horizon. */
export function lookUp(tools) {
  const { state } = tools.foot,
    from = state.pitch;
  return tools.during(1.2, (k) => {
    state.pitch = from * (1 - smooth(0, 1, k));
  });
}
