import { Vector3 } from 'three/webgpu';
import { smooth } from '../../actors/camel/math.js';

/** From the camera's axes to those of the hands, +x left and +z ahead, and back. */
const MIRROR = new Vector3(-1, 1, -1);
const DRINKING = new Vector3(-0.03, -0.125, 0.2),
  CARRIED = new Vector3(-0.1, -0.27, 0.34);

/** Bends down for a stone, lays it with the others. It stays there. */
export async function leaveStone(at, stone, { stage, reach, contact, hands, camera, during, wait, sound }) {
  const held = contact('right', { fingers: 'cradle', turn: [-8, -20, -80] }),
    place = CARRIED.clone(),
    goal = new Vector3();
  stage.add(stone);
  hands.to('right', held.pose, 0.5);
  sound('take', { at });
  await during(1.6, (k) => {
    camera.updateMatrixWorld();
    camera.worldToLocal(goal.copy(at)).multiply(MIRROR);
    place.lerpVectors(CARRIED, goal, smooth(0.35, 1, k));
    held.at(place.x, place.y - 0.02, place.z);
    camera.localToWorld(stone.position.copy(place).multiply(MIRROR));
  });
  stone.position.copy(at);
  stone.rotation.y = Math.random() * 6;
  sound('put', { at });
  reach('right', at, { fingers: 'flat', turn: [20, 0, 70] });
  await wait(0.7);
}

/** Brings a vessel to the mouth and tips it. */
async function drink(vessel, { hands, contact, camera, during, sound }) {
  const palm = contact('right', { fingers: 'cradle', turn: [-10, -26, -80] }),
    place = CARRIED.clone();
  hands.to('right', palm.pose, 0.4);
  const follow = (lift, tip) => {
    place.lerpVectors(CARRIED, DRINKING, lift);
    palm.at(place.x, place.y - 0.022, place.z);
    camera.updateMatrixWorld();
    camera.localToWorld(vessel.position.copy(place).multiply(MIRROR));
    vessel.quaternion.copy(camera.quaternion);
    vessel.rotateX(tip);
  };
  await during(0.9, (k) => follow(smooth(0, 1, k), 0));
  sound('drink', { at: camera.position });
  await during(1.7, (k) => follow(1, 0.75 * Math.sin(Math.PI * smooth(0, 1, k))));
  await during(0.6, (k) => follow(1 - smooth(0, 1, k), 0));
}

export async function stirAndDrink(handle, bowl, tools) {
  const { hands, during, sound, stage } = tools,
    top = handle.clone(),
    moved = top.clone();
  hands.reach('right', top, { fingers: 'grip', turn: [-30, 0, 0], time: 0.6 });
  await tools.wait(0.6);
  let last = -1;
  await during(2.4, (k, t) => {
    moved.copy(top).y += 0.07 * Math.sin(t * 6);
    hands.reach('right', moved, { fingers: 'grip', turn: [-30, 0, 0], time: 0.12 });
    const beat = Math.floor(t * 0.95);
    if (beat !== last) sound('water', { at: top, rate: 0.75, level: 0.7 });
    last = beat;
  });
  sound('pour', { at: top });
  stage.add(bowl);
  await drink(bowl, tools);
  bowl.removeFromParent();
  bowl.geometry.dispose();
}

/** Dips the scoop into the pool, drinks, and hangs it back on the rail. */
export async function ladleOut(scoop, level, tools) {
  const { during, sound, turnTo, hands, wait } = tools,
    home = { at: scoop.position.clone(), turn: scoop.quaternion.clone() };
  const water = home.at.clone();
  water.x += 0.42;
  water.y = level + 0.01;
  await turnTo(water, 0.6);
  hands.reach('right', home.at, { fingers: 'grip', turn: [0, 0, 60] });
  await wait(0.5);
  const move = (from, to, seconds) =>
    during(seconds, (k) => {
      scoop.position.lerpVectors(from, to, smooth(0, 1, k));
      hands.reach('right', scoop.position, { fingers: 'grip', turn: [0, 0, 60], time: 0.1 });
    });
  await move(home.at, water, 0.8);
  sound('splash', { at: water, level: 0.5, rate: 1.3 });
  await wait(0.35);
  await move(water, home.at, 0.7);
  sound('drip', { at: water });
  await drink(scoop, tools);
  scoop.position.copy(home.at);
  scoop.quaternion.copy(home.turn);
  sound('put', { at: home.at });
}

/** Two strokes, and a third from far away. */
export async function ringBell(bell, { hands, during, sound, wait }) {
  const cord = bell.position.clone();
  cord.y -= 0.27;
  hands.reach('right', cord, { fingers: 'pinch', time: 0.5 });
  await wait(0.5);
  for (let i = 0; i < 2; i++) {
    sound('smallbell', { at: bell.position, level: 1.6, rate: 0.8 });
    await during(1.5, (k, t) => {
      bell.rotation.x = 0.3 * Math.sin(t * 8) * (1 - k);
    });
  }
  const far = bell.position.clone();
  far.x -= 28;
  far.z -= 24;
  sound('smallbell', { at: far, level: 2.2, rate: 0.68 });
  await wait(0.9);
}
