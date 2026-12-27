import * as THREE from 'three/webgpu';
import { normalLocal, positionGeometry, positionLocal, sin, time, uniform } from 'three/tsl';
import { paintedMaterial } from '../../actors/camel/materials.js';
import { addStreetLight } from '../../actors/camel/streetlight.js';

const FILE = 'models/explore-visitor.glb';
const EVERY_POSE = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.5);

/** Lets cloth beat in the wind, in waves that run along it. */
function flutter(material, wind, amount) {
  const run = positionGeometry.z.mul(38).add(positionGeometry.y.mul(31)).add(positionGeometry.x.mul(17));
  const beat = sin(run.sub(time.mul(19)))
    .add(sin(run.mul(0.57).add(time.mul(13))))
    .mul(0.5);
  material.positionNode = positionLocal.add(normalLocal.mul(beat.mul(wind).mul(amount)));
}

/** Loads the visitor's own body, hands and sleeves. Returns their bones by name. */
export async function loadVisitor(ctx) {
  const picture = (name, kind) => ctx.assets.texture(`models/explore-${name}.webp`, { kind, repeat: false, large: true });
  const dressed = async (name, options) => {
    const [color, normal, orm] = await Promise.all([
      picture(name, 'color'),
      picture(`${name}-normal`, 'data'),
      picture(`${name}-orm`, 'data'),
    ]);
    return paintedMaterial({ color, normal, orm }, options);
  };
  const [gltf, hands, sleeves, body] = await Promise.all([
    ctx.assets.gltf(FILE),
    dressed('hand'),
    dressed('sleeve', { side: THREE.DoubleSide }),
    dressed('body', { side: THREE.DoubleSide }),
  ]);
  const wind = uniform(0);
  flutter(sleeves, wind, 0.006);
  flutter(body, wind, 0.008);
  // your own head is never seen, but it belongs to your shadow
  const head = new THREE.MeshBasicNodeMaterial({ colorWrite: false, depthWrite: false });
  const materials = { hands, sleeves, body, shade: head },
    object = gltf.scene,
    bones = {};
  object.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
    if (!o.isMesh) return;
    o.material = materials[o.name];
    o.castShadow = o.receiveShadow = true;
    o.boundingSphere = EVERY_POSE;
  });

  let lit = false;
  /** A place's baked light may arrive after the visitor. */
  function lightUp() {
    const light = ctx.local?.light;
    if (lit || !light) return;
    lit = true;
    for (const material of [hands, sleeves, body]) addStreetLight(material, light);
  }
  return { object, bones, lightUp, wind };
}
