import * as THREE from 'three/webgpu';
import { positionGeometry, positionLocal, sin, time, uniform, vec3 } from 'three/tsl';
import { paintedMaterial } from '../../actors/camel/materials.js';
import { addStreetLight } from '../../actors/camel/streetlight.js';

const FILE = 'models/explore-visitor.glb';
const EVERY_POSE = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.5);

/**
 * Lets cloth beat in the wind, in waves that run along it. Outer cloth and lining move the same way:
 * along their normals they would pass through each other, and the lining would flash.
 */
function flutter(material, wind, amount) {
  const run = positionGeometry.z.mul(24).add(positionGeometry.y.mul(19)).add(positionGeometry.x.mul(11));
  const across = sin(run.mul(0.6).add(time.mul(5.3))),
    up = sin(run.sub(time.mul(8.1)))
      .add(sin(run.mul(0.45).sub(time.mul(3.7))))
      .mul(0.5);
  material.positionNode = positionLocal.add(vec3(across.mul(0.5), up, 0).mul(wind).mul(amount));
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
  flutter(sleeves, wind, 0.004);
  flutter(body, wind, 0.006);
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
