import { Vector3 } from 'three/webgpu';
import { smooth } from '../actors/camel/math.js';
import { flatBread } from './props.js';
import { word } from './words.js';

const NECK = 0.15,
  MUZZLE = [0, -0.13, 0.36]; // metres from the bones to what a hand touches
const ARM = 0.6;
/** From the camera's axes to those of the hands, +x left and +z ahead, and back. */
const MIRROR = new Vector3(-1, 1, -1);

/** What you can do with your own camel, in every place. */
export function camelThings(ctx, explore) {
  const lips = new Vector3(),
    neck = new Vector3(),
    saddle = new Vector3();
  const near = () => !explore.companion.coming;
  const camel = () => ctx.modules.camel;
  const part = (bone, out, up) => () => {
    const at = camel()?.walker.sk.bones[bone];
    if (!at) return null;
    at.getWorldPosition(out).y += up;
    return out;
  };
  const muzzle = () => camel()?.walker.sk.bones.head.localToWorld(lips.fromArray(MUZZLE)) ?? null;
  const both = (key) => ({ en: word(key, 'en'), uz: word(key, 'uz') });

  return [
    { id: 'mount', kind: 'mount', verb: 'mount', name: both('camel'), reach: 2.6, when: near, at: part('saddle', saddle, 0.12) },
    {
      id: 'camel',
      kind: 'use',
      verb: 'stroke',
      name: both('camel'),
      note: both('strokeNote'),
      reach: 1.9,
      when: near,
      at: part('neck3', neck, 0.05),
      run: (_, use) => stroke(neck, use),
    },
    {
      id: 'fed',
      kind: 'use',
      verb: 'feed',
      name: both('camel'),
      note: both('fedNote'),
      reach: 1.9,
      when: near,
      at: muzzle,
      run: (_, use) => feed(ctx, muzzle, use),
    },
  ];
}

async function stroke(neck, { hands, wait, sound, camera }) {
  const palm = { fingers: 'flat', turn: [-10, 0, 55] },
    toYou = camera.position.clone().sub(neck).setY(0).normalize();
  // the bone runs inside the neck, the hand goes to the wool on your side of it
  const at = neck.clone().addScaledVector(toYou, NECK);
  for (let i = 0; i < 3; i++) {
    const point = at.clone();
    point.y = at.y + 0.1;
    hands.reach('right', point, { ...palm, time: 0.5 });
    await wait(0.5);
    sound('cloth', { at });
    point.y = at.y - 0.1;
    hands.reach('right', point, { ...palm, time: 0.7 });
    await wait(0.7);
  }
}

async function feed(ctx, muzzle, { stage, hands, contact, wait, during, eachFrame, sound, camera }) {
  const bread = flatBread(),
    palm = contact('right', { fingers: 'soft', turn: [-6, -14, -84] });
  const near = new Vector3(-0.1, -0.24, 0.3),
    held = near.clone(),
    mouth = new Vector3();
  let given = 0;
  stage.add(bread);
  hands.to('right', palm.pose, 0.5);
  const stop = eachFrame(() => {
    camera.worldToLocal(mouth.copy(muzzle())).multiply(MIRROR).clampLength(0, ARM);
    held.lerpVectors(near, mouth, given);
    palm.at(held.x, held.y - 0.012, held.z);
    camera.localToWorld(bread.position.copy(held).multiply(MIRROR));
    bread.quaternion.copy(camera.quaternion);
  });
  await during(1.2, (k) => {
    given = smooth(0.2, 1, k);
  });
  const { moods } = ctx.modules.camel.walker;
  for (let bite = 1; bite <= 4; bite++) {
    moods.chewing = true;
    moods.next.chew = moods.t + 6;
    sound('cloth', { at: muzzle(), rate: 1.9 });
    bread.scale.setScalar(1 - bite * 0.22);
    await wait(0.55);
  }
  stop();
  bread.removeFromParent();
  bread.geometry.dispose();
}
