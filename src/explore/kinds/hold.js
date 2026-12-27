import { clamp, smooth } from '../../actors/camel/math.js';
import { say } from '../words.js';

const TURN = 1.7; // how much further a thing turns than the head would
const TWO_HANDED = 0.075; // half a width, in metres, from which the second hand helps
const LIGHT = 0.42;

/** Takes a thing into the hand, lets you turn it under a good light, and puts it back exactly where it was. */
export default async function hold(thing, tools) {
  const { THREE, camera, hands } = tools,
    object = tools.resolve(thing.object);
  const pivot = new THREE.Group(),
    inner = new THREE.Group();
  const home = { parent: object.parent, matrix: object.matrix.clone(), at: new THREE.Vector3(), turn: new THREE.Quaternion() };

  object.updateWorldMatrix(true, false);
  const size = new THREE.Vector3(),
    box = boxOf(object, THREE),
    centre = box.getCenter(new THREE.Vector3());
  object.matrixWorld.decompose(home.at, home.turn, size);
  const scale = size.x;
  box.getSize(size).multiplyScalar(scale / 2);
  if (!home.parent) home.at.copy(tools.point(thing));
  else home.at.copy(centre).applyMatrix4(object.matrixWorld);

  const reach = size.length(),
    distance = clamp(reach * 1.5 + 0.24, 0.32, 0.62);
  const level = -0.035 - reach * 0.12;
  const spin = new THREE.Quaternion(),
    towards = new THREE.Quaternion(),
    step = new THREE.Quaternion();
  const place = new THREE.Vector3(),
    lamp = new THREE.Vector3();
  const axes = { up: new THREE.Vector3(0, 1, 0), side: new THREE.Vector3(1, 0, 0) },
    turned = new THREE.Matrix4();
  if (thing.showing) spin.setFromEuler(new THREE.Euler(...thing.showing));

  tools.reach('left', home.at, { fingers: 'cradle', turn: [10, -10, -70] });
  tools.reach('right', home.at, { fingers: 'pinch', time: 0.5 });
  await tools.wait(0.55);

  object.removeFromParent();
  object.position.copy(centre).multiplyScalar(-scale);
  object.quaternion.identity();
  object.scale.setScalar(scale);
  object.updateMatrix();
  inner.add(object);
  pivot.add(inner);
  tools.stage.add(pivot);

  // the hands go under and beside whatever shape the thing has, however it is turned
  const under = tools.contact('left', { fingers: 'cradle', turn: [-10, -28, -84] });
  const beside = tools.contact('right', { fingers: 'rim', turn: [-26, -36, -34] });
  hands.to('left', under.pose, 0.6);
  hands.to('right', size.x > TWO_HANDED ? beside.pose : 'hang', 0.6);

  let share = 0;
  const light = tools.light(),
    stop = tools.eachFrame(() => {
      const e = turned.makeRotationFromQuaternion(spin).elements;
      const half = (row) => Math.abs(e[row]) * size.x + Math.abs(e[row + 4]) * size.y + Math.abs(e[row + 8]) * size.z;
      under.at(0.012, level - half(1) - 0.004, distance + 0.03);
      beside.at(-half(0) - 0.002, level - 0.01, distance - 0.01);
      camera.localToWorld(place.set(0, level, -distance));
      towards.copy(camera.quaternion).multiply(spin);
      const k = smooth(0, 1, share);
      pivot.position.lerpVectors(home.at, place, k);
      pivot.quaternion.slerpQuaternions(home.turn, towards, k);
      camera.localToWorld(lamp.set(0.16, 0.2, -distance * 0.35));
      light(lamp, LIGHT * k);
    });
  const stopTurning = tools.turning((x, y) => {
    spin.premultiply(step.setFromAxisAngle(axes.up, -x * TURN)).premultiply(step.setFromAxisAngle(axes.side, -y * TURN));
  });

  tools.sound('take', { at: home.at });
  await tools.during(0.75, (k) => {
    share = k;
  });
  tools.caption({ title: say(thing.name), text: say(thing.note) });
  tools.hint('hold');
  thing.run?.(tools.ctx, tools, object);
  tools.keepSketch();
  await tools.until(() => tools.pressed());

  tools.caption(null);
  stopTurning();
  await tools.during(0.6, (k) => {
    share = 1 - k;
  });
  stop();
  light(null);
  pivot.removeFromParent();
  object.removeFromParent();
  home.matrix.decompose(object.position, object.quaternion, object.scale);
  home.parent?.add(object);
  object.updateMatrix();
  tools.sound('put', { at: home.at });
}

/** Bounds in the object's own space, whatever its place in the world. */
function boxOf(object, THREE) {
  const box = new THREE.Box3(),
    part = new THREE.Box3(),
    inverse = object.matrixWorld.clone().invert(),
    m = new THREE.Matrix4();
  object.traverse((o) => {
    if (!o.isMesh) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.union(part.copy(o.geometry.boundingBox).applyMatrix4(m.multiplyMatrices(inverse, o.matrixWorld)));
  });
  return box;
}
